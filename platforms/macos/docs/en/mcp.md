# MCP server

`{{bin}} mcp` starts a Model Context Protocol server over stdio. In the macOS edition the catalog has 32 tools, 6 resources and 1 prompt, listed by `{{bin}} mcp --list --json`. `{{bin}} mcp install` registers the server in Claude Code, Codex and OpenCode. The recorded command carries the active edition, such as `setupvibe macos mcp`.

## Client configuration

```json
{ "mcpServers": { "setupvibe": { "command": "setupvibe", "args": ["macos", "mcp"] } } }
```

Tools that change the machine run the CLI in another process and return its envelope. Writes start from a dry run; applying needs `dry_run: false` and, for removals, migrations and an `init` with sudo steps, `confirm: true` after showing the plan to the user. No tool returns a credential value or asks for a password: the server has no terminal, so sudo only works with a passwordless rule.

## Tools

### Tool `about`

**Purpose.** Version, executable, runtime, platform and credits of the binary, like `{{bin}} about`.

**Input.** `edition`: optional, one of the seven editions; the default is the edition used to start MCP, then the saved one, then the native one (`macos` on a Mac).

**Output.** Object with `bin`, `version`, `executable`, `runtime`, `platform` (`darwin`), `dataDir` and `credits`.

**Effects and permissions.** Read-only. Needs no sudo.

**Refusals and limits.** No refusal of its own.

**Examples.**

- `{}`: binary identity
- `{"edition":"macos"}`: explicit edition
- `{"edition":"linux"}`: same answer through the Linux edition
- `{"edition":"omarchy"}`: the identity does not depend on the edition
- `{"edition":"remote"}`: works on any system, without checking the machine

### Tool `exit_codes`

**Purpose.** Process exit-code table.

**Input.** `edition`: optional, one of the seven editions; the default is the edition used to start MCP, then the saved one, then the native one (`macos` on a Mac).

**Output.** List with `code`, `name` and `description` of each code.

**Effects and permissions.** Read-only. Needs no sudo.

**Refusals and limits.** No refusal of its own. The `EDITION_REQUIRED` description lists the seven editions.

**Examples.**

- `{}`: full table
- `{"edition":"macos"}`: explicit edition
- `{"edition":"remote"}`: the same table on Remote
- `{"edition":"linux"}`: the table is the same in every edition
- `{"edition":"windows"}`: also answers outside Windows

### Tool `skill`

**Purpose.** Embedded documentation, whole or by topic, like `{{bin}} docs`.

**Input.** `topic`: optional, one of `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory` or `reference`. `edition`: optional, one of the seven editions; the default is the edition used to start MCP, then the saved one, then the native one (`macos` on a Mac).

**Output.** Markdown of the topic or of the whole documentation.

**Effects and permissions.** Read-only. Needs no sudo.

**Refusals and limits.** A topic outside the list is refused by input validation.

**Examples.**

- `{}`: whole documentation
- `{"topic":"cli"}`: command reference
- `{"topic":"inventory"}`: macOS inventory
- `{"topic":"troubleshooting"}`: diagnostics guide
- `{"topic":"mcp","edition":"macos"}`: this catalog

### Tool `config_list`

**Purpose.** Every `settings.json` key with its effective value.

**Input.** `edition`: optional, one of the seven editions; the default is the edition used to start MCP, then the saved one, then the native one (`macos` on a Mac).

**Output.** Object `file`, `exists` and `values`.

**Effects and permissions.** Read-only. Needs no sudo.

**Refusals and limits.** Invalid `settings.json`: `CONFIG` (3).

**Examples.**

- `{}`: every key
- `{"edition":"macos"}`: explicit edition
- `{"edition":"omarchy"}`: the file is the same on Omarchy
- `{"edition":"linux"}`: the file is the same in every edition
- `{"edition":"remote"}`: answers outside Linux

### Tool `config_get`

**Purpose.** Effective value of a `settings.json` key.

**Input.** `key`: required, key in dot notation. `edition`: optional, one of the seven editions; the default is the edition used to start MCP, then the saved one, then the native one (`macos` on a Mac).

**Output.** Object `key` and `value`.

**Effects and permissions.** Read-only. Needs no sudo.

**Refusals and limits.** Missing key: `CONFIG` (3).

**Examples.**

- `{"key":"tui.theme"}`: TUI palette
- `{"key":"output.format"}`: default format
- `{"key":"tui.language"}`: TUI language
- `{"key":"shell.agentAliases"}`: agent aliases
- `{"key":"tui.initialTab","edition":"macos"}`: initial module

### Tool `credentials_status`

**Purpose.** Saved names and master key source, without values.

**Input.** `edition`: optional, one of the seven editions; the default is the edition used to start MCP, then the saved one, then the native one (`macos` on a Mac).

**Output.** Object `file`, `exists`, `masterKeySource`, `count` and `names`.

**Effects and permissions.** Read-only. No tool returns a credential value.

**Refusals and limits.** No refusal of its own; an unreadable vault shows as an empty list.

**Examples.**

- `{}`: vault status
- `{"edition":"macos"}`: explicit edition
- `{"edition":"omarchy"}`: the vault is the same on Omarchy
- `{"edition":"linux"}`: the vault is the same in every edition
- `{"edition":"remote"}`: answers outside Linux

### Tool `edition_skills`

**Purpose.** Catalog skills and groups by agent and scope, like `{{bin}} skill`. Writes start from a dry run.

**Input.** `operation`: object with `action` equal to `list`, `install`, `update` or `remove`; `id` (catalog skill or group `promovaweb` or `recommended`, required for `install` and `remove`); `agent` (`codex`, `claude-code`, `opencode` or `antigravity-cli`, default `codex`); `scope` (`project` or `user`, default `project`); on writes, `dry_run` (default `true`) and `confirm` (default `false`). `edition`: optional, only the editions with a catalog.

**Output.** The envelope of the matching `{{bin}} skill`: per-skill report or the plan.

**Effects and permissions.** `install`, `update` and `remove` with `dry_run: false` write in `.agents/skills` or `.claude/skills`, in the server's project or the home.

**Refusals and limits.** `dry_run: false` without `confirm: true`: `USAGE` (2). The other codes are those of `skill` in the CLI. A failure returns `{ ok: false, exitCode, error }`, with the same code as the CLI.

**Examples.**

- `{"operation":{"action":"list"}}`: Codex skills in the project
- `{"operation":{"action":"install","id":"herdrfy"}}`: install plan
- `{"operation":{"action":"install","id":"herdrfy","dry_run":false,"confirm":true}}`: installs after approval
- `{"operation":{"action":"update","agent":"claude-code","scope":"user"}}`: update plan in Claude Code
- `{"operation":{"action":"remove","id":"recommended","agent":"opencode"}}`: removal plan

### Tool `edition_ecosystem`

**Purpose.** The edition's Promovaweb CLI catalog and the install of one CLI. The install starts from a dry run.

**Input.** `operation`: object with `action` equal to `list` or `install`; for `install`, `id` (`clickupfy`, `designfy`, `discordfy`, `inboundfy`, `pagespeedfy`, `specsfy`, `astrofy`, `ebookfy`, `mvpfy` or `stacksfy`), `dry_run` (default `true`) and `confirm` (default `false`). `edition`: optional, only the editions with a catalog.

**Output.** For `list`, the envelope of `{{bin}} list --category promovaweb`; for `install`, that of `{{bin}} install <id>`.

**Effects and permissions.** `install` with `dry_run: false` installs the CLI through mise at the catalog version.

**Refusals and limits.** `dry_run: false` without `confirm: true`: `USAGE` (2). Without `init`: `CONFIG` (3). A failure returns `{ ok: false, exitCode, error }`, with the same code as the CLI.

**Examples.**

- `{"operation":{"action":"list"}}`: catalog CLIs
- `{"operation":{"action":"install","id":"specsfy"}}`: Specsfy plan
- `{"operation":{"action":"install","id":"specsfy","dry_run":false,"confirm":true}}`: installs after approval
- `{"operation":{"action":"install","id":"clickupfy"}}`: ClickUpfy plan
- `{"operation":{"action":"list"},"edition":"macos"}`: explicit edition

### Tool `system`

**Purpose.** What SetupVibe detected on this Mac, like `{{bin}} system`.

**Input.** `edition`: optional, one of the seven editions; the default is the edition used to start MCP, then the saved one, then the native one (`macos` on a Mac).

**Output.** `edition`, `system`, `name`, `version`, `arch`, `headless`, `variant` and `setupvibe1`.

**Effects and permissions.** Read-only. Needs no sudo.

**Refusals and limits.** Outside a Mac with the macOS edition: `UNSUPPORTED_SYSTEM` (11). Server running as root: `ROOT` (12). A failure returns `{ ok: false, exitCode, error }`, with the same code as the CLI.

**Examples.**

- `{}`: detected system
- `{"edition":"macos"}`: explicit edition
- `{"edition":"windows"}`: on a Mac, exits with exitCode 11
- `{"edition":"linux"}`: on a Mac, exits with exitCode 11 and points to `setupvibe macos`
- `{"edition":"remote"}`: on a Mac, exits with exitCode 11

### Tool `list`

**Purpose.** Inventory items with their status on this Mac, like `{{bin}} list`.

**Input.** `category`: optional, one category (`system`, `languages`, `terminal`, `shell`, `devops`, `network`, `ai`, `promovaweb`). `edition`: optional, one of the seven editions; the default is the edition used to start MCP, then the saved one, then the native one (`macos` on a Mac).

**Output.** List of items with `id`, `name`, `category`, `version` and `status`.

**Effects and permissions.** Read-only. Needs no sudo.

**Refusals and limits.** Outside a Mac with the macOS edition: `UNSUPPORTED_SYSTEM` (11). Server running as root: `ROOT` (12). A failure returns `{ ok: false, exitCode, error }`, with the same code as the CLI.

**Examples.**

- `{}`: whole inventory
- `{"category":"ai"}`: AI agents
- `{"category":"languages"}`: languages
- `{"category":"promovaweb"}`: Promovaweb CLIs
- `{"category":"devops","edition":"macos"}`: DevOps with explicit edition

### Tool `item`

**Purpose.** Returns the sheet of one inventory item, with the same data as `show <item>`, the item screen of the TUI and the dedicated web item page (`/inventory/<id>`).

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | the `mcp` edition, then the saved one, then the native one | Edition for this call: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Without the field, the edition chosen when starting `mcp` applies, then the saved one, then the native edition of the system |
| `id` | string | yes | – | Id of the item, as the `list` tool returns it |

**Output.** Envelope with `data.system` and `data.item`: short and long description (`details`), embedded bilingual usage guide (`guide`, when available, with `purpose`, `whatItDoes`, `howToUse`, `quickStart`, `tips` and `links`), `homepage`, `docs`, `status`, `method`, `version`, `installed`, `installedAt` with its source, `binary`, verification command (`verify`), `requires`, `requiredBy`, `bundles`, `actions` and `command`.

**Effects and permissions.** Read-only. It does not install, remove or change `selection.json`.

**Refusals and limits.** An id outside the inventory returns exit code 6 (`NOT_FOUND`). An unsupported system returns exit code 11. `installedAt` and `binary` may be `null`.

**Examples.**

- **Explain an item:** `item { "id": "composer" }` returns the long description to answer what the tool does.
- **Find the program:** `item { "id": "docker" }` returns `binary` with the path in `PATH`.
- **See what requires it:** `item { "id": "node" }` returns `requiredBy` before suggesting a removal.
- **Know when it came in:** `item { "id": "jq" }` returns `installedAt` and `installedAtSource`.
- **Build the command:** `item { "id": "claude-code" }` returns `command` for the person to run in the terminal.

### Tool `languages`

**Purpose.** Shows the version choice of each language installed by mise, as `languages list` does (spec 0077).

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | the `mcp` edition, then the saved one, then the native one | Edition for this call: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Without the field, the edition chosen when starting `mcp` applies, then the saved one, then the native edition of the system |

**Output.** Envelope with `data.languages`, each row with `id`, `name`, `tool`, `choice`, `policy`, `value`, `recommended`, `effective`, `installed` and `pinned`.

**Effects and permissions.** Read-only. It does not use the network.

**Refusals and limits.** An unsupported system returns exit code 11.

**Examples.**

- **See the choices:** `languages {}` returns one row per language.
- **Find versions without a pinned hash:** `languages {}` shows `pinned: false` on choices other than recommended.
- **Know the effective version:** `languages {}` returns `effective`, the version the machine has or will get.
- **Compare with the inventory:** `languages {}` returns `recommended` beside `effective`.
- **Before choosing:** `languages {}` gives the valid ids for `language_versions` and `language_set`.

### Tool `language_versions`

**Purpose.** Shows the stable lines mise knows for one language, as `languages versions <id>` does.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | the `mcp` edition, then the saved one, then the native one | Edition for this call: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Without the field, the edition chosen when starting `mcp` applies, then the saved one, then the native edition of the system |
| `id` | string | yes | – | Language id, such as `node`, `python` or `dotnet` |

**Output.** Envelope with `data.id`, `data.tool`, `data.recommended` and `data.lines`, each line with `line` and `latest`, newest first.

**Effects and permissions.** Read-only. Runs `mise ls-remote` and needs the network.

**Refusals and limits.** An id that is not a language installed by mise returns exit code 6 (`NOT_FOUND`). A mise or network failure returns 5 (`NETWORK_OR_API`).

**Examples.**

- **Node.js lines:** `language_versions { "id": "node" }` returns `26`, `25`, `24`... with the newest patch.
- **Python lines:** `language_versions { "id": "python" }` groups by major.minor (`3.14`, `3.13`).
- **.NET SDK:** `language_versions { "id": "dotnet" }` returns the `10`, `9` and `8` lines.
- **Pick a line:** `language_versions { "id": "go" }` gives the `line` to use in `language_set`.
- **Check an exact version:** `language_versions { "id": "ruby" }` shows the newest patch of each line.

### Tool `language_set`

**Purpose.** Stores the version choice of one language, as `languages set <id> <choice>` does. Installs nothing.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | the `mcp` edition, then the saved one, then the native one | Edition for this call: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`. Without the field, the edition chosen when starting `mcp` applies, then the saved one, then the native edition of the system |
| `id` | string | yes | – | Language id, such as `node` |
| `choice` | string | yes | – | `recommended`, `latest`, `line:<line>` or `exact:<version>` |

**Output.** Envelope with `data.id`, `data.choice`, `data.version`, `data.recommended`, `data.pinned`, `data.settings` and `data.next`, the command that brings the version.

**Effects and permissions.** Writes `languages.<edition>.<id>` to `settings.json`. Only `recommended` keeps the pinned and tested version. Checks the choice with mise before writing.

**Refusals and limits.** An invalid choice, a line without a stable version or an unknown exact version return exit code 2 (`USAGE`). An id outside the languages returns 6. A mise failure returns 5.

**Examples.**

- **Stay on a line:** `language_set { "id": "node", "choice": "line:22" }` stores the line and returns `next`.
- **Exact version:** `language_set { "id": "python", "choice": "exact:3.12.7" }` checks the version with mise and stores it.
- **Always the newest:** `language_set { "id": "go", "choice": "latest" }` resolves the newest stable one.
- **Back to the default:** `language_set { "id": "node", "choice": "recommended" }` removes the choice.
- **Choose and install:** `language_set` followed by the `install` tool with the same id brings the version.

### Tool `check`

**Purpose.** Checks installed items against the pinned versions, like `{{bin}} check`.

**Input.** `items`: optional, IDs to check; without them, the selection. `edition`: optional, one of the seven editions; the default is the edition used to start MCP, then the saved one, then the native one (`macos` on a Mac).

**Output.** Envelope of `{{bin}} check`, with `results`.

**Effects and permissions.** Read-only. Needs no sudo.

**Refusals and limits.** Missing item or wrong version: `PARTIAL` (10). A failure returns `{ ok: false, exitCode, error }`, with the same code as the CLI.

**Examples.**

- `{}`: whole selection
- `{"items":["node"]}`: one item
- `{"items":["node","php"]}`: two items
- `{"items":["starship"]}`: the prompt
- `{"items":["docker"],"edition":"macos"}`: explicit edition

### Tool `bundles`

**Purpose.** Lists the install bundles of the edition (base, laravel, ai and others) with installed/total and the state; with `id`, returns one bundle with its items in order and the status of each one. Runs `{{bin}} bundle list` or `{{bin}} bundle show <id>`.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | the `mcp` edition, then the saved one, then the native one | Edition for this call: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server` |
| `id` | string | no | none | Bundle id, such as `laravel`; every bundle when left out |

**Output.** Without `id`, an envelope with `data.bundles`: `id`, `name`, `description`, `icon`, `total`, `done`, `missing`, `outdated`, `failed` and `state` (`complete`, `partial`, `missing`, `attention` or `unavailable`). With `id`, `data.bundle` has the same fields, `details` (`purpose`, `whatItDoes`, `audience`, `included`, `configures` and `firstSteps`), and `items`.

**Effects and permissions.** Read-only. Reads the inventory and the selection; no sudo.

**Refusals and limits.** An unknown bundle returns exit code 6 (`NOT_FOUND`) with `data.accepted`. An unsupported system returns 11. Windows and WSL have no bundles and do not register the tool.

**Examples.**

- **See every bundle:** `bundles {}` returns the bundles of the edition with their progress.
- **Open a bundle:** `bundles { "id": "laravel" }` returns the Laravel items with their status.
- **Find what is missing:** `bundles {}` and the `missing` field of each bundle show what to install.
- **Wrong bundle:** `bundles { "id": "java" }` returns exit 6 with the accepted ids in `data.accepted`.
- **Before installing:** `bundles { "id": "ai" }` shows the items so the person picks what to leave out before `bundle_install`.

### Tool `bundle_install`

**Purpose.** Installs the items of a bundle that are still missing, through the inventory `install`, with a plan by default. Runs `{{bin}} bundle install <id>`.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `edition` | enum | no | the `mcp` edition, then the saved one, then the native one | Edition for this call: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server` |
| `id` | string | yes | none | Bundle id, as `bundle list` shows it |
| `exclude` | array of string | no | none | Items of the bundle to leave out; becomes `--exclude a,b` |
| `dry_run` | boolean | no | `true` | `true` returns the plan; `false` installs |
| `force` | boolean | no | `false` | `true` reinstalls items that already pass their check |
| `confirm_security` | boolean | no | none | The person approved the firewall and SSH changes of the Security bundle; passes `--confirm-security` |

**Output.** The `install` envelope (`data.dryRun` and `data.steps` in the plan; `data.results` and `data.log` in the run) with `data.bundle`: `id`, `name`, `targets`, `excluded` and `state`. A complete bundle returns `steps: []` and exit 0.

**Effects and permissions.** With `dry_run: true`, nothing changes. With `false`, it installs each item by its method, may use `sudo` and the network, writes the log and updates `selection.json`.

**Refusals and limits.** Without `init` it returns 3 (`CONFIG`). An `exclude` item outside the bundle returns 2 (`USAGE`); an unknown bundle, 6 (`NOT_FOUND`); a partial failure, 10; an unsupported system, 11; `sudo` with a password, 13. All mark `isError`. Outdated items are left to `update`.

**Examples.**

- **Plan:** `bundle_install { "id": "laravel" }` returns the plan of what is missing, without installing.
- **Install:** `bundle_install { "id": "laravel", "dry_run": false }` installs and returns `results`.
- **Leave items out:** `bundle_install { "id": "ai", "exclude": ["kimi", "hermes"] }` plans the bundle without two items.
- **Reinstall:** `bundle_install { "id": "base", "dry_run": false, "force": true }` redoes the bundle even with the check passing.
- **Complete bundle:** `bundle_install { "id": "python" }` on a complete bundle returns `steps: []` and nothing to install.

### Tool `install`

**Purpose.** Installs inventory items; a dry run unless `dry_run: false`.

**Input.** `items`: required, inventory IDs; with `external`, one mise tool. `dry_run`: default `true`. `force`: reinstalls what already passes. `confirm_security`: accepted, no effect on macOS. `external`: `items` holds one tool outside the inventory. `edition`: optional, one of the seven editions; the default is the edition used to start MCP, then the saved one, then the native one (`macos` on a Mac).

**Output.** Envelope of `{{bin}} install <items>`.

**Effects and permissions.** With `dry_run: false`, installs and updates `selection.json`. Uses sudo when the method needs it; without a terminal, only with a passwordless rule.

**Refusals and limits.** Without `init`: `CONFIG` (3). A failed step: `PARTIAL` (10). sudo asking for a password: `SUDO_PASSWORD` (13). A failure returns `{ ok: false, exitCode, error }`, with the same code as the CLI.

**Examples.**

- `{"items":["docker"]}`: plan
- `{"items":["docker"],"dry_run":false}`: installs
- `{"items":["terraform@1.13.4"],"external":true}`: external tool plan
- `{"items":["node"],"force":true,"dry_run":false}`: reinstalls
- `{"items":["go","rust"],"edition":"macos"}`: plan with explicit edition

### Tool `remove`

**Purpose.** Removes inventory items; needs `confirm: true` outside a dry run.

**Input.** `items`: required. `dry_run`: default `true`. `confirm`: the user accepted the removal. `include_native`: also removes the Homebrew packages. `force`: removes an adopted item or one required by another. `external`: `items` holds a tool from `install --external`. `edition`: optional, one of the seven editions; the default is the edition used to start MCP, then the saved one, then the native one (`macos` on a Mac).

**Output.** Envelope of `{{bin}} remove <items>`.

**Effects and permissions.** With `dry_run: false` and `confirm: true`, removes and updates `selection.json`.

**Refusals and limits.** A real removal without `confirm: true`: `USAGE` (2). A failed step: `PARTIAL` (10). A failure returns `{ ok: false, exitCode, error }`, with the same code as the CLI.

**Examples.**

- `{"items":["go"]}`: plan
- `{"items":["go"],"dry_run":false,"confirm":true}`: removes after approval
- `{"items":["imagemagick"],"include_native":true}`: plan with Homebrew
- `{"items":["terraform"],"external":true,"dry_run":false,"confirm":true}`: removes an external tool
- `{"items":["node"],"force":true}`: forced plan

### Tool `update`

**Purpose.** Updates items whose pinned version changed; a dry run unless `dry_run: false`.

**Input.** `dry_run`: default `true`. `confirm_security`: accepted, no effect on macOS. `edition`: optional, one of the seven editions; the default is the edition used to start MCP, then the saved one, then the native one (`macos` on a Mac).

**Output.** Envelope of `{{bin}} update`, with `outdated`.

**Effects and permissions.** With `dry_run: false`, reinstalls the outdated items.

**Refusals and limits.** Without `init`: `CONFIG` (3). A failed step: `PARTIAL` (10). A failure returns `{ ok: false, exitCode, error }`, with the same code as the CLI.

**Examples.**

- `{}`: plan
- `{"dry_run":false}`: updates
- `{"edition":"macos"}`: plan with explicit edition
- `{"dry_run":true}`: explicit plan
- `{"dry_run":false,"edition":"macos"}`: updates with explicit edition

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

**Purpose.** Only the SetupVibe findings (prerequisites, items, shell, leftovers), without the runtime checks.

**Input.** `edition`: optional, one of the seven editions; the default is the edition used to start MCP, then the saved one, then the native one (`macos` on a Mac).

**Output.** Object `ok` and `findings` (`id`, `level`, `text`, `fix`).

**Effects and permissions.** Read-only. Needs no sudo.

**Refusals and limits.** Outside a Mac with the macOS edition: `UNSUPPORTED_SYSTEM` (11). Server running as root: `ROOT` (12). On macOS the findings are the shared ones, the same as the Linux edition, not the native `doctor` units. A failure returns `{ ok: false, exitCode, error }`, with the same code as the CLI.

**Examples.**

- `{}`: findings
- `{"edition":"macos"}`: explicit edition
- `{"edition":"windows"}`: on a Mac, exits with exitCode 11
- `{"edition":"linux"}`: on a Mac, exits with exitCode 11 and points to `setupvibe macos`
- `{"edition":"server"}`: on a Mac, exits with exitCode 11

### Tool `doctor`

**Purpose.** Runs `{{bin}} doctor`: on macOS, the native units (Command Line Tools, Git, Zsh, mise, Starship, Zsh profile, Tailscale and session).

**Input.** `edition`: optional, one of the seven editions; the default is the edition used to start MCP, then the saved one, then the native one (`macos` on a Mac).

**Output.** Envelope of `{{bin}} doctor`, with `findings` and `nextAction`.

**Effects and permissions.** Read-only: it never passes `--fix`.

**Refusals and limits.** A pending unit: its code or `PARTIAL` (10). A failure returns `{ ok: false, exitCode, error }`, with the same code as the CLI.

**Examples.**

- `{}`: native units
- `{"edition":"macos"}`: explicit edition
- `{"edition":"windows"}`: on a Mac, exits with exitCode 11
- `{"edition":"linux"}`: on a Mac, exits with exitCode 11 and points to `setupvibe macos`
- `{"edition":"remote"}`: on a Mac, exits with exitCode 11

### Tool `report`

**Purpose.** Markdown report of this Mac for an issue, without secrets.

**Input.** `edition`: optional, one of the seven editions; the default is the edition used to start MCP, then the saved one, then the native one (`macos` on a Mac).

**Output.** Envelope with `data.markdown`.

**Effects and permissions.** Read-only. Needs no sudo.

**Refusals and limits.** A failure returns `{ ok: false, exitCode, error }`, with the same code as the CLI.

**Examples.**

- `{}`: report
- `{"edition":"macos"}`: explicit edition
- `{"edition":"windows"}`: on a Mac, exits with exitCode 11
- `{"edition":"linux"}`: on a Mac, exits with exitCode 11 and points to `setupvibe macos`
- `{"edition":"remote"}`: on a Mac, exits with exitCode 11

### Tool `init`

**Purpose.** Checks and prepares the native kit; a dry run unless `dry_run: false`.

**Input.** `dry_run`: default `true`. `confirm`: default `false`; the user saw the plan and allows the sudo steps, and the tool passes `--allow-elevation`. The `user`, `ssh_key` and `nopasswd` fields exist only in the Remote `init`: with the server started by `setupvibe macos mcp`, they are not in the schema; without an edition at startup, sending them in a macOS call returns `USAGE` (2) before the CLI runs. `edition`: optional, one of the seven editions; the default is the edition used to start MCP, then the saved one, then the native one (`macos` on a Mac).

**Output.** Envelope of `{{bin}} init`, with `findings`, `steps` and `nextAction`. With `dry_run: false` and no `confirm`, the envelope is the plan's, with `dryRun: true` and the `elevation` field, which asks to show the plan and send `confirm: true`.

**Effects and permissions.** With `dry_run: false` and no `confirm`, nothing changes: the tool runs `--dry-run` and returns the plan. With `dry_run: false` and `confirm: true`, it runs `init --allow-elevation`: repairs mise, Starship and the Zsh profile and installs the Command Line Tools, Homebrew and the Tailscale cask. The server has no terminal, so the sudo steps pass only with a passwordless rule.

**Refusals and limits.** A pending unit: `PARTIAL` (10). sudo asking for a password: `SUDO_PASSWORD` (13). Lock held: `LOCKED` (30). A failure returns `{ ok: false, exitCode, error }`, with the same code as the CLI.

**Examples.**

- `{}`: plan
- `{"dry_run":false}`: without `confirm`, returns the plan with the `elevation` notice
- `{"dry_run":false,"confirm":true}`: applies with `--allow-elevation` after the user agrees
- `{"edition":"macos","user":"ana"}`: with the server started without an edition, exits with exitCode 2
- `{"dry_run":true,"edition":"macos"}`: explicit plan

### Tool `migrate`

**Purpose.** Moves a Mac from SetupVibe 1 to 2; a dry run unless `dry_run: false` with `confirm: true`.

**Input.** `dry_run`: default `true`. `confirm`: the user accepted. `remove_legacy`: list with `go`, `rbenv`, `npm-global`, `nodesource` or `all`. `edition`: optional, one of the seven editions; the default is the edition used to start MCP, then the saved one, then the native one (`macos` on a Mac).

**Output.** Envelope of `{{bin}} migrate`.

**Effects and permissions.** With `dry_run: false` and `confirm: true`, converts the files and removes the listed duplicates.

**Refusals and limits.** A real run without `confirm: true`: `USAGE` (2). A failed step: `PARTIAL` (10). A failure returns `{ ok: false, exitCode, error }`, with the same code as the CLI.

**Examples.**

- `{}`: plan
- `{"dry_run":false,"confirm":true}`: converts after approval
- `{"dry_run":false,"confirm":true,"remove_legacy":["go"]}`: converts and removes the old Go
- `{"remove_legacy":["all"]}`: plan with every duplicate
- `{"dry_run":false}`: without confirm, exits with exitCode 2

### Tool `migration_status`

**Purpose.** Says whether the migration from SetupVibe 1 is possible in this edition and what it would change. It is the same read of the Migration screen of the TUI, of the `/migrate` page of the web and of `GET /api/v1/migration`.

**Input.**

`edition`: optional, one of the seven editions; the default is the edition used to start MCP, then the saved one, then the native one (`macos` on a Mac).

**Output.** `ok`, `available` and `reason` (`available`, `not-found`, `migrated` or `no-capability`), `edition`, `target` (the SetupVibe 2 edition that takes over the install), `v1` with `found`, `edition` and `traces`, `files` (path, action and how many lines move to the `.local` file), `moved` with the lines of `~/.zshrc` and `~/.tmux.conf` that move to the `.local` files, secrets as `****`, `duplicates` (what `--remove-legacy` removes), `linuxbrew`, `migrated` with the date of a previous migration and `command`, the terminal command. Paths inside the home come out as `~/`.

**Effects and permissions.** Read only. It does not run `migrate` nor write a file.

**Refusals and limits.** It does not refuse: without SetupVibe 1 it returns `reason: "not-found"` and, after the migration, `reason: "migrated"`. The run is the `migrate` tool.

**Examples.**

- **Know whether there is something to migrate:** `migration_status {}` returns `available` and `reason`.
- **See the lines that change file:** `migration_status {}` returns `moved.zshrc` with `export GITHUB_TOKEN=****` masked.
- **Choose the duplicates:** `migration_status {}` lists in `duplicates` the ids accepted by `remove_legacy` of the `migrate` tool.
- **Check after migrating:** `migration_status {}` returns `reason: "migrated"` and `migrated.at`.
- **Ask about another edition:** `migration_status { "edition": "omarchy" }` returns `reason: "no-capability"`.

### Tool `logs`

**Purpose.** Recent runs and the events of one of them.

**Input.** `run`: optional, log file name; without it, the newest. `edition`: optional, one of the seven editions; the default is the edition used to start MCP, then the saved one, then the native one (`macos` on a Mac).

**Output.** Object `runs`, `run`, `events` (`item`, `action`, `status`, `message`) and `failed`.

**Effects and permissions.** Read-only. Needs no sudo.

**Refusals and limits.** Unknown run: `ok: false` with the `runs` list. Outside a Mac with the macOS edition: `UNSUPPORTED_SYSTEM` (11). Server running as root: `ROOT` (12).

**Examples.**

- `{}`: the newest run
- `{"run":"2026-12-06T10-00-00-auto.log"}`: one run
- `{"edition":"macos"}`: explicit edition
- `{"run":"2026-12-05T09-30-00-install.log"}`: another run
- `{"run":"nao-existe.log"}`: returns the runs list

### Tool `tailscale`

**Purpose.** Local Tailscale client: this machine, tailnet, peers with connection type, serve and health.

**Input.** `edition`: optional, one of the seven editions; the default is the edition used to start MCP, then the saved one, then the native one (`macos` on a Mac).

**Output.** Object with `installed`, the state, the peers and the warnings; `installed: false` without the app CLI.

**Effects and permissions.** Read-only, without the Tailscale API.

**Refusals and limits.** Outside a Mac with the macOS edition: `UNSUPPORTED_SYSTEM` (11). Server running as root: `ROOT` (12). A failure returns `{ ok: false, exitCode, error }`, with the same code as the CLI.

**Examples.**

- `{}`: tailnet state
- `{"edition":"macos"}`: explicit edition
- `{"edition":"windows"}`: on a Mac, exits with exitCode 11
- `{"edition":"linux"}`: on a Mac, exits with exitCode 11 and points to `setupvibe macos`
- `{"edition":"server"}`: on a Mac, exits with exitCode 11

### Tool `machine`

**Purpose.** One reading of this Mac: host, kernel, CPU over one second, load, memory, disks and processes.

**Input.** `processes`: integer from 0 to 50, default 8. `edition`: optional, one of the seven editions; the default is the edition used to start MCP, then the saved one, then the native one (`macos` on a Mac).

**Output.** Object `info` and `live`. On macOS, swap, network and disk per second and temperature stay empty.

**Effects and permissions.** Read-only. Needs no sudo.

**Refusals and limits.** Outside a Mac with the macOS edition: `UNSUPPORTED_SYSTEM` (11). Server running as root: `ROOT` (12).

**Examples.**

- `{}`: reading with 8 processes
- `{"processes":0}`: no processes
- `{"processes":20}`: 20 processes
- `{"processes":50,"edition":"macos"}`: maximum
- `{"edition":"macos"}`: explicit edition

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

**Purpose.** The edition inventory (items, versions and install methods) as JSON.

**Input.** None; the URI is fixed.

**Output.** JSON (`application/json`).

**Effects and permissions.** Read-only. Needs no sudo.

**Refusals and limits.** The reading uses the edition the server started with. A topic outside the list is refused.

**Examples.**

- `setupvibe://inventory`: whole inventory, direct read
- `setupvibe://inventory`: whole inventory, through the MCP client before calling a tool
- `setupvibe://inventory`: whole inventory, to keep in the agent context
- `setupvibe://inventory`: whole inventory, to compare with the CLI output
- `setupvibe://inventory`: whole inventory, after an install

### Resource `setupvibe://selection`

**Purpose.** Items selected on this Mac, with installed version and status, as JSON.

**Input.** None; the URI is fixed.

**Output.** JSON (`application/json`).

**Effects and permissions.** Read-only. Needs no sudo.

**Refusals and limits.** The reading uses the edition the server started with. A topic outside the list is refused.

**Examples.**

- `setupvibe://selection`: selection, direct read
- `setupvibe://selection`: selection, through the MCP client before calling a tool
- `setupvibe://selection`: selection, to keep in the agent context
- `setupvibe://selection`: selection, to compare with the CLI output
- `setupvibe://selection`: selection, after an install

### Resource `setupvibe://about`

**Purpose.** Binary identity and runtime as JSON.

**Input.** None; the URI is fixed.

**Output.** JSON (`application/json`).

**Effects and permissions.** Read-only. Needs no sudo.

**Refusals and limits.** The reading uses the edition the server started with. A topic outside the list is refused.

**Examples.**

- `setupvibe://about`: identity, direct read
- `setupvibe://about`: identity, through the MCP client before calling a tool
- `setupvibe://about`: identity, to keep in the agent context
- `setupvibe://about`: identity, to compare with the CLI output
- `setupvibe://about`: identity, after an install

### Resource `setupvibe://exit-codes`

**Purpose.** Exit-code table as JSON.

**Input.** None; the URI is fixed.

**Output.** JSON (`application/json`).

**Effects and permissions.** Read-only. Needs no sudo.

**Refusals and limits.** The reading uses the edition the server started with. A topic outside the list is refused.

**Examples.**

- `setupvibe://exit-codes`: table, direct read
- `setupvibe://exit-codes`: table, through the MCP client before calling a tool
- `setupvibe://exit-codes`: table, to keep in the agent context
- `setupvibe://exit-codes`: table, to compare with the CLI output
- `setupvibe://exit-codes`: table, after an install

### Resource `setupvibe://skill`

**Purpose.** Whole documentation in Markdown.

**Input.** None; the URI is fixed.

**Output.** Markdown (`text/markdown`).

**Effects and permissions.** Read-only. Needs no sudo.

**Refusals and limits.** The reading uses the edition the server started with. A topic outside the list is refused.

**Examples.**

- `setupvibe://skill`: documentation, direct read
- `setupvibe://skill`: documentation, through the MCP client before calling a tool
- `setupvibe://skill`: documentation, to keep in the agent context
- `setupvibe://skill`: documentation, to compare with the CLI output
- `setupvibe://skill`: documentation, after an install

### Resource `setupvibe://skill/{topic}`

**Purpose.** One documentation topic: `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory` or `reference`.

**Input.** `topic` in the URI.

**Output.** Markdown (`text/markdown`).

**Effects and permissions.** Read-only. Needs no sudo.

**Refusals and limits.** The reading uses the edition the server started with. A topic outside the list is refused.

**Examples.**

- `setupvibe://skill/cli`: topic cli
- `setupvibe://skill/tui`: topic tui
- `setupvibe://skill/inventory`: topic inventory
- `setupvibe://skill/troubleshooting`: topic troubleshooting
- `setupvibe://skill/reference`: topic reference

## Prompts

### Prompt `operate`

**Purpose.** Guides the agent to read the documentation and run a task through the macOS edition CLI.

**Input.** `task`: the task as free text.

**Output.** Messages that ask for reading `setupvibe://skill` and using the tools with a dry run before writes.

**Effects and permissions.** None; the prompt only builds text.

**Refusals and limits.** The agent stays subject to each tool's refusals.

**Examples.**

- `task`: install Docker
- `task`: find out why init is pending
- `task`: migrate from SetupVibe 1
- `task`: install the herdrfy skill in Claude Code
- `task`: list the outdated items

## Limits

- The `init` tool passes `--allow-elevation` only with `confirm: true`; without a passwordless sudo, the Command Line Tools, Homebrew and the Tailscale app stay for the terminal.
- The `health` tool shows the shared findings, the same as the Linux edition; the `doctor` tool shows the native units.
- The `confirm_security` field of `install` and `update` comes from other editions and has no effect on macOS.
- macOS permission approval and Tailscale sign-in do not go through MCP and are only confirmed on the Mac.
