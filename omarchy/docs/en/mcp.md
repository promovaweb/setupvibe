# MCP

Every tool accepts the optional `edition` field, with `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server`; edition tools accept only the editions that register them.
Tools default to the edition saved by the user. To set a default for one
connection, launch `setupvibe omarchy mcp` or use the desired edition prefix.
Tools that require an inventory return exit code 15 when no edition is
available. Without a saved edition, Windows uses the `windows` edition and macOS uses `macos`. Inventory and documentation
resources use the default edition.

For a real Server `install` or `update` on a graphical Linux system, send
`confirm_security: true` only after the user approves the security plan.

```json
{ "name": "check", "arguments": { "edition": "omarchy", "items": ["php"] } }
```

`{{bin}} mcp` turns the process into a Model Context Protocol server over stdio. Nothing beyond the protocol is written to stdout; diagnostics go to stderr. The same executable carries the TUI, the CLI and the MCP server.

On Omarchy, the server exposes 123 tools, 6 resources and 1 prompt. Tools that run the CLI return the same envelope as `--json`, so the agent sees what a person would see in the terminal. Tools that change the machine dry run by default; `remove` also requires `confirm: true`. Omarchy has no `migrate` command, so the `migrate` tool is not registered when the server is started by `setupvibe omarchy mcp`.

## How the server answers

A tool returns `content[0].text` with JSON and, when the output is structured, `structuredContent` with the same object.

CLI-backed tools return the envelope `{ exitCode, ok, command, data }` or `{ exitCode, ok: false, error }`. Native tools (`about`, `exit_codes`, `skill`, `config_list`, `config_get`, `credentials_status`, `health`, `logs`, `tailscale`, `machine`) return the object described in each section.

`isError: true` appears when the CLI exit code is not zero or when the tool refuses the call. The `data` may come with it: `doctor` with a fail finding returns the findings and marks `isError`, with exit code 3. Read `exitCode` before `isError`.

No tool returns a credential value. No tool writes `settings.json`; configuration writes stay in the CLI, where a human confirms them. Tools that change the machine (`install`, `remove`, `update`, `init`) dry run by default.

Before suggesting a command, read `skill` with the `cli` topic. Before calling a tool that installs or removes, run the dry run and show the plan to the person.

## Client configuration

```json
{ "mcpServers": { "setupvibe": { "command": "setupvibe", "args": ["omarchy", "mcp"] } } }
```

In OpenCode the block lives in the application configuration:

```json
{ "mcp": { "setupvibe": { "type": "local", "command": ["setupvibe", "omarchy", "mcp"], "enabled": true } } }
```

`{{bin}} mcp install` registers the server in Claude Code (`claude mcp add --scope user`), in Codex (`codex mcp add`) and in OpenCode (the `mcp` block of `~/.config/opencode/opencode.json`, with a backup). An agent that is not installed is left out, and running it again does not change what is already configured. The recorded command carries the active edition, such as `setupvibe omarchy mcp`.

For development without compiling, use `bun` with the `main.ts` entry point instead of the binary.

## List without starting

```bash
{{bin}} mcp --list
{{bin}} mcp --list --json
```

The list shows the name and description of each tool, the URI of each resource and the prompt, in the order the server registers them. It is the same list this document describes.

## MCP over HTTP of the service

With the service running (`{{bin}} service run` or the unit of `{{bin}} service install`), the same MCP server also answers over HTTP on `POST /mcp/<hash>`, on the service port. `{{bin}} service mcp-url --rotate` generates the URL and prints it once; `{{bin}} service mcp-url` shows the state without the hash and `--revoke` turns the access off. The hash has 32 random bytes and is the only credential: the service keeps only its SHA-256 digest.

The HTTP connection registers the tools of this list and adds `stats_live`, `stats_history`, `stats_forecast`, `stats_items`, `disks` and `directories`. With the Docker access on in `{{bin}} service settings --docker on`, all 31 Docker tools come in too (`docker_info`, `docker_containers`, `docker_services`, `docker_networks`, `docker_volumes`, `docker_images`, `docker_logs`, `docker_container_start`, `docker_container_stop`, `docker_container_restart`, `docker_container_remove`, `docker_service_scale`, `docker_service_restart`, `docker_service_remove`, `docker_image_remove`, `docker_volume_remove`, `docker_network_remove`, `docker_stacks`, `docker_stack_show`, `docker_stack_candidates`, `docker_stack_adopt`, `docker_stack_release`, `docker_stack_graph`, `docker_stack_save`, `docker_stack_deploy`, `docker_stack_remove`, `docker_swarm`, `docker_swarm_action`, `docker_log_history_sources`, `docker_log_history_read` and `docker_log_history_enable`). With Docker access off, no Docker tool appears over HTTP. `{{bin}} mcp --list --http` shows the list of that connection without starting anything. The fifty-four `proxmox_*` tools work on both connections and do not depend on the Docker access.

```json
{ "mcpServers": { "setupvibe-http": { "type": "http", "url": "http://<host>:7373/mcp/<hash>" } } }
```

Only `POST` is accepted (other methods get 405). A wrong, revoked or missing hash gets 404, and five failures from one IP in 15 minutes lead to 429 with `Retry-After`. An `Origin` from another host gets 403, a body above 1 MiB gets 413 and the ninth simultaneous request gets 503. The service log records the path as `/mcp/***` and never the tool arguments. The service has no TLS of its own: use the URL through Tailscale or behind a proxy with HTTPS.

## Tools

| Tool | What it does | Changes the machine |
| --- | --- | --- |
| `about` | identity and runtime of the binary | no |
| `exit_codes` | exit-code table | no |
| `skill` | embedded documentation, whole or by topic | no |
| `config_list` | effective settings.json keys and the schema | no |
| `config_get` | value of one key | no |
| `credentials_status` | names and master key source, without values | no |
| `system` | system, architecture, WSL, headless, public IP and variant | no |
| `list` | inventory items with their status on this system | no |
| `item` | sheet of one item: long description, versions, date, program, links and relations | no |
| `check` | installed items against the pinned versions | no |
| `bundles` | install bundles with installed/total and the state | no |
| `bundle_install` | installs a bundle (only the items not installed yet) | only with `dry_run: false` |
| `install` | installs items and requirements | only with `dry_run: false` |
| `remove` | removes items from the user space | only with `dry_run: false` and `confirm: true` |
| `update` | updates items whose pinned version changed | only with `dry_run: false` |
| `health` | only the SetupVibe findings from doctor | no |
| `doctor` | runtime and SetupVibe findings, with the fix | no |
| `report` | Markdown report for an issue | no |
| `init` | SetupVibe prerequisites | only with `dry_run: false` |
| `migration_status` | whether the migration from SetupVibe 1 is possible and what it changes | no |
| `logs` | runs and the events of one of them | no |
| `tailscale` | local Tailscale client | no |
| `machine` | system, CPU, memory, disks, network and processes | no |
| `proxmox_connections` | registered Proxmox servers, without the token secret | no |
| `proxmox_nodes` | nodes with state, CPU, memory, disk and uptime | no |
| `proxmox_guests` | VMs and LXC containers, with filters | no |
| `proxmox_guest` | full data of one VM or container | no |
| `proxmox_storage` | storage of each node, with use and state | no |
| `proxmox_connection_add` | registers a server; the secret never goes through the call | only with `dry_run: false` and `confirm: true` |
| `proxmox_connection_edit` | changes the token of a server or checks its certificate again, tested before saving | only with `dry_run: false` and `confirm: true` |
| `proxmox_connection_test` | reads version and nodes of a server and records the date | only the version and the date in the registry |
| `proxmox_connection_remove` | forgets a server and deletes the secret from the vault | only with `dry_run: false` and `confirm: true` |
| `proxmox_guest_action` | starts, shuts down, stops, reboots, suspends or resumes a machine | only with `dry_run: false` and `confirm: true` |
| `proxmox_snapshots` | snapshots of a machine, with date, description and memory | no |
| `proxmox_snapshot_action` | creates a snapshot, goes back to it or deletes it | only with `dry_run: false` and `confirm: true` |
| `proxmox_guest_clone` | clones a VM, container or template | only with `dry_run: false` and `confirm: true` |
| `proxmox_guest_remove` | deletes a stopped machine, with its disks | only with `dry_run: false` and `confirm: true` |
| `proxmox_backups` | backups of the machines, newest first | no |
| `proxmox_backup_action` | backs up a machine or deletes a backup | only with `dry_run: false` and `confirm: true` |
| `proxmox_backup_restore` | restores a backup to a new machine or over a stopped one | only with `dry_run: false` and `confirm: true` |
| `proxmox_backup_jobs` | backup jobs of the cluster, or one of them with its machines | no |
| `proxmox_backup_uncovered` | machines that are in no backup job | no |
| `proxmox_backup_job_action` | creates, changes, turns on or off, runs now or deletes a backup job | only with `dry_run: false` and `confirm: true` |
| `proxmox_backup_update` | changes the notes or the protection of a backup | only with `dry_run: false` and `confirm: true` |
| `proxmox_guest_migrate` | moves a machine to another node of the cluster | only with `dry_run: false` and `confirm: true` |
| `proxmox_images` | ISOs and container templates of the storage | no |
| `proxmox_bridges` | network bridges of the nodes, with state and address | no |
| `proxmox_guest_create` | creates a VM or container | only with `dry_run: false` and `confirm: true` |
| `proxmox_guest_config` | changes resources and data of a machine or grows a disk | only with `dry_run: false` and `confirm: true` |
| `proxmox_image_catalog` | container templates that Proxmox offers to download | no |
| `proxmox_image_manage` | downloads an ISO or a template to the node, or deletes an image | only with `dry_run: false` and `confirm: true` |
| `proxmox_guest_disk` | adds, moves, takes out or deletes a disk of a machine | only with `dry_run: false` and `confirm: true` |
| `proxmox_guest_media` | puts an ISO in the CD drive of a VM or leaves the drive empty | only with `dry_run: false` and `confirm: true` |
| `proxmox_guest_boot` | shows the boot order of a VM or changes it | only with `order`, `dry_run: false` and `confirm: true` |
| `proxmox_console` | address of the console of a machine or of the shell of a node, and the command a person runs | no |
| `proxmox_network` | network interfaces of the nodes, pending changes and management; with `iface`, one of them and what uses it | no |
| `proxmox_network_action` | creates, changes or removes a bridge, VLAN or bond of a node, and applies or discards what is pending | yes |
| `proxmox_storage_config` | defined storages, with type, content, nodes and use; with `storage`, one of them and what uses it | no |
| `proxmox_storage_action` | creates, changes or removes the definition of a storage, without taking a password | yes |
| `proxmox_access` | reads users, groups, roles, tokens, permissions and realms, without secrets | no |
| `proxmox_access_action` | changes users, groups, roles, tokens and permissions, without taking a password or creating a token | yes |
| `proxmox_firewall` | reads the firewall of the datacenter, of a node or of a machine: state, rules, groups, aliases, IP sets, macros and log | no |
| `proxmox_firewall_action` | changes rules, groups, aliases, IP sets and options of the firewall, without running what may close the management | yes |
| `proxmox_cluster` | reads the cluster of Proxmox: quorum, nodes, options of the datacenter, data to join and high availability | no |
| `proxmox_cluster_action` | changes the options of the datacenter and the machines and groups of the high availability; creates no cluster, joins none and removes no node | yes |
| `proxmox_files` | images, storages that receive files and cloud-init files, with the VMs that use them | no |
| `proxmox_files_action` | sends, downloads or deletes an image, creates a VM template, saves or deletes a cloud-init file and chooses the ones of a VM | only with `dry_run: false` and `confirm: true` |
| `proxmox_disks` | physical disks of the nodes, with use, health and wear, the SMART of one of them and the LVM, LVM-thin and ZFS pools and directories | no |
| `proxmox_disks_action` | writes a GPT on an unused disk or creates a pool; wipes no disk and removes no pool | only with `dry_run: false` and `confirm: true` |
| `proxmox_node` | one node: state, services, updates, DNS, time, certificates, system log and tasks | no |
| `proxmox_node_action` | acts on a service that is not essential, reads the list of packages again and changes the DNS or the time zone; does not restart or shut down the node | only with `dry_run: false` and `confirm: true` |
| `proxmox_metrics` | history of use of a node, a guest or a storage, the guests that used the most and the forecast of when each storage fills | no |
| `proxmox_groups` | resource pools with members and summed usage, tags in use with datacenter rules and the selection plan of a group | no |
| `proxmox_groups_action` | creates and edits a pool, adds and drops members, adds and removes tags and starts a group (dry run by default; never stops a group, removes a pool or acts on a whole node) | yes |
| `ansible_projects` | Ansible projects, machines, variables, names of the secrets, open passwords, state of the keys, playbooks, execution history, roles and collections, modules, templates and diagnosis | no |
| `ansible_action` | creates or registers a project, changes machines, groups and variables, generates or encrypts a secret, tests the connection, simulates/runs/retries/cancels playbooks, runs ad-hoc commands, installs what `requirements.yml` asks for, checks and corrects the files and applies templates | yes, with `confirm` |
| `tailscale_network` | credential (without its value), tailnet machines, one machine, tag plan, entry key plan and last entry of this machine | no |
| `tailscale_network_action` | approves a tailnet machine that waits for approval | yes, with `confirm` |
| `machines` | list of SSH machines, one machine, keys of this machine, last saved state and action history (`view: runs`) | no |
| `machines_action` | reads the state now over SSH, installs Tailscale or updates packages (`update`) on Debian and Ubuntu machines | yes, with `confirm` for install and update |
| `proxmox_guest_cloudinit` | shows the cloud-init of a VM or the configuration it generates | no |
| `proxmox_guest_cloudinit_action` | changes the cloud-init of a VM, takes care of its drive or makes the image again | only with `dry_run: false` and `confirm: true` |
| `proxmox_guest_nic` | adds, changes or removes a network card of a machine | only with `dry_run: false` and `confirm: true` |
| `omarchy_qemu` | KVM, Debian media and QEMU VMs | only with `dry_run: false` and `confirm: true` |
| `omarchy_pack` | components of the Promovaweb pack | only with `dry_run: false` and `confirm: true` |
| `edition_skills` | catalog skills by `agent` and `scope` | only with `dry_run: false` and `confirm: true` |
| `edition_ecosystem` | Promovaweb catalog and the install of one CLI | only with `dry_run: false` and `confirm: true` |

### Tool `about`

**Purpose.** Identifies the running binary: name, edition, version, runtime, platform, data folder and credits.

**Input.**

Only the common `edition` field: optional text with the edition of the request; without it, the connection edition applies.

**Output.** `bin`, `title`, `version`, `description`, `author`, `site`, `repository`, `license`, `executable`, `runtime`, `platform`, `system`, `pid`, `dataDir` and `credits`, a list with `name`, `role` and `url`.

**Effects and permissions.** Read-only. It writes no file and makes no network call. `pid` and `executable` belong to the MCP server process, not to the client that calls the tool.

**Refusals and limits.** No refusal of its own.

**Examples.**

- **Confirm the edition:** `about {}` returns `bin: "setupvibe"` and the session `dataDir`, showing which binary serves the call.
- **Check the version:** `about {}` returns `version`, useful before suggesting a flag that only exists in the new release.
- **See the platform:** `about {}` returns `platform: "linux-x64"`, which explains why an item shows in `list` and another does not.
- **Check the data folder:** `about {}` returns the effective `dataDir`, including when the session runs with `SETUPVIBE_HOME` pointing elsewhere.
- **Collect credits:** `about {}` returns `credits` with the role and URL of each project the binary uses.

### Tool `exit_codes`

**Purpose.** Returns the fixed CLI exit-code table, with the symbolic name and description.

**Input.**

Only the common `edition` field: optional text with the edition of the request; without it, the connection edition applies.

**Output.** `codes`, a list with `code`, `name` and `description` of each code, in order.

**Effects and permissions.** Read-only. The table comes from the compiled code, with no file read.

**Refusals and limits.** No refusal of its own.

**Examples.**

- **Explain a partial failure:** `exit_codes {}` shows that 10 is `PARTIAL` and that the rest of the plan stayed applied.
- **Guide on sudo:** `exit_codes {}` shows that 13 is `SUDO_PASSWORD` and that the passwordless rule fixes it.
- **Investigate concurrency:** `exit_codes {}` shows that 30 is `LOCKED`, with another run holding `run.lock`.
- **Handle an interruption:** `exit_codes {}` shows that 130 is `INTERRUPTED` and that nothing was completed.
- **Build the agent table:** `exit_codes {}` returns the 18 codes so the agent can decide without parsing text.

### Tool `skill`

**Purpose.** Returns the documentation embedded in the binary as Markdown, whole or by topic.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `topic` | string | no | everything | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory` or `reference` |

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Markdown in `content[0].text`. The tool does not return `structuredContent`.

**Effects and permissions.** Read-only. The documentation is already compiled into the binary, so the answer needs no network.

**Refusals and limits.** A topic outside the list is rejected by the schema, before the tool runs.

**Examples.**

- **Learn the commands:** `skill { "topic": "cli" }` returns the CLI manual with the reference generated from the registry.
- **Understand the keys:** `skill { "topic": "tui" }` returns the modules, the keys per module and the theme.
- **Investigate a failure:** `skill { "topic": "troubleshooting" }` returns symptom, cause, command and exit code for each situation.
- **Migrate an old machine:** `skill { "topic": "migration" }` returns the SetupVibe 1 guide.
- **Find item ids:** `skill { "topic": "inventory" }` returns the profiles and one table per category.

### Tool `config_list`

**Purpose.** Lists the `settings.json` preferences already merged with the defaults, plus the schema the binary knows.

**Input.**

Only the common `edition` field: optional text with the edition of the request; without it, the connection edition applies.

**Output.** `file` (path), `values` (flattened key to effective value) and `schema`, a list with `key`, `type`, `default`, `values` for an enum and `description`.

**Effects and permissions.** Read-only. It does not create `settings.json`; on a machine without the file, `values` holds the defaults.

**Refusals and limits.** No refusal of its own. An invalid file becomes a tool error while reading the JSON.

**Examples.**

- **See the effective format:** `config_list {}` shows `output.format` with the value in force, not what the file literally holds.
- **Check the palette:** `config_list {}` shows `tui.theme` and the `night` default in the schema.
- **List the defaults:** `config_list {}` shows the value of each key even on a machine without `settings.json`.
- **Read the schema:** `config_list {}` returns `values` and `default` of each key so the agent can validate a choice.
- **Locate the file:** `config_list {}` returns `file`, useful when `SETUPVIBE_HOME` points elsewhere.

### Tool `config_get`

**Purpose.** Returns the effective value of one `settings.json` key.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `key` | string | yes | none | Key in dot notation, such as `output.format`; at least 1 character |

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** `key`, `value` and `exists`. When the key does not exist, `value` is `null` and `exists` is `false`.

**Effects and permissions.** Read-only. It does not create the file and does not change the key.

**Refusals and limits.** An unknown key returns `exists: false` with `isError: true`; there is no CLI exit code on this path. The tool reads `settings.json` only, not `config.json`.

**Examples.**

- **Read the output format:** `config_get { "key": "output.format" }` returns `text` when nothing was written.
- **Read the language:** `config_get { "key": "tui.language" }` returns `pt-BR` or `en`.
- **Handle a missing key:** `config_get { "key": "editor.preferred" }` returns `exists: false` and marks `isError`.
- **Check the icons:** `config_get { "key": "tui.icons" }` returns `true` or `false`.
- **Check the aliases:** `config_get { "key": "shell.agentAliases" }` returns the agent alias switch.

### Tool `credentials_status`

**Purpose.** Shows the vault state: file, existence, master key source and stored names, without values.

**Input.**

Only the common `edition` field: optional text with the edition of the request; without it, the connection edition applies.

**Output.** `file`, `exists`, `masterKeySource` (`env`, `file` or `none`), `count` and `names`, a list of names.

**Effects and permissions.** Read-only. It does not create the vault or the key. It never returns a credential value.

**Refusals and limits.** No refusal of its own. An unreadable vault shows `count: 0` and no names, without exposing the content.

**Examples.**

- **See whether the vault exists:** `credentials_status {}` returns `exists: false` on a new machine.
- **Check the key source:** `credentials_status {}` returns `masterKeySource: "env"` when the key comes from the variable.
- **Count credentials:** `credentials_status {}` returns `count` and `names`, with no value.
- **Check names:** `credentials_status {}` shows `github.token` or `openai.api_key` once they were stored.
- **Investigate an empty vault:** `credentials_status {}` shows `count: 0` after `credentials clear`, with `exists: true`.

### Tool `system`

**Purpose.** Describes the detected machine: system, version, architecture, WSL, headless, public IP, variant and SetupVibe 1 traces.

**Input.**

Only the common `edition` field: optional text with the edition of the request; without it, the connection edition applies.

**Output.** CLI envelope with `data.edition`, `system`, `id`, `name`, `version`, `arch`, `wsl`, `headless`, `publicIp`, `variant`, `distro` when present and `setupvibe1`, with `found`, `edition` and `traces`.

**Effects and permissions.** Read-only. It runs `system --no-update-check`, so it prints no version notice and changes no file.

**Refusals and limits.** An unsupported system returns exit code 11 (`UNSUPPORTED_SYSTEM`) and the tool marks `isError`. The tool uses `--no-update-check`, so it returns no `update` block; use the CLI to see it.

**Examples.**

- **Decide compatibility:** `system {}` returns `system: "debian"` and `arch: "x64"` before suggesting an item.
- **Check WSL:** `system {}` returns `wsl: true` when the distribution runs inside WSL.
- **See a headless machine:** `system {}` returns `headless: true` and explains why GUI items leave the selection.
- **Choose the Portainer layout:** `system {}` returns `variant: "remote-exposed"` when the machine has a public IP.
- **Detect SetupVibe 1:** `system {}` returns `setupvibe1.found` and the `traces` list, before pointing to the `migration` topic.

### Tool `list`

**Purpose.** Lists the edition inventory items with the status of each one on this machine.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `category` | string | no | all | Category id, such as `ai`, `languages` or `security` |

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.system` and `data.items`, each item with `id`, `name`, `category`, `version`, `default`, `status` and `elsewhere` when the command comes from another manager.

**Effects and permissions.** Read-only. It does not install, remove or change `selection.json`.

**Refusals and limits.** An unsupported system returns exit code 11. An unknown category returns an empty list, without an error.

**Examples.**

- **See the whole inventory:** `list {}` returns every item of the edition with the current status.
- **Focus on AI agents:** `list { "category": "ai" }` returns only the `ai` category.
- **Find items from another manager:** `list {}` shows `status: "other"` and `elsewhere` with the path of the current copy.
- **Separate what is missing:** `list {}` shows `available`, `failed` and `outdated`, which the agent uses to choose the next step.
- **Feed an install:** `list { "category": "languages" }` returns ids valid for the `install` tool.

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

- **Explain an item:** `item { "id": "docker" }` returns the long description to answer what the tool does.
- **Find the program:** `item { "id": "node" }` returns `binary` with the path in `PATH`.
- **See what requires it:** `item { "id": "jq" }` returns `requiredBy` before suggesting a removal.
- **Know when it came in:** `item { "id": "claude-code" }` returns `installedAt` and `installedAtSource`.
- **Build the command:** `item { "id": "neovim" }` returns `command` for the person to run in the terminal.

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

**Purpose.** Checks installed items against the version pinned in the inventory, running each item check.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `items` | array of string | no | the selection | Item ids, each in the `[a-z0-9][a-z0-9-]*` format |

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.system` and `data.results`, each result with `id`, `status` (`ok` or `fail`), `output` and `expected` when the item declares the expected version.

**Effects and permissions.** Read-only. It runs the verification command of each item and installs or fixes nothing.

**Refusals and limits.** An unknown item returns exit code 2 (`USAGE`). A failing item makes the CLI exit with 10 (`PARTIAL`) and the tool mark `isError`, even with the results in `data`.

**Examples.**

- **Check the selection:** `check {}` returns one result per selected item.
- **Check one item:** `check { "items": ["node"] }` shows the found and the expected version.
- **Find a wrong version:** `check { "items": ["node", "uv"] }` returns `status: "fail"` on the item off its version.
- **Explain the failure:** `check { "items": ["docker"] }` returns `output` and `expected` to show the person what differs.
- **Before updating:** `check { "items": ["node", "docker"] }` confirms what is off before `update`.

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

**Purpose.** Installs inventory items and their requirements, with a plan by default.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `items` | array of string | yes | none | One or more inventory item IDs |
| `dry_run` | boolean | no | `true` | `true` returns the plan; `false` installs |
| `force` | boolean | no | `false` | `true` reinstalls items that already pass their check |
| `confirm_security` | boolean | no | – | Passes `--confirm-security`. Only Server uses it; Omarchy accepts and ignores it |

The Omarchy `install` has no `--external`, so the tool has no `external` field when the server is started by `setupvibe omarchy mcp`; started without an edition, `external` in an Omarchy call returns 2 before the CLI runs.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.dryRun` and `data.steps` (id, description, commands, action) in the plan, or `data.results` and `data.log` in the real run. Without `init`, it returns `data.init: false`.

**Effects and permissions.** With `dry_run: true`, no file changes. With `false`, it installs in the user space, may use `sudo` and the network, writes the log and updates `selection.json`.

**Refusals and limits.** Without `init` it returns exit code 3 (`CONFIG`). An unknown id returns 2 (`USAGE`). `sudo` without a password returns 13 (`SUDO_PASSWORD`), an unsupported item returns 11 and a partial failure returns 10. All of them mark `isError`.

**Examples.**

- **Plan before installing:** `install { "items": ["node"], "dry_run": true }` returns the steps without changing the machine.
- **Install two items:** `install { "items": ["node", "uv"], "dry_run": false }` installs and returns `results`.
- **Reinstall a broken item:** `install { "items": ["docker"], "dry_run": false, "force": true }` redoes it even with a passing check.
- **Find the blocker:** `install { "items": ["node"], "dry_run": false }` before `init` returns exit 3 with `data.init: false`.
- **Check edition support:** `install { "edition": "omarchy", "items": ["terraform"], "external": true }` with the server started without an edition returns 2.

### Tool `remove`

**Purpose.** Removes items installed in the user space, with a plan by default and mandatory confirmation in the real run.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `items` | array of string | yes | none | One or more inventory item IDs |
| `dry_run` | boolean | no | `true` | `true` returns the plan; `false` removes |
| `confirm` | boolean | no | `false` | The person confirmed the removal; required with `dry_run: false` |
| `include_native` | boolean | no | `false` | Also removes system package manager packages |
| `force` | boolean | no | `false` | Removes even when another selected item requires it, or when `init` found it already installed |

The Omarchy `remove` has no `--external`, so the tool has no `external` field when the server is started by `setupvibe omarchy mcp`; started without an edition, `external` in an Omarchy call returns 2 before the CLI runs.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.steps` in the plan or `data.results` in the real run. A local refusal returns `{ exitCode: 2, ok: false, error }`.

**Effects and permissions.** With `dry_run: true`, nothing changes. With `false` and `confirm: true`, it removes what SetupVibe installed, updates `selection.json` and writes the log; with `force`, it removes an adopted item or one required by another selected item.

**Refusals and limits.** Without `confirm` and with `dry_run: false`, the tool refuses before running the CLI, with exit code 2. An unknown id returns 2, an item required by another selected item or adopted by `init` leaves only with `force: true`, and the refusal without force returns 10 (`PARTIAL`).

**Examples.**

- **See the plan:** `remove { "items": ["node"], "dry_run": true }` returns the steps without removing anything.
- **Remove after confirmation:** `remove { "items": ["node"], "dry_run": false, "confirm": true }` removes and returns `results`.
- **Test the refusal:** `remove { "items": ["node"], "dry_run": false }` returns exit 2 and the message to ask for confirmation first.
- **Include the system package:** `remove { "items": ["docker"], "dry_run": true, "include_native": true }` shows the plan with the native package.
- **Check edition support:** `remove { "edition": "omarchy", "items": ["terraform"], "external": true }` with the server started without an edition returns 2.

### Tool `update`

**Purpose.** Updates the selected items whose pinned version changed in this binary's inventory.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `dry_run` | boolean | no | `true` | `true` returns the plan; `false` updates |
| `confirm_security` | boolean | no | – | Passes `--confirm-security`. Only Server uses it; Omarchy accepts and ignores it |

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.steps` in the plan or `data.results` in the real run, plus `data.outdated`, with `id`, `from` and `to` of each item.

**Effects and permissions.** With `dry_run: true`, nothing changes. With `false`, it reinstalls the outdated items, writes the log and updates `selection.json`.

**Refusals and limits.** Without `init` it returns 3 (`CONFIG`), a partial failure returns 10, an unsupported system returns 11 and `sudo` without a password returns 13. The tool does not expose `--external`.

**Examples.**

- **Plan the update:** `update { "dry_run": true }` returns `outdated` and the steps.
- **Apply it:** `update { "dry_run": false }` reinstalls what changed and returns `results`.
- **Confirm it is current:** `update {}` returns `outdated: []` when nothing changed.
- **After an upgrade:** `update { "dry_run": true }` shows what the new binary now pins.
- **See a partial failure:** `update { "dry_run": false }` returns exit 10 with the steps that failed.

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

**Purpose.** Returns only the SetupVibe findings that `doctor` shows: prerequisites, items, shell, SetupVibe 1 leftovers and exposed containers.

**Input.**

Only the common `edition` field: optional text with the edition of the request; without it, the connection edition applies.

**Output.** `ok` and `findings`, each finding with `id`, `level` (`ok`, `warn` or `fail`), `text`, `fix` when present, `safe` when `doctor --fix` applies it and `params` with the values used in the text.

**Effects and permissions.** Read-only. It checks files, PATH and containers; it applies no fix and writes nothing.

**Refusals and limits.** It has no refusal of its own and does not mark `isError` for a finding: `ok: false` appears when a warning or problem exists.

**Examples.**

- **See what is missing before init:** `health {}` returns the `init` finding with the pending prerequisites.
- **After a failure:** `health {}` shows the items failing their check and the command that fixes them.
- **Find SetupVibe 1:** `health {}` returns the `v1` finding with the traces found.
- **Check exposed containers:** `health {}` returns `docker-exposed` when a container publishes a port on every interface.
- **Compare with doctor:** `health {}` brings only the SetupVibe findings; for the runtime and the terminal, use the `doctor` tool.

### Tool `doctor`

**Purpose.** Runs the CLI `doctor`: runtime, terminal and configuration checks plus the SetupVibe findings, each with the command that fixes it.

**Input.**

Only the common `edition` field: optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.ok`, `data.runtime` (each check with `name`, `status` and `detail`) and `data.findings`, as in the `health` tool.

**Effects and permissions.** Read-only. It applies no fix; for that, use `{{bin}} doctor --fix` in the terminal.

**Refusals and limits.** With a fail finding, the CLI returns exit code 3 (`CONFIG`) and the tool marks `isError`, even with the data in the envelope. Through MCP, the stdin and stdout checks warn that they are not a TTY, because the subprocess uses pipes.

**Examples.**

- **Full diagnosis:** `doctor {}` returns runtime and findings in the same call.
- **Before installing:** `doctor {}` shows a pending init and failing items, before an `install`.
- **After a failure:** `doctor {}` returns the finding with the command that fixes it and `isError` when there is a fail.
- **Check the configuration:** `doctor {}` shows a missing settings file, the master key and the vault source.
- **Separate runtime from findings:** use `doctor {}` for everything and `health {}` only for the SetupVibe findings.

### Tool `report`

**Purpose.** Builds the machine report in Markdown to attach to an issue, without secrets.

**Input.**

Only the common `edition` field: optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.markdown`, the same text as `{{bin}} report`: binary, system, init, doctor, selected items, external apps, last run and the final log events.

**Effects and permissions.** Read-only. It writes no file; to generate one, use `{{bin}} report --output file.md`.

**Refusals and limits.** No refusal of its own. The CLI returns 0 and the tool does not mark `isError`.

**Examples.**

- **Open an issue:** `report {}` returns the Markdown to paste into the bug form.
- **After a failure:** `report {}` includes the failed steps and the end of the log.
- **Ask for help:** `report {}` brings system, version and doctor findings without asking the person for a command.
- **Compare two machines:** `report {}` on each one shows differences in system and selection.
- **Check the masking:** `report {}` brings no credential value and no environment dump.

### Tool `init`

**Purpose.** Checks the requirements and installs the SetupVibe prerequisites (build dependencies and mise), with a plan by default.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `dry_run` | boolean | no | `true` | `true` returns the plan and the checks; `false` installs |

The `user`, `ssh_key` and `nopasswd` fields exist only in the Remote `init`. With the server started by `setupvibe omarchy mcp`, they are not in the schema; started without an edition, sending them in a call for this edition returns 2 (`USAGE`) before the CLI runs.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.checks` and `data.steps` in the plan, or `data.results` in the real run. Success writes the `init` record to `config.json`.

**Effects and permissions.** With `dry_run: true`, nothing changes, but the network and clock checks run. With `false`, it installs the `initOnly` items and writes `config.json`.

**Refusals and limits.** Root without `--user` returns 12, the other edition set up returns 2, low disk returns 14, network or clock off returns 5, unsupported system returns 11, `sudo` without a password returns 13 and a partial failure returns 10. The tool does not expose `--skip-network-check`.

**Examples.**

- **Check before installing:** `init { "dry_run": true }` returns the checks and the prerequisite plan.
- **Install the prerequisites:** `init { "dry_run": false }` installs build deps and mise and records the `init`.
- **See the disk blocker:** `init { "dry_run": true }` returns the `disk` check with `fail` and exit code 14.
- **Check the edition:** `init { "dry_run": true }` shows the `edition` check when the other edition is already set up.
- **After fixing the network:** `init { "dry_run": false }` runs the checks again and moves to the plan.

### Tool `migration_status`

**Purpose.** Says whether the migration from SetupVibe 1 is possible in this edition and what it would change. It is the same read of the Migration screen of the TUI, of the `/migrate` page of the web and of `GET /api/v1/migration`.

**Input.**

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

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

**Purpose.** Lists the runs stored in `~/.setupvibe/logs` and returns the events of one of them.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `run` | string | no | the newest run | Log file name returned in `runs` |

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** `ok`, `runs` (newest first), `run` (the chosen one or `null`), `events` with `time`, `item`, `action`, `status` and `message`, and `failed`, the count of failed events.

**Effects and permissions.** Read-only. It neither deletes nor writes a log.

**Refusals and limits.** A name outside `runs` returns `{ ok: false, error, runs }` and marks `isError`, without running the CLI.

**Examples.**

- **See the last run:** `logs {}` returns the events of the newest run.
- **Open a specific run:** `logs { "run": "2026-11-13T...-auto.log" }` returns the events of that file.
- **Count failures:** `logs {}` returns `failed`, the count of events with status fail.
- **Machine without a run:** `logs {}` returns `runs: []` and `run: null`.
- **Investigate an install:** `logs {}` shows the item event with the error message below the step.

### Tool `tailscale`

**Purpose.** Reads the local Tailscale client: this machine state, tailnet, machines with the connection type, published services and health warnings.

**Input.**

Only the common `edition` field: optional text with the edition of the request; without it, the connection edition applies.

**Output.** `ok: true`, `installed`, `state`, `version`, `authUrl` when login is needed, `tailnet`, `self`, `health`, `peers`, `exitNodeInUse`, `serve` and `error` when the read fails.

**Effects and permissions.** Read-only. It calls the local client (`tailscale status` and `serve`), without the Tailscale API, and may take a few seconds.

**Refusals and limits.** No refusal of its own: without the client installed it returns `installed: false`. The network check (`netcheck`) lives in the TUI Tailscale module.

**Examples.**

- **See whether the client exists:** `tailscale {}` returns `installed: false` when Tailscale is not on the machine.
- **Read the state:** `tailscale {}` returns `state: "Running"` and the machine IP in `self.ips`.
- **List the machines:** `tailscale {}` returns `peers` with `online`, `relay` and `lastSeen` of each one.
- **Check services:** `tailscale {}` returns `serve` with the published address and the target.
- **See the exit node:** `tailscale {}` returns `exitNodeInUse` when the machine uses an exit node.

### Tool `machine`

**Purpose.** Returns one reading of the machine: host, kernel, uptime, CPU, load, memory, swap, disks, network and the processes using the most CPU.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `processes` | integer | no | `8` | How many processes to return, from 0 to 50 |

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** `ok: true`, `info` (hostname, kernel, architecture, CPU model and cores, load, memory, swap, uptime, disks and interfaces) and `live` (cpu, perCore, memUsed, memTotal, swapUsed, swapTotal, load, net, disks, temps, processes, processCount and uptimeSec).

**Effects and permissions.** Read-only. It waits about one second between two readings, because CPU and network are computed as a delta.

**Refusals and limits.** No refusal of its own. A `processes` value outside 0 to 50 is rejected by the schema.

**Examples.**

- **Snapshot of the machine:** `machine {}` returns `info` and `live` with the eight processes using the most CPU.
- **See more processes:** `machine { "processes": 20 }` returns twenty processes.
- **Only the summary:** `machine { "processes": 0 }` returns `live.processes: []` and keeps CPU, memory and disks.
- **Check memory and swap:** `machine {}` returns `live.memUsed`, `memTotal`, `swapUsed` and `swapTotal`.
- **Check the disks:** `machine {}` returns `info.disks` with usage, free space and percentage per mount point.

### Edition tools

Every operation that changes the machine starts from `dry_run: true` and
returns the plan of the command's own `--dry-run`. To apply, send
`dry_run: false` with `confirm: true`, after showing the plan to the user. An
action without `--dry-run` in the CLI returns, in the preview, a plan in the
same format (`{ dryRun, provider, action, target, steps[] }`) without running
anything. An edition outside the tool, an unknown field or an invalid value
returns `exitCode: 2` before the CLI runs; a refused host, such as Windows
Server, returns 11. None of these tools exists when the server starts with
`linux` or `server`.

### Tool `omarchy_qemu`

**Purpose.** Manages QEMU on Omarchy through the `qemu` commands: KVM, programs, Debian media and VMs.

**Input.** `operation.action` and the fields of each action:

| Action | Fields | Preview |
| --- | --- | --- |
| `doctor`, `iso_list`, `vm_list` | none | read-only |
| `status` | `name` | read-only |
| `init`, `iso_fetch` | `dry_run`, `confirm` | `--dry-run` |
| `create` | `name`, `iso`, `cpus`, `memory_mib`, `disk_gib`, `ssh_port` | `--dry-run` |
| `start`, `stop`, `eject` | `name` | `--dry-run` |
| `provision` | `name`, `user`, `host_key_file`, `identity_file` | `--dry-run` |
| `rekey` | `name`, `host_key_file`, `confirm_name` | `--dry-run` |
| `remove` | `name`, `confirm_name`, `delete_disk` | `--dry-run` |

| Field | Type | Required | Default | Actions | Effect |
| --- | --- | --- | --- | --- | --- |
| `name` | string, letter or digit followed by letters, digits, `_` or `-`, up to 40 characters | yes | – | all except `doctor`, `iso_list`, `vm_list`, `init` and `iso_fetch` | VM name |
| `iso` | `debian` or `debian-12`/`debian-13` with version and `-amd64-netinst` | no | the newest cached Debian medium | `create` | Installation media |
| `cpus` | integer from 1 to 256 | no | `2` | `create` | Virtual CPUs |
| `memory_mib` | integer from 512 to 1048576 | no | `4096` (4G) | `create` | Memory in MiB |
| `disk_gib` | integer from 2 to 65536 | no | `30` | `create` | Disk in GiB |
| `ssh_port` | integer from 1024 to 65535 | no | first free port from `2222` | `create` | SSH port forwarded on the host |
| `user` | string, Linux login up to 32 characters | yes in `provision` | – | `provision` | Personal account in the guest |
| `host_key_file` | absolute path | no in `provision`, yes in `rekey` | – | `provision`, `rekey` | Host public key read on the VM console; in `rekey`, the new key |
| `identity_file` | absolute path | no | – | `provision` | Private key used to log in to the VM |
| `confirm_name` | string, same format as `name` | yes to apply `remove` and `rekey` | – | `remove`, `rekey` | Repeats the name to remove the VM or replace its pinned key |
| `delete_disk` | boolean | no | `false` | `remove` | Also deletes the disk |
| `dry_run` | boolean | no | `true` | writes | `true` returns the plan; `false` applies |
| `confirm` | boolean | no | `false` | writes | The person saw the plan and confirmed |

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** `ok`, `edition`, `exitCode`, `dryRun` on writes and `data` with the plan (`{ dryRun, provider, action, target, steps[] }`) or the CLI result.

**Effects and permissions.** The preview writes nothing and takes no lock. Applying needs `dry_run: false` and `confirm: true`; an applied `remove` or `rekey` also needs `confirm_name` equal to `name`, and the disk stays unless `delete_disk: true`.

**Refusals and limits.** An invalid name or an unknown field returns 2 before the CLI. A failure returns the message without `details`, because the guest diagnostic may carry private content. `vm console` needs a terminal and stays out of MCP.

**Examples.**

- **Check the host:** `omarchy_qemu { "operation": { "action": "doctor" } }` returns KVM, programs, memory and disk.
- **Media preview:** `omarchy_qemu { "operation": { "action": "iso_fetch" } }` returns the download and signature steps without downloading.
- **VM preview:** `omarchy_qemu { "operation": { "action": "create", "name": "dev", "memory_mib": 4096 } }` returns the steps without creating the disk.
- **Prepare Remote:** `omarchy_qemu { "operation": { "action": "provision", "name": "dev", "user": "ana", "host_key_file": "/home/ana/dev_host.pub" } }` shows the key and binary checks.
- **Replace the pinned key:** `omarchy_qemu { "operation": { "action": "rekey", "name": "dev", "host_key_file": "/home/ana/dev_host.pub" } }` shows the old and the new fingerprint before replacing it (spec 0078).
- **Remove:** `omarchy_qemu { "operation": { "action": "remove", "name": "dev", "confirm_name": "dev", "dry_run": false, "confirm": true } }` removes the definition and keeps the disk.

### Tool `omarchy_pack`

**Purpose.** Inspects and applies components of the Promovaweb pack through the `pack` commands.

**Input.** `operation.action` `list` and `show` without fields; `install` with `components` and `backup_existing`; `update` and `remove` with `components`. Writes take `dry_run` and `confirm`.

| Field | Type | Required | Default | Actions | Effect |
| --- | --- | --- | --- | --- | --- |
| `components` | array of 1 to 6 among `shortcuts`, `portal`, `theme`, `wallpaper`, `plugin`, `tmux` | no | all | `install`, `update`, `remove` | Pack components |
| `backup_existing` | boolean | no | – | `install` | Backs up and replaces files that already exist at the destination |
| `dry_run` | boolean | no | `true` | writes | `true` returns the plan; `false` applies |
| `confirm` | boolean | no | `false` | writes | The person saw the plan and confirmed |

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** The plan of `pack --dry-run` or the result. A blocked selection returns `ok: false` with the plan in `data`.

**Effects and permissions.** Writes only under the account's `~/.config` and `~/.local/share`, with a receipt and backups. Removal keeps files the user changed.

**Refusals and limits.** A component outside the manifest returns 2. Applying without `confirm: true` returns 2.

**Examples.**

- **See the pack:** `omarchy_pack { "operation": { "action": "list" } }` returns the components.
- **See authorship and license:** `omarchy_pack { "operation": { "action": "show" } }` returns files, dependencies and licenses.
- **Theme preview:** `omarchy_pack { "operation": { "action": "install", "components": ["theme"] } }` returns the plan and the conflicts.
- **Replace with backup:** `omarchy_pack { "operation": { "action": "install", "backup_existing": true, "dry_run": false, "confirm": true } }` keeps the existing files before writing.
- **Remove one component:** `omarchy_pack { "operation": { "action": "remove", "components": ["theme"] } }` shows what comes back from the backup.

### Tool `edition_skills`

**Purpose.** Manages catalog skills through the `skill` commands, by agent and scope.

**Input.** `operation.action` (`list`, `install`, `update`, `remove`), `id` (skill or group `promovaweb`, `recommended`; required by `install` and `remove`), `agent` (`codex`, `claude-code`, `opencode`, `antigravity-cli`; default `codex`) and `scope` (`project` or `user`; default `project`). Writes take `dry_run` and `confirm`.

| Field | Type | Required | Default | Actions | Effect |
| --- | --- | --- | --- | --- | --- |
| `id` | `brandfy-setup`, `companify-setup`, `termfy-init`, `herdrfy`, `astrofy-setup`, `designfy`, `discordfy`, `ebookfy-01-organizar`, `inboundfy`, `mvpfy`, `pagespeedfy-otimizar-pagina`, `specsfy-setup`, `better-accessibility`, or the groups `promovaweb` and `recommended` | yes in `install` and `remove` | every managed skill | all | Skill or group |
| `agent` | `codex`, `claude-code`, `opencode`, `antigravity-cli` | no | `codex` | all | Agent that reads the skill |
| `scope` | `project`, `user` | no | `project` | all | Current project or session account |
| `dry_run` | boolean | no | `true` | writes | `true` returns the plan; `false` applies |
| `confirm` | boolean | no | `false` | writes | The person saw the plan and confirmed |

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** The skills with revision and destination, or the plan and result of the operation. A failure keeps the report in `data`.

**Effects and permissions.** `list` only reads. Writes go to the agent's skills folder with a receipt; a copy changed outside SetupVibe is kept.

**Refusals and limits.** An ID outside the catalog returns 2. The Linux and Server editions do not have this tool.

**Examples.**

- **List:** `edition_skills { "operation": { "action": "list" } }` returns the Codex skills of the project.
- **Group preview:** `edition_skills { "operation": { "action": "install", "id": "promovaweb" } }` returns the plan without downloading.
- **Install for Claude Code:** `edition_skills { "operation": { "action": "install", "id": "herdrfy", "agent": "claude-code", "dry_run": false, "confirm": true } }`.
- **Update in the account:** `edition_skills { "operation": { "action": "update", "scope": "user" } }` shows the skills whose revision changes.
- **Remove:** `edition_skills { "operation": { "action": "remove", "id": "recommended", "dry_run": false, "confirm": true } }` removes the managed group.

### Tool `edition_ecosystem`

**Purpose.** Reads the Promovaweb catalog of the edition and installs one of its CLIs.

**Input.** `operation.action` `list`, without fields, or `install` with the `id` of a catalog CLI and `dry_run`, `confirm`.

| Field | Type | Required | Default | Actions | Effect |
| --- | --- | --- | --- | --- | --- |
| `id` | `clickupfy`, `designfy`, `discordfy`, `inboundfy`, `pagespeedfy`, `specsfy`, `astrofy`, `ebookfy`, `mvpfy`, `stacksfy` | yes | – | `install` | Catalog CLI |
| `dry_run` | boolean | no | `true` | `install` | `true` returns the plan; `false` installs |
| `confirm` | boolean | no | `false` | `install` | The person saw the plan and confirmed |

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** `list` returns the `promovaweb` items, the distributions and the classified projects; `install` returns the plan or the result of `install`.

**Effects and permissions.** The install uses the exact catalog version through the edition's mise.

**Refusals and limits.** An ID outside the catalog returns 2 before the CLI; a CLI without support for the system returns 11.

**Examples.**

- **See the catalog:** `edition_ecosystem { "operation": { "action": "list" } }`.
- **Preview:** `edition_ecosystem { "operation": { "action": "install", "id": "specsfy" } }` returns the plan of `install --dry-run`.
- **Install:** `edition_ecosystem { "operation": { "action": "install", "id": "clickupfy", "dry_run": false, "confirm": true } }`.
- **Explicit edition:** `edition_ecosystem { "edition": "omarchy", "operation": { "action": "list" } }` keeps the target visible.
- **Unknown ID:** `edition_ecosystem { "operation": { "action": "install", "id": "go" } }` returns 2; use the `install` tool for the inventory.

## Resources

Resources are passive reads, with no argument beyond the URI. The `<bin>://` scheme avoids a collision with other servers in the same client.

### Tool `tailscale_manage`

**Purpose.** Manages the Tailscale of the machine through the `tailscale` commands (spec 0049): services published with Serve, Funnel, node settings (`tailscale set`), the session (`up`, `down`, `logout` and the login URL) and the Panel (spec 0054), SetupVibe by the machine name in the tailnet. It exists on Remote, Server, Linux and Omarchy.

**Input.** `operation.action` and the fields of each action; fields that do not apply to the action are ignored:

- Reads: `serve_list`, `funnel_list`, `prefs` and `login_url` (the login URL of `tailscale login --url-only`, never an auth key).
- `serve_add`: `port` (integer from 1 to 65535, local port on `127.0.0.1`), `path` (such as `/` or `/app`), `listen` (port in the tailnet; required with `tcp`), `http` (boolean, HTTP instead of HTTPS) and `tcp` (boolean, forwards the whole TCP port).
- `serve_remove`: `path`, `listen`, `http` and `tcp`, as in the `serve_add` that created the address.
- `funnel_on` and `funnel_off`: `listen` (443, 8443 or 10000; default 443).
- Panel (spec 0054): `panel_status` reads whether SetupVibe is published by the machine name in the tailnet, with the address, target, port and impediments; `panel_on` publishes it at HTTPS 443 `/` (never with Funnel) and fixes the target when the service port changed, with `replace` (boolean) to replace another target already published at the address; `panel_off` removes only the panel entry.
- `set`: `accept_routes`, `accept_dns`, `advertise_exit_node`, `exit_node` (name or IP; `off` to stop), `exit_node_allow_lan`, `ssh`, `shields_up`, `hostname`, `advertise_routes` (CIDRs separated by commas) and `auto_update`.
- `up`, `down` and `logout`: `after` (1 to 60 seconds in the background, only on `down` and `logout`).
- On writes: `dry_run` (boolean; default `true`), `confirm` (boolean; default `false`), `confirm_public` (Funnel), `confirm_sensitive` (exit node, shields up or SSH off) and `confirm_disconnect` (`down` and `logout`) and `confirm_replace` (`panel_on` with `replace`).

Common field: `edition`, with `remote`, `server`, `linux` or `omarchy`; without it, the connection edition applies.

**Output.** `ok`, `edition`, `exitCode`, `dryRun` on writes and the `data` of the command: `services` and `routes` on `serve_list`, `available`, `ports` and `listeners` on `funnel_list`, `settings`, `sudoRequired` and `exitNodes` on `prefs`, the plan (`steps`, `argv`, `sudoRequired`) on a preview and `changes` on `set`, and `enabled`, `url`, `target`, `port`, `aligned` and `impediments` on `panel_status`.

**Effects and permissions.** The reads write nothing. Every write starts from `--dry-run`; applying needs `dry_run: false` and `confirm: true`, and a sensitive action also needs its named confirmation. A write tries without sudo and retries with sudo when `tailscaled` refuses; without sudo available, it returns 13 and suggests `tailscale set --operator=$USER`.

**Refusals and limits.** Applying without `confirm`, `confirm_public`, `confirm_sensitive`, `confirm_disconnect` or `confirm_replace` when the action needs it is refused before any call to Tailscale, with the reason to show the person. Another edition in `edition` or a field out of range returns 2. `down` and `logout` drop the tailnet access to this machine: use `after` so the answer arrives first. No key shows in the answer.

**Examples.**

- **List the services:** `tailscale_manage { "operation": { "action": "serve_list" } }` returns `services` with the URL, target and Funnel of each address.
- **Preview a publication:** `tailscale_manage { "operation": { "action": "serve_add", "port": 3000, "path": "/app" } }` returns the plan without publishing.
- **Open to the internet:** `tailscale_manage { "operation": { "action": "funnel_on", "listen": 443, "dry_run": false, "confirm": true, "confirm_public": true } }` opens the address after the person saw the URL and the port.
- **Publish the Panel:** `tailscale_manage { "operation": { "action": "panel_on", "dry_run": false, "confirm": true } }` publishes SetupVibe at `https://<machine>.<tailnet>.ts.net`; with another target at the address, the refusal names it and asks for `replace: true` with `confirm_replace: true`.
- **Accept routes:** `tailscale_manage { "operation": { "action": "set", "accept_routes": true, "dry_run": false, "confirm": true } }` turns the option on and returns `changes`.
- **Disconnect with a delay:** `tailscale_manage { "operation": { "action": "down", "after": 5, "dry_run": false, "confirm": true, "confirm_disconnect": true } }` schedules the disconnect and answers before the drop.

### Tool `docker_info`

**Purpose.** Reads Docker Engine version, container and image counts, Swarm state and disk use measured by the service.

**Input.**

Only the common `edition` field: optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data` carrying `engine_version`, `api_version`, `os`, `architecture`, `containers`, `running`, `paused`, `stopped`, `images`, `swarm` and disk use.

**Effects and permissions.** Read-only over the local Docker socket. Requires socket access and, when this home has a service account, Docker access turned on.

**Refusals and limits.** Docker access off or unreadable socket return `exitCode: 7`; missing Docker returns `6`; unreachable Engine returns `5`. Over HTTP, this tool appears only when Docker access is on.

**Examples.**

- **Check the Engine version:** `docker_info {}` returns `engine_version` and `api_version`.
- **Check if Swarm is active:** `docker_info {}` includes the `swarm` field for the local node.
- **Count active containers:** `docker_info {}` shows `running`, `paused` and `stopped`.
- **Check daemon OS and arch:** `docker_info {}` returns `os` and `architecture`.
- **Pick an edition:** `docker_info { "edition": "server" }` reads the Engine using the Server edition.

### Tool `docker_containers`

**Purpose.** Lists local Docker containers with short ID, image, state, ports, CPU, memory and creation time.

**Input.**

Only the common `edition` field: optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.containers`, list of containers with `short_id`, `name`, `image`, `state`, `status`, `ports`, `cpu_percent`, `mem_bytes` and `created`.

**Effects and permissions.** Read-only over the local Docker socket. Requires socket access and Docker access turned on when a service account is configured.

**Refusals and limits.** Without the service running, `cpu_percent` and `mem_bytes` may be null. Access off returns `exitCode: 7`; missing Docker returns `6`; Engine error returns `5`.

**Examples.**

- **List all containers:** `docker_containers {}` returns the full collection.
- **Find stopped containers:** filter `state != "running"` in the list returned by `docker_containers {}`.
- **Check published ports:** inspect the `ports` field of each item from `docker_containers {}`.
- **Get the short ID before an action:** use `short_id` returned by `docker_containers {}`.
- **Query another edition:** `docker_containers { "edition": "linux" }` runs under the Linux edition.

### Tool `docker_services`

**Purpose.** Lists Docker Swarm services with mode, replicas and image.

**Input.**

Only the common `edition` field: optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.services`, list of services with `id`, `name`, `mode`, `replicas` and `image`.

**Effects and permissions.** Read-only over the local Docker socket. Requires socket access and Docker access turned on when a service account is configured.

**Refusals and limits.** Outside a Swarm manager node, the list is empty. Access off returns `exitCode: 7`; missing Docker returns `6`; Engine error returns `5`.

**Examples.**

- **List Swarm services:** `docker_services {}` returns all services in the cluster.
- **Find global services:** check `mode: "global"` in the items of `docker_services {}`.
- **Check desired and running replicas:** read `replicas` before scaling a service.
- **Check the running image:** read `image` from each returned service.
- **Query on Server edition:** `docker_services { "edition": "server" }` runs under the Server edition.

### Tool `docker_networks`

**Purpose.** Lists local Docker networks with driver, scope and attached container count.

**Input.**

Only the common `edition` field: optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.networks`, list of networks with `id`, `name`, `driver`, `scope` and `containers`.

**Effects and permissions.** Read-only over the local Docker socket. Requires socket access and Docker access turned on when a service account is configured.

**Refusals and limits.** Access off returns `exitCode: 7`; missing Docker returns `6`; Engine error returns `5`.

**Examples.**

- **List all networks:** `docker_networks {}` shows local drivers and scopes.
- **Find Swarm overlay networks:** filter `driver == "overlay"` in the result.
- **Find unused networks:** filter `containers == 0` before calling `docker_network_remove`.
- **Check the public Swarm network:** look for `network_swarm_public` in the list.
- **Query on Remote edition:** `docker_networks { "edition": "remote" }` runs under the Remote edition.

### Tool `docker_volumes`

**Purpose.** Lists local Docker volumes with driver, mount point and last measured size.

**Input.**

Only the common `edition` field: optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.volumes`, list of volumes with `name`, `driver`, `mountpoint`, `size_bytes` and `size_measured_at`.

**Effects and permissions.** Read-only over the local Docker socket and the local collector database. Requires Docker access turned on when a service account is configured.

**Refusals and limits.** Without a prior collector measurement, `size_bytes` is null. Access off returns `exitCode: 7`; missing Docker returns `6`; Engine error returns `5`.

**Examples.**

- **List local volumes:** `docker_volumes {}` returns names, drivers and sizes.
- **Check the mount point:** read `mountpoint` for a specific volume.
- **Find the largest volumes:** sort the result by `size_bytes`.
- **Check when size was measured:** inspect `size_measured_at` on each item.
- **Query on Omarchy edition:** `docker_volumes { "edition": "omarchy" }` runs under the Omarchy edition.

### Tool `docker_images`

**Purpose.** Lists local Docker images with tags, size, creation time and in-use container count.

**Input.**

Only the common `edition` field: optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.images`, list of images with `id`, `tags`, `size_bytes`, `created` and `in_use`.

**Effects and permissions.** Read-only over the local Docker socket. Requires socket access and Docker access turned on when a service account is configured.

**Refusals and limits.** Access off returns `exitCode: 7`; missing Docker returns `6`; Engine error returns `5`.

**Examples.**

- **List local images:** `docker_images {}` shows all images and their tags.
- **Find unused images:** filter `in_use == 0` before calling `docker_image_remove`.
- **Sum disk usage:** sum `size_bytes` across the returned items.
- **Find untagged images:** look for items with an empty `tags` array.
- **Query on Linux edition:** `docker_images { "edition": "linux" }` runs under the Linux edition.

### Tool `docker_logs`

**Purpose.** Reads trailing log lines of a container or Docker Swarm service, without live streaming.

**Input.**

- `kind`: string (`container` or `service`); required: yes; default: none. Target kind.
- `ref`: string; required: yes; default: none. Container or service id or name.
- `tail`: integer greater than or equal to 1; required: no; default: `200`. Number of trailing lines to read (capped at 1000 in MCP).
- `since`: string; required: no; default: none. Relative duration (`10m`, `1h`), Unix timestamp or ISO 8601 date.
- `timestamps`: boolean; required: no; default: `true`. Includes line timestamps.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.kind`, `data.ref`, `data.lines` (objects with `ts`, `stream`, `line` and, for services, `task` and `node`) and `data.truncated`.

**Effects and permissions.** Read-only over the local Docker socket. Requires socket access and Docker access turned on when a service account is configured.

**Refusals and limits.** In MCP, `tail` is capped at 1000 lines and each line is truncated at 16 KiB with a truncation marker. It does not open a live stream. Access off returns `exitCode: 7`; missing target returns `6`; invalid `since` returns `2`; inactive Swarm or Engine error return `5`.

**Examples.**

- **Trailing container logs:** `docker_logs { "kind": "container", "ref": "web-1", "tail": 100 }` reads the last 100 lines.
- **Filter by time window:** `docker_logs { "kind": "container", "ref": "web-1", "since": "10m" }` returns only the last 10 minutes.
- **Swarm service logs:** `docker_logs { "kind": "service", "ref": "app_web", "tail": 200 }` returns lines with `task` and `node`.
- **Omit timestamps:** `docker_logs { "kind": "container", "ref": "web-1", "timestamps": false }` omits timestamps from lines.
- **MCP cap:** `docker_logs { "kind": "service", "ref": "app_web", "tail": 5000 }` caps the response at 1000 lines.

### Tool `docker_container_start`

**Purpose.** Starts a stopped container, with a dry-run plan by default and mandatory confirmation to execute.

**Input.**

- `ref`: string; required: yes; default: none. Full ID, short ID or name of the container.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` executes.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.steps` in the plan or `data.state` and `data.log` in the real run. Without `confirm: true`, returns `{ exitCode: 2, ok: false, error }`.

**Effects and permissions.** With `dry_run: true`, nothing changes. With `dry_run: false` and `confirm: true`, starts the container and writes the run log in `~/.setupvibe/logs/`.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. Access off returns `7`; missing container returns `6`; Engine error returns `5`.

**Examples.**

- **See the plan:** `docker_container_start { "ref": "web-1" }` shows the plan without starting.
- **Execute after confirmation:** `docker_container_start { "ref": "web-1", "dry_run": false, "confirm": true }` starts the container.
- **Use a short ID:** `docker_container_start { "ref": "a1b2c3d4e5f6", "dry_run": true }` builds the plan by short ID.
- **Test the confirmation guard:** `docker_container_start { "ref": "web-1", "dry_run": false }` refuses with code 2.
- **Specify the edition:** `docker_container_start { "edition": "remote", "ref": "web-1", "dry_run": true }` builds the plan on Remote.

### Tool `docker_container_stop`

**Purpose.** Stops a running container, with a dry-run plan by default and mandatory confirmation to execute.

**Input.**

- `ref`: string; required: yes; default: none. Full ID, short ID or name of the container.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` executes.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.steps` in the plan or `data.state` and `data.log` in the real run. Without `confirm: true`, returns `{ exitCode: 2, ok: false, error }`.

**Effects and permissions.** With `dry_run: true`, nothing changes. With `dry_run: false` and `confirm: true`, stops the container and writes the run log in `~/.setupvibe/logs/`.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. Access off returns `7`; missing container returns `6`; Engine error returns `5`.

**Examples.**

- **See the plan:** `docker_container_stop { "ref": "web-1" }` shows the plan without stopping.
- **Execute after confirmation:** `docker_container_stop { "ref": "web-1", "dry_run": false, "confirm": true }` stops the container.
- **Use a short ID:** `docker_container_stop { "ref": "a1b2c3d4e5f6", "dry_run": true }` builds the plan by short ID.
- **Test the confirmation guard:** `docker_container_stop { "ref": "web-1", "dry_run": false }` refuses with code 2.
- **Specify the edition:** `docker_container_stop { "edition": "server", "ref": "web-1", "dry_run": true }` builds the plan on Server.

### Tool `docker_container_restart`

**Purpose.** Restarts a container, with a dry-run plan by default and mandatory confirmation to execute.

**Input.**

- `ref`: string; required: yes; default: none. Full ID, short ID or name of the container.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` executes.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.steps` in the plan or `data.state` and `data.log` in the real run. Without `confirm: true`, returns `{ exitCode: 2, ok: false, error }`.

**Effects and permissions.** With `dry_run: true`, nothing changes. With `dry_run: false` and `confirm: true`, restarts the container and writes the run log in `~/.setupvibe/logs/`.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. Access off returns `7`; missing container returns `6`; Engine error returns `5`.

**Examples.**

- **See the plan:** `docker_container_restart { "ref": "web-1" }` shows the plan without restarting.
- **Execute after confirmation:** `docker_container_restart { "ref": "web-1", "dry_run": false, "confirm": true }` restarts the container.
- **Use a short ID:** `docker_container_restart { "ref": "a1b2c3d4e5f6", "dry_run": true }` builds the plan by short ID.
- **Test the confirmation guard:** `docker_container_restart { "ref": "web-1", "dry_run": false }` refuses with code 2.
- **Specify the edition:** `docker_container_restart { "edition": "linux", "ref": "web-1", "dry_run": true }` builds the plan on Linux.

### Tool `docker_container_remove`

**Purpose.** Removes a stopped container without force, with a dry-run plan by default and mandatory confirmation to execute.

**Input.**

- `ref`: string; required: yes; default: none. Full ID, short ID or name of the container.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` removes.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.steps` in the plan or `data.target`, `data.name` and `data.log` in the real run. Without `confirm: true`, returns `{ exitCode: 2, ok: false, error }`.

**Effects and permissions.** With `dry_run: true`, nothing changes. With `dry_run: false` and `confirm: true`, removes the stopped container and writes the run log in `~/.setupvibe/logs/`.

**Refusals and limits.** Never forces: a running container is refused by the Engine with `exitCode: 5`. Without `confirm: true` when `dry_run: false`, refuses with `2`. Access off returns `7`; missing container returns `6`.

**Examples.**

- **See the plan:** `docker_container_remove { "ref": "web-1" }` shows the plan without removing.
- **Remove after confirmation:** `docker_container_remove { "ref": "web-1", "dry_run": false, "confirm": true }` removes the stopped container.
- **Use a short ID:** `docker_container_remove { "ref": "a1b2c3d4e5f6", "dry_run": true }` builds the plan by short ID.
- **Test the confirmation guard:** `docker_container_remove { "ref": "web-1", "dry_run": false }` refuses with code 2.
- **Specify the edition:** `docker_container_remove { "edition": "omarchy", "ref": "web-1", "dry_run": true }` builds the plan on Omarchy.

### Tool `docker_service_scale`

**Purpose.** Scales a replicated Docker Swarm service, with a dry-run plan by default and mandatory confirmation to execute.

**Input.**

- `ref`: string; required: yes; default: none. Swarm service id or name.
- `replicas`: integer from 0 to 100; required: yes; default: none. Desired replica count.
- `version`: integer greater than or equal to 0; required: no; default: none. Expected Swarm service version index from the plan (`--service-version`).
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` scales.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.from`, `data.to`, `data.version` and `data.steps` in the plan, or `data.replicas`, `data.version` and `data.log` in the real run.

**Effects and permissions.** With `dry_run: true`, nothing changes. With `dry_run: false` and `confirm: true`, updates replicas in Swarm and writes the run log in `~/.setupvibe/logs/`.

**Refusals and limits.** Refuses global services with `exitCode: 2`. Without `confirm: true` when `dry_run: false`, refuses with `2`. Outside a Swarm manager or on a version conflict (`409`), returns `5`. Access off returns `7`; missing service returns `6`.

**Examples.**

- **See the plan:** `docker_service_scale { "ref": "app_web", "replicas": 3 }` returns the plan with the current version.
- **Scale after confirmation:** `docker_service_scale { "ref": "app_web", "replicas": 3, "version": 10, "dry_run": false, "confirm": true }` applies against version 10.
- **Scale to zero in a plan:** `docker_service_scale { "ref": "app_web", "replicas": 0, "dry_run": true }` previews scaling to 0 replicas.
- **Test the confirmation guard:** `docker_service_scale { "ref": "app_web", "replicas": 2, "dry_run": false }` refuses with code 2.
- **Specify the edition:** `docker_service_scale { "edition": "server", "ref": "app_web", "replicas": 2, "dry_run": true }` builds the plan on Server.

### Tool `docker_service_restart`

**Purpose.** Restarts a Docker Swarm service by incrementing `TaskTemplate.ForceUpdate`, with a dry-run plan by default and mandatory confirmation to execute.

**Input.**

- `ref`: string; required: yes; default: none. Swarm service id or name.
- `version`: integer greater than or equal to 0; required: no; default: none. Expected Swarm service version index from the plan (`--service-version`).
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` restarts.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.forceUpdate`, `data.version` and `data.steps` in the plan, or `data.forceUpdate`, `data.version` and `data.log` in the real run.

**Effects and permissions.** With `dry_run: true`, nothing changes. With `dry_run: false` and `confirm: true`, increments `ForceUpdate` in Swarm and writes the run log in `~/.setupvibe/logs/`.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. Outside a Swarm manager or on a version conflict (`409`), returns `5`. Access off returns `7`; missing service returns `6`.

**Examples.**

- **See the plan:** `docker_service_restart { "ref": "worker" }` returns the plan with the next `ForceUpdate` and current version.
- **Restart after confirmation:** `docker_service_restart { "ref": "worker", "version": 4, "dry_run": false, "confirm": true }` restarts against version 4.
- **Restart without pinning version:** `docker_service_restart { "ref": "worker", "dry_run": false, "confirm": true }` uses the version read at run time.
- **Test the confirmation guard:** `docker_service_restart { "ref": "worker", "dry_run": false }` refuses with code 2.
- **Specify the edition:** `docker_service_restart { "edition": "remote", "ref": "worker", "dry_run": true }` builds the plan on Remote.

### Tool `docker_service_remove`

**Purpose.** Removes a standalone Docker Swarm service (refuses stack services), with a dry-run plan by default and mandatory confirmation to execute.

**Input.**

- `ref`: string; required: yes; default: none. Standalone Swarm service id or name.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` removes.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.steps` in the plan or `data.target`, `data.name` and `data.log` in the real run. Without `confirm: true`, returns `{ exitCode: 2, ok: false, error }`.

**Effects and permissions.** With `dry_run: true`, nothing changes. With `dry_run: false` and `confirm: true`, removes the standalone service and writes the run log in `~/.setupvibe/logs/`.

**Refusals and limits.** Services with the `com.docker.stack.namespace` label are refused with `exitCode: 2`. Without `confirm: true` when `dry_run: false`, refuses with `2`. Outside a Swarm manager returns `5`; access off returns `7`; missing service returns `6`.

**Examples.**

- **See the plan:** `docker_service_remove { "ref": "worker" }` shows the plan without removing.
- **Remove after confirmation:** `docker_service_remove { "ref": "worker", "dry_run": false, "confirm": true }` removes the standalone service.
- **Refusal on a stack service:** `docker_service_remove { "ref": "portainer_portainer", "dry_run": true }` refuses naming the stack.
- **Test the confirmation guard:** `docker_service_remove { "ref": "worker", "dry_run": false }` refuses with code 2.
- **Specify the edition:** `docker_service_remove { "edition": "server", "ref": "worker", "dry_run": true }` builds the plan on Server.

### Tool `docker_image_remove`

**Purpose.** Removes an unused Docker image without force, with a dry-run plan by default and mandatory confirmation to execute.

**Input.**

- `ref`: string; required: yes; default: none. Image id or `repository:tag` reference.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` removes.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.steps` in the plan or `data.target`, `data.name` and `data.log` in the real run. Without `confirm: true`, returns `{ exitCode: 2, ok: false, error }`.

**Effects and permissions.** With `dry_run: true`, nothing changes. With `dry_run: false` and `confirm: true`, removes the unused image and writes the run log in `~/.setupvibe/logs/`.

**Refusals and limits.** Never forces: an image in use by a container is refused by the Engine with `exitCode: 5`. Without `confirm: true` when `dry_run: false`, refuses with `2`. Access off returns `7`; missing image returns `6`.

**Examples.**

- **See the plan:** `docker_image_remove { "ref": "nginx:1.27" }` shows the plan without removing.
- **Remove after confirmation:** `docker_image_remove { "ref": "nginx:1.27", "dry_run": false, "confirm": true }` removes the unused image.
- **Use an image ID:** `docker_image_remove { "ref": "sha256:abc123", "dry_run": true }` builds the plan by ID.
- **Test the confirmation guard:** `docker_image_remove { "ref": "nginx:1.27", "dry_run": false }` refuses with code 2.
- **Specify the edition:** `docker_image_remove { "edition": "linux", "ref": "nginx:1.27", "dry_run": true }` builds the plan on Linux.

### Tool `docker_volume_remove`

**Purpose.** Removes an unused Docker volume without force, with a dry-run plan by default and mandatory confirmation to execute.

**Input.**

- `ref`: string; required: yes; default: none. Docker volume name.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` removes.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.steps` in the plan or `data.target`, `data.name` and `data.log` in the real run. Without `confirm: true`, returns `{ exitCode: 2, ok: false, error }`.

**Effects and permissions.** With `dry_run: true`, nothing changes. With `dry_run: false` and `confirm: true`, removes the unused volume and writes the run log in `~/.setupvibe/logs/`.

**Refusals and limits.** Never forces: a volume attached to a container is refused by the Engine with `exitCode: 5`. Without `confirm: true` when `dry_run: false`, refuses with `2`. Access off returns `7`; missing volume returns `6`.

**Examples.**

- **See the plan:** `docker_volume_remove { "ref": "pgdata" }` shows the plan without removing.
- **Remove after confirmation:** `docker_volume_remove { "ref": "pgdata", "dry_run": false, "confirm": true }` removes the unused volume.
- **Check volumes first:** call `docker_volumes {}` to confirm the exact name.
- **Test the confirmation guard:** `docker_volume_remove { "ref": "pgdata", "dry_run": false }` refuses with code 2.
- **Specify the edition:** `docker_volume_remove { "edition": "remote", "ref": "pgdata", "dry_run": true }` builds the plan on Remote.

### Tool `docker_network_remove`

**Purpose.** Removes a Docker network with no attached containers without force, with a dry-run plan by default and mandatory confirmation to execute.

**Input.**

- `ref`: string; required: yes; default: none. Docker network id or name.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` removes.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.steps` in the plan or `data.target`, `data.name` and `data.log` in the real run. Without `confirm: true`, returns `{ exitCode: 2, ok: false, error }`.

**Effects and permissions.** With `dry_run: true`, nothing changes. With `dry_run: false` and `confirm: true`, removes the free network and writes the run log in `~/.setupvibe/logs/`.

**Refusals and limits.** Never forces: a network with attached containers or a built-in Docker network is refused by the Engine with `exitCode: 5`. Without `confirm: true` when `dry_run: false`, refuses with `2`. Access off returns `7`; missing network returns `6`.

**Examples.**

- **See the plan:** `docker_network_remove { "ref": "app-net" }` shows the plan without removing.
- **Remove after confirmation:** `docker_network_remove { "ref": "app-net", "dry_run": false, "confirm": true }` removes the free network.
- **Check networks first:** call `docker_networks {}` to verify `containers` is zero.
- **Test the confirmation guard:** `docker_network_remove { "ref": "app-net", "dry_run": false }` refuses with code 2.
- **Specify the edition:** `docker_network_remove { "edition": "server", "ref": "app-net", "dry_run": true }` builds the plan on Server.

### Tool `docker_stacks`

**Purpose.** Lists Docker Swarm stacks (running and stopped stacks registered in `managed_stacks`), with service count, replicas, origin, source file path and last update.

**Input.**

No required parameters.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.stacks`: each item carries `name`, `services`, `runningReplicas`, `desiredReplicas`, `origin` (`adopted`, `setupvibe`, `portainer` or `none`), `status` (`running` or `stopped`), `updatedAt` and `source` (`path`, `sha256`, `origin`, `missing`, `adoptedAt`, `deployedAt`, `deployedSha256` and `drift`).

**Effects and permissions.** Read-only. Reads the Docker Engine API through the local socket and the `managed_stacks` table in `~/.setupvibe/service.db`.

**Refusals and limits.** Docker access off returns `exitCode: 7`; missing Docker returns `6`; machine outside a Swarm manager or Engine error returns `5`.

**Examples.**

- **List every stack:** `docker_stacks {}` returns running stacks and registered stopped stacks.
- **Check source file origin:** read `source.path` and `origin` (`adopted`, `setupvibe`, `portainer` or `none`) to see whether a source file is bound.
- **Detect drift or degraded replicas:** inspect `source.drift` and compare `runningReplicas` with `desiredReplicas` in each item of `data.stacks`.
- **List on Server:** `docker_stacks { "edition": "server" }` queries the Server edition.
- **List on Linux:** `docker_stacks { "edition": "linux" }` queries the Linux edition.

### Tool `docker_stack_show`

**Purpose.** Shows the detail of a Docker Swarm stack: services, networks, configs, secrets and registered source file metadata.

**Input.**

- `name`: string; required: yes; default: none. Swarm stack name (lowercase letters, digits, hyphens and underscores, up to 63 characters).
- `yaml`: boolean; required: no; default: `false`. When `true`, returns only the registered source YAML text in plain output.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.name`, `data.status`, `data.origin`, `data.source`, `data.services`, `data.networks`, `data.configs`, `data.secrets` and `data.file` (`{ origin, yaml, size, updatedAt, versions }` or `null`).

**Effects and permissions.** Read-only. Reads the Engine API through the local socket and the registered source file, when present.

**Refusals and limits.** Missing stack or `yaml: true` on a stack without a registered source file (or missing on disk) returns `exitCode: 6`. Invalid name returns `2`; access off returns `7`; machine outside a manager returns `5`.

**Examples.**

- **Show full detail:** `docker_stack_show { "name": "redis" }` returns services, networks, configs, secrets and source metadata.
- **Read only the source YAML:** `docker_stack_show { "name": "portainer", "yaml": true }` returns the source file content of the `portainer` stack.
- **Inspect services before scaling:** read `data.services` from `docker_stack_show { "name": "demo" }` for IDs, modes and replicas.
- **Query on Server:** `docker_stack_show { "edition": "server", "name": "redis" }` reads the detail on Server.
- **Query on Remote:** `docker_stack_show { "edition": "remote", "name": "redis", "yaml": false }` reads the structured detail on Remote.

### Tool `docker_stack_candidates`

**Purpose.** Scans the directories configured in `docker.stackSearchPaths` for `*.yml` and `*.yaml` files containing `services:` and returns up to 5 ranked candidates per Swarm stack.

**Input.**

- `name`: string; required: no; default: none. Optional stack name to filter.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.stacks` (each with `name`, `managed`, `sourcePath` and `candidates` carrying `path`, `score`, `common`, `missing`, `extraInFile` and `imageMatches`), `data.searchPaths` and `data.partial`.

**Effects and permissions.** Read-only. Queries the Engine API through the local socket and reads the directories in `docker.stackSearchPaths` up to depth 3.

**Refusals and limits.** Missing filtered stack or missing Docker returns `exitCode: 6`. Invalid name returns `2`; access off returns `7`; outside a manager returns `5`. Files over 512 KiB, `node_modules`, `.git` and hidden folders are skipped; the scan stops after 5 s (`partial: true`).

**Examples.**

- **Scan candidates for all stacks:** `docker_stack_candidates {}` lists the top source file candidates for each stack on the server.
- **Filter by one stack:** `docker_stack_candidates { "name": "redis" }` returns up to 5 closest candidates for `redis`.
- **Check matching services before adopting:** read `data.stacks[0].candidates[0].common` from `docker_stack_candidates { "name": "redis" }`.
- **Scan on Server:** `docker_stack_candidates { "edition": "server", "name": "redis" }` scans paths on Server.
- **Scan on Linux:** `docker_stack_candidates { "edition": "linux" }` lists candidates on Linux.

### Tool `docker_stack_adopt`

**Purpose.** Binds a Docker Swarm stack to its Compose source file in the `managed_stacks` table of `service.db`, with a dry-run plan by default and mandatory confirmation to write.

**Input.**

- `name`: string; required: yes; default: none. Swarm stack name (`^[a-z0-9][a-z0-9_-]{0,62}$`).
- `file`: string; required: yes; default: none. Path to the Compose source file on disk.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan with file-vs-Swarm comparison; `false` writes the binding to the database.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.name`, `data.path`, `data.sha256`, `data.comparison` (`common`, `onlyInFile`, `onlyInSwarm`, `imageMatches`), `data.steps` in the plan or `data.log` on execution. Without `confirm: true`, returns `{ exitCode: 2, ok: false, error }`.

**Effects and permissions.** With `dry_run: true`, nothing changes. With `dry_run: false` and `confirm: true`, writes the row in `managed_stacks` in `~/.setupvibe/service.db` with the resolved absolute path and `source_sha256`, and writes the run log in `~/.setupvibe/logs/`. Does not modify the source file or Swarm.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. Missing file returns `6`; unreadable file or access off returns `7`; file over 512 KiB, missing `services:`, no matching services with a running stack or file already bound to another stack returns `2`; outside a manager returns `5`.

**Examples.**

- **Preview plan and comparison:** `docker_stack_adopt { "name": "redis", "file": "~/stacks-internos/redis/redis.yaml" }` returns the plan with `dry_run: true`.
- **Adopt after confirmation:** `docker_stack_adopt { "name": "redis", "file": "~/stacks-internos/redis/redis.yaml", "dry_run": false, "confirm": true }` writes the binding to `service.db`.
- **Test the confirmation guard:** `docker_stack_adopt { "name": "redis", "file": "~/stacks-internos/redis/redis.yaml", "dry_run": false }` refuses with code 2.
- **Plan on Server:** `docker_stack_adopt { "edition": "server", "name": "redis", "file": "/srv/redis/redis.yaml", "dry_run": true }` builds the plan on Server.
- **Plan on Omarchy:** `docker_stack_adopt { "edition": "omarchy", "name": "redis", "file": "~/stacks-internos/redis/redis.yaml", "dry_run": true }` builds the plan on Omarchy.

### Tool `docker_stack_release`

**Purpose.** Removes a stack binding from the `managed_stacks` table of `service.db` without touching the source file or Swarm, with a dry-run plan by default and mandatory confirmation to execute.

**Input.**

- `name`: string; required: yes; default: none. Name of the currently managed stack.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` deletes the row from the database.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.name`, `data.released`, `data.sourcePath`, `data.steps` in the plan or `data.log` on execution. Without `confirm: true`, returns `{ exitCode: 2, ok: false, error }`.

**Effects and permissions.** With `dry_run: true`, nothing changes. With `dry_run: false` and `confirm: true`, deletes only the `managed_stacks` row and writes the run log in `~/.setupvibe/logs/`. The source file and Swarm services remain intact.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. Unmanaged stack returns `6`; access off returns `7`; Engine error returns `5`.

**Examples.**

- **Preview release plan:** `docker_stack_release { "name": "redis" }` shows the plan with `dry_run: true`.
- **Release after confirmation:** `docker_stack_release { "name": "redis", "dry_run": false, "confirm": true }` removes the binding without touching the file.
- **Test the confirmation guard:** `docker_stack_release { "name": "redis", "dry_run": false }` refuses with code 2.
- **Plan on Server:** `docker_stack_release { "edition": "server", "name": "redis", "dry_run": true }` builds the plan on Server.
- **Plan on Remote:** `docker_stack_release { "edition": "remote", "name": "redis", "dry_run": true }` builds the plan on Remote.

### Tool `docker_stack_graph`

**Purpose.** Returns the topology graph of a Docker Swarm stack (services, networks, volumes, secrets, configs and published ports), its edges and the file-vs-Swarm diff.

**Input.**

- `name`: string; required: yes; default: none. Swarm stack name.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.name`, `data.source`, `data.nodes` (services with replicas, state and image; resources with `external`; ports), `data.edges` (service-to-resource and service-to-port links) and `data.diff` (`ok`, `so-no-arquivo`, `so-no-swarm` or `diferente`).

**Effects and permissions.** Read-only. Reads the Engine API through the local socket and, when managed, the registered source file.

**Refusals and limits.** Stack missing in Swarm and `managed_stacks` or missing Docker returns `exitCode: 6`. Invalid name returns `2`; access off returns `7`; outside a manager returns `5`. For stacks without a source file, builds the graph from Swarm state alone.

**Examples.**

- **Read the redis stack graph:** `docker_stack_graph { "name": "redis" }` returns nodes, edges and diff.
- **Inspect file-vs-Swarm differences:** read `data.diff` from `docker_stack_graph { "name": "demo" }`.
- **Check external resources:** inspect `external: true` on network and volume nodes in `docker_stack_graph { "name": "redis" }`.
- **Query on Server:** `docker_stack_graph { "edition": "server", "name": "redis" }` returns the graph on Server.
- **Query on Linux:** `docker_stack_graph { "edition": "linux", "name": "redis" }` returns the graph on Linux.

### Tool `docker_stack_save`

**Purpose.** Validates a stack YAML with `docker stack config -c -` (in the source file's directory) and, with `dry_run: false`, writes directly to the managed stack's source file with a `base_sha256` lock, keeping up to 10 previous versions in `~/.setupvibe/stacks/<name>/versions/`. For a new stack, creates `~/.setupvibe/stacks/<name>/stack.yml` and registers it in `managed_stacks`.

**Input.**

- `name`: string; required: yes; default: none. Stack name (`^[a-z0-9][a-z0-9_-]{0,62}$`).
- `yaml`: string; required: yes; default: none. Compose YAML content, up to 512 KiB.
- `base_sha256`: string; required: no (required for managed stacks); default: none. Expected SHA-256 of the current source file; refuses to write if the file changed externally.
- `dry_run`: boolean; required: no; default: `true`. `true` validates the YAML without writing; `false` writes the source file and archives the previous version.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.saved`, `data.dryRun`, `data.path`, `data.origin`, `data.sha256`, `data.version` (when a previous version was archived) and `data.log`. On validation error or `base_sha256` conflict, returns an error without modifying the file.

**Effects and permissions.** With `dry_run: true`, only validates using a temporary `0600` file in a `0700` directory removed afterwards. With `dry_run: false`, archives the previous content to `~/.setupvibe/stacks/<name>/versions/<YYYYMMDD-HHMMSS>.yml` (`0600`, up to 10 versions), writes the source file in place via atomic swap, updates `managed_stacks` and writes the run log in `~/.setupvibe/logs/`. Requires Docker CLI 25 or later.

**Refusals and limits.** Invalid name, running stack without an adopted source file, missing or mismatched `base_sha256`, empty YAML, size over 512 KiB or YAML rejected by `docker stack config` returns `exitCode: 2` without altering the current file. Missing `docker` CLI or missing source file returns `6`; access off or unwritable file returns `7`; Engine error returns `5`.

**Examples.**

- **Validate without writing:** `docker_stack_save { "name": "demo", "yaml": "services:\n  web:\n    image: nginx:alpine\n" }` validates with `dry_run: true`.
- **Create and register a new stack:** `docker_stack_save { "name": "demo", "yaml": "services:\n  web:\n    image: nginx:alpine\n", "dry_run": false }` creates `~/.setupvibe/stacks/demo/stack.yml`.
- **Update a managed stack with SHA-256 lock:** `docker_stack_save { "name": "demo", "yaml": "services:\n  web:\n    image: nginx:1.27-alpine\n", "base_sha256": "<current-sha256>", "dry_run": false }` writes in place and archives the previous version.
- **Validate on Server:** `docker_stack_save { "edition": "server", "name": "demo", "yaml": "services:\n  web:\n    image: nginx:alpine\n", "dry_run": true }` validates on Server.
- **Validate on Linux:** `docker_stack_save { "edition": "linux", "name": "demo", "yaml": "services:\n  web:\n    image: nginx:alpine\n", "dry_run": true }` validates on Linux.

### Tool `docker_stack_deploy`

**Purpose.** Validates the registered source file in its own directory and deploys a Swarm stack, with a dry-run plan by default and mandatory confirmation to execute.

**Input.**

- `name`: string; required: yes; default: none. Name of the stack with a source file registered in `managed_stacks`.
- `prune`: boolean; required: no; default: `false`. When `true`, removes services no longer defined in the source file (`--prune`).
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan (create, update, remove and warnings); `false` runs the deploy.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.name`, `data.file`, `data.origin`, `data.prune`, `data.create`, `data.update`, `data.remove`, `data.warnings` and `data.steps` in the plan, or `data.log` and the CLI output in the real run. Without `confirm: true`, returns `{ exitCode: 2, ok: false, error }`.

**Effects and permissions.** With `dry_run: true`, nothing changes. With `dry_run: false` and `confirm: true`, validates with `docker stack config`, runs `docker stack deploy --detach=true --with-registry-auth -c <source-file> <name>` in the source file's directory, records `deployed_at` and `deployed_sha256` in `managed_stacks` and writes the run log in `~/.setupvibe/logs/`. Requires Docker CLI 25 or later.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. Stack without a registered source file, missing source file or missing `docker` CLI returns `6`. Access off returns `7`; outside a manager or CLI error returns `5`. For `portainer`, the plan includes the warning that it is managed by the `portainer` item.

**Examples.**

- **See the deploy plan:** `docker_stack_deploy { "name": "demo" }` shows services to create and update.
- **See the plan with prune:** `docker_stack_deploy { "name": "demo", "prune": true, "dry_run": true }` also lists services to remove.
- **Execute after confirmation:** `docker_stack_deploy { "name": "demo", "dry_run": false, "confirm": true }` applies the source file to Swarm.
- **Test the confirmation guard:** `docker_stack_deploy { "name": "demo", "dry_run": false }` refuses with code 2.
- **Plan on Server:** `docker_stack_deploy { "edition": "server", "name": "demo", "dry_run": true }` builds the plan on Server.

### Tool `docker_stack_remove`

**Purpose.** Removes a Swarm stack and optionally deletes the SetupVibe-managed directory and version history, with a dry-run plan by default and mandatory confirmation to execute. Never deletes the source file of an adopted stack.

**Input.**

- `name`: string; required: yes; default: none. Swarm stack name.
- `delete_file`: boolean; required: no; default: `false`. When `true`, deletes `~/.setupvibe/stacks/<name>/` and `versions/` (`--delete-file`); never deletes an adopted stack's source file.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan (services, networks, configs, secrets and warnings); `false` removes.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.name`, `data.deleteFile`, `data.origin`, `data.services`, `data.networks`, `data.configs`, `data.secrets`, `data.warnings` and `data.steps` in the plan, or `data.log` in the real run. Without `confirm: true`, returns `{ exitCode: 2, ok: false, error }`.

**Effects and permissions.** With `dry_run: true`, nothing changes. With `dry_run: false` and `confirm: true`, runs `docker stack rm <name>`, deletes `~/.setupvibe/stacks/<name>/` if `delete_file: true` (always preserving adopted source files) and writes the run log in `~/.setupvibe/logs/`. Requires Docker CLI 25 or later.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. Missing stack or missing `docker` CLI returns `6`. Access off returns `7`; outside a manager or CLI error returns `5`. For `portainer`, the plan includes the warning that it is managed by the `portainer` item.

**Examples.**

- **See the removal plan:** `docker_stack_remove { "name": "demo" }` shows services, networks, configs and secrets that would be removed.
- **Remove and keep the source file:** `docker_stack_remove { "name": "demo", "dry_run": false, "confirm": true }` removes from Swarm and preserves the source file.
- **Remove and delete SetupVibe directory:** `docker_stack_remove { "name": "demo", "delete_file": true, "dry_run": false, "confirm": true }` removes from Swarm and deletes `~/.setupvibe/stacks/demo/`.
- **Test the confirmation guard:** `docker_stack_remove { "name": "demo", "dry_run": false }` refuses with code 2.
- **Plan on Remote:** `docker_stack_remove { "edition": "remote", "name": "demo", "dry_run": true }` builds the plan on Remote.

### Tool `docker_swarm`

**Purpose.** Reads the Swarm of this machine: nodes, a node, the join steps for a new machine, a network, a volume, the secrets, a secret, the configs and a config. It runs the same read commands as the CLI, such as `docker nodes` and `docker secret show`.

**Input.**

- `resource`: string; required: yes; default: none. One of `nodes`, `node`, `join`, `network`, `volume`, `secrets`, `secret`, `configs` and `config`.
- `ref`: string; required: with `node`, `network`, `volume`, `secret` and `config`; default: none. Hostname, name or ID of the item.
- `role`: string; required: no; default: `worker`. Only with `join`: the role of the new machine, `worker` or `manager`.
- `content`: boolean; required: no; default: `false`. With `config`, `true` brings the content of the config; without it, the tool reads with `--no-content`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** The same envelope as the `--json` of the command read: `data.nodes` and `data.summary`, `data.node` with `data.quorum` and `data.tasks`, `data.steps` and `data.reveal_command` on `join`, or the item object. Outside a manager, the lists come with `data.available: false`, `data.swarm_state`, `data.reason` and `data.managers`.

**Effects and permissions.** Read-only. It writes nothing. It needs the Docker access on; over HTTP, the tool only shows with it on.

**Refusals and limits.** It never returns the join token: `join` brings the steps and the `--reveal` command, which only a person runs in a terminal. It never returns the value of a secret. `resource` outside the list or missing `ref` returns `2`. Missing item returns `6`. Access off returns `7`. Outside a manager, on an item read, or with the Engine down, it returns `5`.

**Examples.**

- **List the nodes:** `docker_swarm { "resource": "nodes" }` returns the nodes and the quorum.
- **See a node:** `docker_swarm { "resource": "node", "ref": "web-2" }` returns the node and its tasks.
- **Join steps:** `docker_swarm { "resource": "join", "role": "worker" }` returns address, ports and steps, without the token.
- **Who uses a secret:** `docker_swarm { "resource": "secret", "ref": "db_password" }` returns the services, without the value.
- **Read a config:** `docker_swarm { "resource": "config", "ref": "nginx_conf", "content": true }` brings the content, which has no encryption.

### Tool `docker_swarm_action`

**Purpose.** Changes the Swarm through the same CLI commands: brings a node back to `active`, adds and removes node labels, creates networks, volumes and configs. It plans by default and only runs with `confirm: true`.

**Input.**

- `resource`: string; required: yes; default: none. One of `node`, `network`, `volume`, `config`, `secret` and `swarm`.
- `action`: string; required: yes; default: none. One of `availability`, `label_add`, `label_remove`, `create`, `promote`, `demote`, `remove` and `rotate`.
- `ref`: string; required: with `node`; default: none. Hostname or ID of the node.
- `availability`: string; required: with `availability`; default: none. Only `active` is accepted.
- `key`: string; required: with `label_add` and `label_remove`; default: none. Key of the node label.
- `value`: string; required: with `label_add`; default: none. Label value, up to 256 characters.
- `name`: string; required: with `create`; default: none. Name of the network, the volume or the config.
- `driver`: string; required: no; default: `overlay` for a network and `local` for a volume. Driver of the created item.
- `attachable`: boolean; required: no; default: `false`. `overlay` network that takes standalone containers.
- `internal`: boolean; required: no; default: `false`. Network without a way out.
- `subnet`: string; required: no; default: none. CIDR subnet of the network.
- `labels`: object; required: no; default: none. `key: value` labels of the network, the volume or the config.
- `content`: string; required: with `config create`; default: none. Content of the config, from 1 byte to 500 KiB. It goes to a temporary file with 0600 permission, deleted after the command.
- `role`: string; required: no; default: none. With `swarm rotate`, the role of the token; the action is refused, because a person changes the token.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The person reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** The `--json` envelope of the command: in the plan, `data.dryRun: true`, `data.steps` and `data.warnings`; on the run, the result of the action and `data.log`. On a refusal, `{ exitCode: 2, ok: false, error }` with the reason.

**Effects and permissions.** With `dry_run: true`, nothing changes. With `dry_run: false` and `confirm: true`, it runs the CLI command, which writes the log in `~/.setupvibe/logs/`. It needs the Docker access on and a manager machine.

**Refusals and limits.** It refuses with `2`, without calling the command: draining or pausing a node (`drain` and `pause`), promoting, demoting and removing nodes, changing the join token (`swarm rotate`), creating and removing secrets and removing configs. Changing where the services run or who manages the Swarm is something an agent cannot undo safely: a person does it in the CLI, the TUI or the web. A new token cuts the pending joins. A secret is a value the agent must not hold. A service may need the config after it is gone. Without `confirm: true` with `dry_run: false`, it refuses with `2`. The other codes are those of the command: `5`, `6` and `7`.

**Examples.**

- **Bring a node back to work:** `docker_swarm_action { "resource": "node", "action": "availability", "ref": "web-2", "availability": "active" }` shows the plan.
- **Add a label:** `docker_swarm_action { "resource": "node", "action": "label_add", "ref": "web-2", "key": "zone", "value": "sp", "dry_run": false, "confirm": true }` saves the label.
- **Create a network:** `docker_swarm_action { "resource": "network", "action": "create", "name": "app", "attachable": true }` shows the plan of the `overlay` network.
- **Create a config:** `docker_swarm_action { "resource": "config", "action": "create", "name": "nginx_conf_v2", "content": "worker_processes 2;" }` shows the size and the warnings.
- **Expected refusal:** `docker_swarm_action { "resource": "node", "action": "availability", "ref": "web-2", "availability": "drain" }` refuses with `2` and says who does it.

### Tool `docker_log_history_sources`

**Purpose.** Lists the sources of the local Docker log history, or shows one source with days, lines and gaps. It runs `docker logs history sources` or `docker logs history show`.

**Input.**

- `kind`: string; required: with `ref`; default: none. `container` or `service`.
- `ref`: string; required: with `kind`; default: none. Name or ID of the container, or name of the service. With `kind` and `ref`, the tool shows the source.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Without `kind` and `ref`: `data.sources`, `data.total_bytes`, `data.max_mb`, `data.max_bytes` and `data.sensitive_data_warning`. With both: `data.source`, `data.days`, `data.gaps`, `data.max_mb` and `data.sensitive_data_warning`.

**Effects and permissions.** Read-only on `~/.setupvibe/service.db`. It needs the Docker access on.

**Refusals and limits.** Only `kind` or only `ref` returns `2`. Source without a history returns `6`. Access off returns `7`. The tool turns nothing on and deletes nothing.

**Examples.**

- **List the sources:** `docker_log_history_sources {}` returns sources, space used and cap.
- **See a source:** `docker_log_history_sources { "kind": "service", "ref": "app_web" }` returns days and gaps.
- **See a container:** `docker_log_history_sources { "kind": "container", "ref": "web-1" }` returns the saved days.
- **Check the cap:** `docker_log_history_sources {}` brings `max_mb`, the value of `service.docker_logs_max_mb`.
- **Pass the edition:** `docker_log_history_sources { "edition": "server" }` lists the sources on Server.

### Tool `docker_log_history_read`

**Purpose.** Reads the saved lines of a history source, with period, text and output filters, in pages. It runs `docker logs history read`. It is the MCP way to the saved logs: the export as a file stays in the CLI and the web.

**Input.**

- `kind`: string; required: yes; default: none. `container` or `service`.
- `ref`: string; required: yes; default: none. Name or ID of the container, or name of the service.
- `from`: string; required: no; default: start of the history. ISO 8601, Unix seconds or a duration back (`1h`).
- `to`: string; required: no; default: now. End of the period, in the same forms.
- `day`: string; required: no; default: none. One UTC day, `YYYY-MM-DD`.
- `query`: string; required: no; default: none. Text in the line or in the task name.
- `stream`: string; required: no; default: all. `stdout`, `stderr` or `tty`.
- `limit`: number; required: no; default: `200`. Lines per page, from 1 to 1000.
- `cursor`: string; required: no; default: none. `next_cursor` of the previous page.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** `data.entries` (`ts`, `stream`, `line` and, in services, `task`, `task_id` and `node`), `data.next_cursor`, `data.gaps`, `data.corrupt_lines` and `data.sensitive_data_warning`.

**Effects and permissions.** Read-only on `~/.setupvibe/service.db` and `~/.setupvibe/docker-logs/`. It needs the Docker access on.

**Refusals and limits.** `limit` over 1000 or an invalid filter returns `2`. Source without a history returns `6`. Access off returns `7`. The lines may hold sensitive data; the warning comes in every answer.

**Examples.**

- **Errors of one day:** `docker_log_history_read { "kind": "service", "ref": "app_web", "day": "2026-12-28", "stream": "stderr" }` reads one UTC day.
- **Search a text:** `docker_log_history_read { "kind": "service", "ref": "app_web", "query": "timeout", "limit": 50 }` brings 50 lines.
- **Last two hours:** `docker_log_history_read { "kind": "container", "ref": "web-1", "from": "2h" }` reads the recent period.
- **Next page:** `docker_log_history_read { "kind": "service", "ref": "app_web", "cursor": "eyJ0cyI6MX0" }` goes on where the page stopped.
- **Exact period:** `docker_log_history_read { "kind": "container", "ref": "web-1", "from": "2026-12-27T10:00:00Z", "to": "2026-12-27T12:00:00Z" }` reads two hours.

### Tool `docker_log_history_enable`

**Purpose.** Turns on the local history of a container or a service, or changes the retention of a source. It runs `docker logs history enable`, with a plan by default. Turning off and deleting stay outside the MCP: they stop or erase the history a person relies on to look into a failure, and the agent cannot bring it back. A person does it in the CLI, the TUI or the web.

**Input.**

- `kind`: string; required: yes; default: none. `container` or `service`.
- `ref`: string; required: yes; default: none. Name or ID of the container, or name of the service.
- `retention_days`: number; required: no; default: `7`. Days kept, from 1 to 90.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` saves.
- `confirm`: boolean; required: no; default: `false`. The person reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** In the plan, `data.dryRun: true`, `data.source_key`, `data.retention_days`, `data.max_mb`, `data.sensitive_data_warning` and `data.steps`. On the run, `data.source`, `data.max_mb`, `data.sensitive_data_warning` and `data.log`.

**Effects and permissions.** With `dry_run: false` and `confirm: true`, it saves the source in `~/.setupvibe/service.db` and the log in `~/.setupvibe/logs/`. Saving starts on the next collection of the service; older logs do not come in.

**Refusals and limits.** Without `confirm: true` with `dry_run: false`, or `retention_days` outside 1 to 90, it returns `2`. Target the Engine does not know returns `6`. Access off returns `7`. Inactive Swarm or Engine down returns `5`. There is no tool to turn off or to delete.

**Examples.**

- **Plan with 14 days:** `docker_log_history_enable { "kind": "service", "ref": "app_web", "retention_days": 14 }` shows the retention, the cap and the warning.
- **Turn on:** `docker_log_history_enable { "kind": "container", "ref": "web-1", "dry_run": false, "confirm": true }` turns it on with 7 days.
- **Change the retention:** `docker_log_history_enable { "kind": "service", "ref": "app_web", "retention_days": 30, "dry_run": false, "confirm": true }` saves 30 days.
- **Test the guard:** `docker_log_history_enable { "kind": "service", "ref": "app_web", "dry_run": false }` refuses with `2`.
- **Pass the edition:** `docker_log_history_enable { "edition": "server", "kind": "service", "ref": "app_web" }` builds the plan on Server.

### Tool `proxmox_connections`

**Purpose.** Lists the registered Proxmox servers. Use it before the other tools to learn the connection names.

**Input.**

No field of its own.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.connections`: `name`, `mode`, `url`, `tokenId`, `tlsVerify`, `createdAt`, `testedAt`, `version` and, without TLS verification, `warning`. The secret never shows.

**Effects and permissions.** Only reads the registry in `~/.setupvibe/service.db`. It does not call the servers.

**Refusals and limits.** An unreadable state database returns `3`. `version` and `testedAt` come from the last test.

**Examples.**

- **List the servers:** `proxmox_connections {}` returns the registered connections.
- **Find the names:** `proxmox_connections {}` brings in `name` the value the other tools take in `connection`.
- **Find connections without verified TLS:** `proxmox_connections {}` marks those connections with `warning`.
- **See when the last test was:** `proxmox_connections {}` shows the date in `testedAt`, or `null` without a test.
- **List on Server:** `proxmox_connections { "edition": "server" }` runs through the Server edition.

### Tool `proxmox_nodes`

**Purpose.** Shows the nodes of a Proxmox server with state and use.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.connection` and `data.nodes`: `name`, `status`, `cpu` from 0 to 1, `cores`, `memUsedBytes`, `memTotalBytes`, `diskUsedBytes`, `diskTotalBytes`, `uptimeSeconds` and `console`, with `url`, `command` and `online`.

**Effects and permissions.** Read-only. On an API connection, the token needs `VM.Audit`, `Datastore.Audit` and `Sys.Audit`. On a local connection, `pvesh` runs as root or through a passwordless `sudo` rule.

**Refusals and limits.** An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. An offline node comes without measurements.

**Examples.**

- **See the nodes:** `proxmox_nodes {}` uses the only registered connection.
- **Choose the server:** `proxmox_nodes { "connection": "casa" }` reads the nodes of `casa`.
- **Look for a node that is down:** `proxmox_nodes { "connection": "casa" }` shows `status: "offline"` on the node that went down.
- **Compare free memory:** `proxmox_nodes { "connection": "casa" }` brings used and total memory of each node.
- **Read through Remote:** `proxmox_nodes { "edition": "remote", "connection": "casa" }` runs through the Remote edition.

### Tool `proxmox_guests`

**Purpose.** Lists the VMs and LXC containers of a server, with filters by node, type and state.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `node`: string; required: no; default: none. Only this node.
- `type`: `vm` or `lxc`; required: no; default: none. Only VMs or only containers.
- `status`: `running`, `stopped`, `paused`, `suspended` or `unknown`; required: no; default: none. Only machines in this state.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.connection` and `data.guests`: `vmid`, `name`, `type`, `node`, `status`, use measurements, `tags`, `template` and `thisMachine`, `true` on the VM where SetupVibe runs, recognized by the MAC of its cards (never by the name).

**Effects and permissions.** Read-only. On an API connection, the token needs `VM.Audit`, `Datastore.Audit` and `Sys.Audit`. On a local connection, `pvesh` runs as root or through a passwordless `sudo` rule.

**Refusals and limits.** An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. A machine on an offline node comes as `unknown`. The disk of a VM brings only the size.

**Examples.**

- **List everything:** `proxmox_guests {}` returns the VMs and containers of the only connection.
- **See stopped containers:** `proxmox_guests { "type": "lxc", "status": "stopped" }` filters by type and state.
- **See one node:** `proxmox_guests { "connection": "casa", "node": "pve1" }` brings only the machines on `pve1`.
- **Find the number of a VM:** `proxmox_guests { "type": "vm" }` brings `vmid` and `name` of each VM.
- **List through Linux:** `proxmox_guests { "edition": "linux", "status": "running" }` brings the running machines.

### Tool `proxmox_guest`

**Purpose.** Shows one VM or container in full, with disks, networks and system.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `vmid`: integer; required: yes; default: none. Number of the VM or container, from 100 to 999999999.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.connection` and `data.guest`: the fields of `proxmox_guests` plus `os`, `onBoot`, `description`, `disks`, `networks`, `unusedDisks` (the volumes kept without use), `bootDisk`, `bootOrder` (the boot order: `null` on a container and an empty list when the default of Proxmox applies), `bootDevices` (the devices that can be in it), `cloudInit` (the fields of `proxmox_guest_cloudinit`, or `null` on a container) and `console` (the one of `proxmox_console`). Each network also carries `firewall` and `gateway`.

**Effects and permissions.** Read-only. On an API connection, the token needs `VM.Audit`, `Datastore.Audit` and `Sys.Audit`. On a local connection, `pvesh` runs as root or through a passwordless `sudo` rule.

**Refusals and limits.** An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. An unknown machine returns `6`; a machine on an offline node, `5`. An IP a VM got through DHCP does not show.

**Examples.**

- **See a VM:** `proxmox_guest { "vmid": 100 }` returns state, disks and networks of VM 100.
- **See a container:** `proxmox_guest { "vmid": 200 }` also brings the system and the mount points.
- **Choose the server:** `proxmox_guest { "connection": "casa", "vmid": 100 }` reads the machine in `casa`.
- **Check the state before acting:** `proxmox_guest { "connection": "casa", "vmid": 100 }` shows in `status` whether the VM is running.
- **Read through Omarchy:** `proxmox_guest { "edition": "omarchy", "vmid": 100 }` runs through the Omarchy edition.

### Tool `proxmox_storage`

**Purpose.** Shows the storage of each node with type, content, use and state.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `node`: string; required: no; default: none. Only this node.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.connection` and `data.storage`: `name`, `node`, `type`, `content`, `usedBytes`, `totalBytes`, `active` and `shared`.

**Effects and permissions.** Read-only. On an API connection, the token needs `VM.Audit`, `Datastore.Audit` and `Sys.Audit`. On a local connection, `pvesh` runs as root or through a passwordless `sudo` rule.

**Refusals and limits.** An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. A shared storage shows once per node. For the definitions, use `proxmox_storage_config`.

**Examples.**

- **See the storage:** `proxmox_storage {}` brings every node of the only connection.
- **See one node:** `proxmox_storage { "node": "pve1" }` filters by `pve1`.
- **Choose the server:** `proxmox_storage { "connection": "casa" }` reads the storage of `casa`.
- **Look for low space:** `proxmox_storage { "connection": "casa" }` brings `usedBytes` and `totalBytes` to work out the use.
- **Read through Server:** `proxmox_storage { "edition": "server", "connection": "casa" }` runs through the Server edition.

### Tool `proxmox_connection_add`

**Purpose.** Registers a Proxmox server. The agent never gets or asks for the secret: the user leaves it in an environment variable of the SetupVibe process or stores it first with `{{bin}} credentials set proxmox.<name>`.

**Input.**

- `name`: string; required: yes; default: none. Name of the connection: lower-case letters, digits and hyphens, up to 32.
- `mode`: `api` or `local`; required: yes; default: none. `api` uses address and token; `local` uses `pvesh` on this machine.
- `url`: string; required: no; default: none. Address `https://host[:port]`; only with `api`.
- `token_id`: string; required: no; default: none. Identifier `user@realm!id`, without the secret; only with `api`.
- `token_env`: string; required: no; default: none. Name of the environment variable that holds the secret; not needed with the credential `proxmox.<name>` already in the vault.
- `insecure`: boolean; required: no; default: `false`. Does not verify the TLS certificate.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.dryRun`, `data.connection` and `data.steps` in the plan, or `data.connection` and `data.log` in the real run.

**Effects and permissions.** With `dry_run: true`, nothing changes. In the real run, writes the connection to `~/.setupvibe/service.db`, the encrypted secret to the vault and the log in `~/.setupvibe/logs/`. The server is not reached.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. A repeated name, an invalid address or a missing secret returns `2`. `local` on a machine without `pvesh` returns `6`.

**Examples.**

- **See the plan:** `proxmox_connection_add { "name": "casa", "mode": "api", "url": "https://pve.example.com:8006", "token_id": "root@pam!setupvibe", "token_env": "PVE_TOKEN" }` shows the steps without writing.
- **Register with the variable:** `proxmox_connection_add { "name": "casa", "mode": "api", "url": "https://pve.example.com:8006", "token_id": "root@pam!setupvibe", "token_env": "PVE_TOKEN", "dry_run": false, "confirm": true }` writes the connection.
- **Use the secret in the vault:** `proxmox_connection_add { "name": "casa", "mode": "api", "url": "https://pve.example.com:8006", "token_id": "root@pam!setupvibe", "dry_run": false, "confirm": true }` reads the credential `proxmox.casa`.
- **Use the node itself:** `proxmox_connection_add { "name": "pve1", "mode": "local" }` shows the plan of the connection through `pvesh`.
- **Test the confirmation guard:** `proxmox_connection_add { "name": "pve1", "mode": "local", "dry_run": false }` refuses with code 2.

### Tool `proxmox_connection_edit`

**Purpose.** Changes the token of a connection over the API or checks its TLS certificate again, testing the new data before saving. Changing the address or turning the check off takes the stored token elsewhere: the agent asks the person to do it in the panel or the CLI (`{{bin}} proxmox connection edit <name> --url ...` or `--insecure`).

**Input.**

- `name`: string; required: yes; default: none. Name of the connection, as in `proxmox_connections`. It does not change.
- `token_id`: string; required: no; default: none. New identifier `user@realm!id`, without the secret.
- `token_env`: string; required: no; default: none. Name of the environment variable of the SetupVibe process with the new secret; never the secret.
- `verify`: `true`; required: no; default: none. Checks the TLS certificate again. Turning the check off is not available here.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs.
- `confirm`: boolean; required: no; default: `false`. The person reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the edition of the connection applies. Any other field, such as `url` or `insecure`, is refused by its name.

**Output.** Envelope with `data.dryRun`, `data.changes`, `data.before`, `data.after` and `data.steps` in the plan, or `data.connection`, `data.changed`, `data.tested`, `data.changes` and `data.log` in the run. The secret shows only as `kept` or `replaced`.

**Effects and permissions.** With `dry_run: true`, nothing changes. In the run, it tests the new data and saves the connection and the new secret in one transaction, with the log in `~/.setupvibe/logs/`. A failed test writes nothing. The Proxmox server does not change.

**Refusals and limits.** Without `confirm: true` with `dry_run: false`, it refuses with `exitCode: 2`. A local connection or an invalid identifier returns `2`; an unknown connection, `6`; a failed test, `5`, with `details.saved: false`. The tool does not save without a test: for that, the person uses the panel or the CLI with `--no-test`.

**Examples.**

- **See the plan of a new token:** `proxmox_connection_edit { "name": "casa", "token_id": "root@pam!setupvibe2", "token_env": "PVE_TOKEN" }` shows what changes without writing.
- **Save the new token:** `proxmox_connection_edit { "name": "casa", "token_id": "root@pam!setupvibe2", "token_env": "PVE_TOKEN", "dry_run": false, "confirm": true }` tests and saves.
- **Only the new secret:** `proxmox_connection_edit { "name": "casa", "token_env": "PVE_TOKEN", "dry_run": false, "confirm": true }` replaces the stored secret.
- **Check the certificate again:** `proxmox_connection_edit { "name": "casa", "verify": true }` shows the plan after the certificate is renewed.
- **Test the confirmation guard:** `proxmox_connection_edit { "name": "casa", "verify": true, "dry_run": false }` refuses with code 2.

### Tool `proxmox_connection_test`

**Purpose.** Checks the address, certificate and token of a connection.

**Input.**

- `name`: string; required: yes; default: none. Connection name, as in `proxmox_connections`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.connection`, `data.version`, `data.release`, `data.nodes`, `data.testedAt`, `data.state` (`connected`, `no-permission` or `unreachable`) and `data.access`, read from the permissions of the token itself: `tokenId`, `user`, `privsep`, `canSeeGuests`, `canSeeNodes`, `canSeeStorage`, `canCreate`, `canPower`, `missing` and `userMissing`. Without permission, the text carries the `pveum acl modify` command with the token ID and the role (`PVEAuditor` to view, `PVEAdmin` to manage). The token value never shows.

**Effects and permissions.** Writes the version and the date to the local registry. The server does not change, so the tool has no `dry_run` or `confirm`.

**Refusals and limits.** An unknown connection returns `6`. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. The test does not check `VM.PowerMgmt`.

**Examples.**

- **Test a connection:** `proxmox_connection_test { "name": "casa" }` returns version and number of nodes.
- **Test right after registering:** `proxmox_connection_test { "name": "casa" }` confirms that the token works.
- **Test the local node:** `proxmox_connection_test { "name": "pve1" }` uses `pvesh` on the machine.
- **Diagnose a failure:** `proxmox_connection_test { "name": "casa" }` brings the cause of the refusal in `error.message`.
- **Test through Remote:** `proxmox_connection_test { "edition": "remote", "name": "casa" }` runs through the Remote edition.

### Tool `proxmox_connection_remove`

**Purpose.** Removes a connection and its token secret. Proxmox and the machines stay as they are.

**Input.**

- `name`: string; required: yes; default: none. Connection name, as in `proxmox_connections`.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.dryRun`, `data.name` and `data.steps` in the plan, or `data.name`, `data.removed` and `data.log` in the real run.

**Effects and permissions.** With `dry_run: true`, nothing changes. In the real run, deletes the connection and the credential `proxmox.<name>` and writes the log in `~/.setupvibe/logs/`.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. An unknown connection returns `6`; a vault that does not open, `4`. The token stays valid in Proxmox until it is deleted there.

**Examples.**

- **See the plan:** `proxmox_connection_remove { "name": "casa" }` lists what would be deleted.
- **Remove:** `proxmox_connection_remove { "name": "casa", "dry_run": false, "confirm": true }` deletes the connection and the secret.
- **Remove the local node:** `proxmox_connection_remove { "name": "pve1", "dry_run": false, "confirm": true }` deletes only the registration, because there is no secret.
- **Test the confirmation guard:** `proxmox_connection_remove { "name": "casa", "dry_run": false }` refuses with code 2.
- **Plan through Server:** `proxmox_connection_remove { "edition": "server", "name": "casa" }` builds the plan through Server.

### Tool `proxmox_guest_action`

**Purpose.** Changes the power state of a VM or container and follows the Proxmox task. Prefer `shutdown`: `stop` cuts the power at once.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `vmid`: integer; required: yes; default: none. Number of the VM or container, from 100 to 999999999.
- `action`: `start`, `shutdown`, `stop`, `reboot`, `suspend` or `resume`; required: yes; default: none. Power action; `suspend` and `resume` only for VMs.
- `timeout`: integer; required: no; default: none. Seconds to wait for the task, from 1 to 99999; without it, 120 apply.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.
- `confirm_name`: string; required: no; default: none. Only for `stop`: the `vmid` again, typed by the user.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.dryRun`, `data.plan` and `data.steps` in the plan, or `data.plan`, `data.changed`, `data.upid`, `data.exitStatus`, `data.status` and `data.log` in the real run.

**Effects and permissions.** With `dry_run: true`, it only reads the current state. In the real run, sends the action to Proxmox and writes the log in `~/.setupvibe/logs/`. The token needs `VM.PowerMgmt`, plus `VM.Audit` and `Sys.Audit`.

**Refusals and limits.** The VM where SetupVibe runs is always refused in `shutdown`, `stop`, `reboot` and `suspend`, with `exitCode: 2` and `details.reason` set to `this-machine`: the MCP has no way to confirm this machine; do it from the web, the CLI or the TUI, typing its name. Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. `stop` also refuses without `confirm_name` equal to the `vmid`. An action that does not fit the state, a container in `suspend` or `resume` and a template return `2`. A failed task or a timeout returns `5`, with the UPID. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See the plan:** `proxmox_guest_action { "vmid": 100, "action": "shutdown" }` shows node, state and request.
- **Start a VM:** `proxmox_guest_action { "connection": "casa", "vmid": 100, "action": "start", "dry_run": false, "confirm": true }` starts it and returns the UPID.
- **Reboot a container with more time:** `proxmox_guest_action { "vmid": 200, "action": "reboot", "timeout": 300, "dry_run": false, "confirm": true }` waits up to five minutes.
- **Cut the power:** `proxmox_guest_action { "vmid": 100, "action": "stop", "dry_run": false, "confirm": true, "confirm_name": "100" }` stops the VM at once, with the number repeated by the user.
- **Test the confirmation guard:** `proxmox_guest_action { "vmid": 100, "action": "shutdown", "dry_run": false }` refuses with code 2.

### Tool `proxmox_snapshots`

**Purpose.** Lists the snapshots of a VM or container, newest first.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `vmid`: integer; required: yes; default: none. Number of the VM or container, from 100 to 999999999.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.connection`, `data.vmid` and `data.snapshots`, each with `name`, `description`, `createdAt`, `parent` and `vmstate`.

**Effects and permissions.** Read-only. On an API connection, the token needs `VM.Audit` and `Sys.Audit`. On a local connection, `pvesh` runs as root or through a passwordless `sudo` rule.

**Refusals and limits.** An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. An unknown machine returns `6`; a machine on an offline node, `5`. The present state is not in the list.

**Examples.**

- **See the snapshots of a VM:** `proxmox_snapshots { "vmid": 100 }` returns the list of VM 100.
- **See those of a container:** `proxmox_snapshots { "vmid": 200 }` returns the list of container 200.
- **Choose the server:** `proxmox_snapshots { "connection": "casa", "vmid": 100 }` reads the machine in `casa`.
- **Check the name before going back:** `proxmox_snapshots { "connection": "casa", "vmid": 100 }` brings in `name` the text the user repeats in `confirm_name`.
- **Read through Omarchy:** `proxmox_snapshots { "edition": "omarchy", "vmid": 100 }` runs through the Omarchy edition.

### Tool `proxmox_snapshot_action`

**Purpose.** Creates a snapshot of a VM or container, takes the machine back to it or deletes it. `rollback` discards everything that changed after the snapshot.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `vmid`: integer; required: yes; default: none. Number of the VM or container, from 100 to 999999999.
- `action`: `create`, `rollback` or `remove`; required: yes; default: none. Create, go back to the snapshot or delete it.
- `name`: string; required: yes; default: none. Name of the snapshot: starts with a letter and uses letters, numbers, hyphens and underscores, 2 to 40.
- `description`: string; required: no; default: none. Only for `create`: text kept with the snapshot.
- `vmstate`: boolean; required: no; default: none. Only for `create`: also keeps the memory of a running VM.
- `timeout`: integer; required: no; default: none. Seconds to wait for the task, from 1 to 99999; without it, 120 apply.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.
- `confirm_name`: string; required: no; default: none. Only for `rollback` and `remove`: the snapshot name again, typed by the user.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.dryRun`, `data.plan` and `data.steps` in the plan, or `data.plan`, `data.changed`, `data.upid`, `data.exitStatus` and `data.log` in the real run. `create` also brings `data.snapshot`, and `rollback` brings `data.status`.

**Effects and permissions.** With `dry_run: true`, it only reads the current state. In the real run, sends the request to Proxmox and writes the log in `~/.setupvibe/logs/`. The token needs `VM.Snapshot`; for `rollback`, `VM.Snapshot.Rollback` is enough. It also needs `VM.Audit` and `Sys.Audit`.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. `rollback` and `remove` also refuse without `confirm_name` equal to the snapshot name. An invalid or repeated name, `description` or `vmstate` outside `create` and the memory of a container or of a stopped VM return `2`. An unknown snapshot returns `6`, with the existing names. A failed task or a timeout returns `5`, with the UPID. Storage without snapshot support also returns `5`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See the plan:** `proxmox_snapshot_action { "vmid": 100, "action": "create", "name": "antes-upgrade" }` shows node, state and request.
- **Create a snapshot:** `proxmox_snapshot_action { "vmid": 100, "action": "create", "name": "antes-upgrade", "description": "PHP 8.5", "dry_run": false, "confirm": true }` creates it and returns the snapshot read back.
- **Keep the memory:** `proxmox_snapshot_action { "connection": "casa", "vmid": 100, "action": "create", "name": "com-memoria", "vmstate": true, "dry_run": false, "confirm": true }` also keeps the memory of the running VM.
- **Go back to the snapshot:** `proxmox_snapshot_action { "vmid": 100, "action": "rollback", "name": "antes-upgrade", "dry_run": false, "confirm": true, "confirm_name": "antes-upgrade" }` takes the VM back, with the name repeated by the user.
- **Test the confirmation guard:** `proxmox_snapshot_action { "vmid": 100, "action": "remove", "name": "antes-upgrade", "dry_run": false, "confirm": true }` refuses with code 2, because `confirm_name` is missing.

### Tool `proxmox_guest_clone`

**Purpose.** Copies a VM, container or template to a new machine and follows the Proxmox task.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `vmid`: integer; required: yes; default: none. Number of the source machine, from 100 to 999999999.
- `name`: string; required: yes; default: none. Name of the new machine: letters, numbers, hyphens and dots.
- `newid`: integer; required: no; default: none. Number of the new machine; without it, the next free ID applies.
- `mode`: `full` or `linked`; required: no; default: none. `full` copies the disks; `linked` uses the disks of a template. Without it, `linked` applies to a template and `full` to the rest.
- `target`: string; required: no; default: none. Node of the new machine; without it, the node of the source applies.
- `storage`: string; required: no; default: none. Storage of the copied disks; only with `full`.
- `timeout`: integer; required: no; default: none. Seconds to wait for the task, from 1 to 99999; without it, 600 apply.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.dryRun`, `data.plan` and `data.steps` in the plan, or `data.plan`, `data.changed`, `data.upid`, `data.exitStatus`, `data.guest` and `data.log` in the real run. `data.guest` describes the new machine.

**Effects and permissions.** With `dry_run: true`, it only reads the current state and does not reserve the ID it shows. In the real run, sends the request to Proxmox and writes the log in `~/.setupvibe/logs/`. The token needs `VM.Clone`, `VM.Allocate` and `Datastore.AllocateSpace`, plus `VM.Audit` and `Sys.Audit`. From Proxmox VE 8 on, it also needs `SDN.Use` on the network of the machine.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. An invalid name, an ID in use, `linked` outside a template and `storage` with `linked` return `2`. An unknown source or node returns `6`; an offline node, `5`. A failed task or a timeout returns `5`, with the UPID. After a timeout, the clone goes on in Proxmox. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See the plan:** `proxmox_guest_clone { "vmid": 100, "name": "web-02" }` shows the next free ID, the node and the clone type.
- **Make a full clone:** `proxmox_guest_clone { "vmid": 100, "name": "web-02", "newid": 120, "dry_run": false, "confirm": true }` creates VM 120 and returns it in `data.guest`.
- **Clone a template:** `proxmox_guest_clone { "vmid": 9000, "name": "web-03", "mode": "linked", "dry_run": false, "confirm": true }` creates a VM linked to the disks of the template.
- **Choose node and storage:** `proxmox_guest_clone { "connection": "casa", "vmid": 100, "name": "web-04", "mode": "full", "target": "pve2", "storage": "local-lvm", "timeout": 3600, "dry_run": false, "confirm": true }` copies to `pve2` and waits up to one hour.
- **Test the confirmation guard:** `proxmox_guest_clone { "vmid": 100, "name": "web-02", "dry_run": false }` refuses with code 2.

### Tool `proxmox_guest_remove`

**Purpose.** Deletes a stopped VM or container, with its disks and snapshots. It cannot be undone.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `vmid`: integer; required: yes; default: none. Number of the VM or container, from 100 to 999999999.
- `purge`: boolean; required: no; default: `false`. Also cleans the backup jobs, the replication and the loose disks of the machine.
- `timeout`: integer; required: no; default: none. Seconds to wait for the task, from 1 to 99999; without it, 120 apply.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.
- `confirm_name`: string; required: no; default: none. The `vmid` again, typed by the user; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.dryRun`, `data.plan` and `data.steps` in the plan, with the disks in `data.plan.disks`, or `data.plan`, `data.changed`, `data.removed`, `data.upid`, `data.exitStatus` and `data.log` in the real run.

**Effects and permissions.** With `dry_run: true`, it only reads the current state. In the real run, sends the request to Proxmox and writes the log in `~/.setupvibe/logs/`. The token needs `VM.Allocate`, plus `VM.Audit` and `Sys.Audit`.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. It also refuses without `confirm_name` equal to the `vmid`. A running, paused or suspended machine returns `2`: shut it down first with `proxmox_guest_action`. An unknown machine returns `6`. A failed task or a timeout returns `5`, with the UPID. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See the plan:** `proxmox_guest_remove { "vmid": 100 }` lists the disks that will be deleted.
- **Delete a VM:** `proxmox_guest_remove { "vmid": 100, "dry_run": false, "confirm": true, "confirm_name": "100" }` deletes the VM, with the number repeated by the user.
- **Clean the references:** `proxmox_guest_remove { "vmid": 100, "purge": true, "dry_run": false, "confirm": true, "confirm_name": "100" }` also takes the VM out of backup jobs and replication.
- **Choose the server:** `proxmox_guest_remove { "connection": "casa", "vmid": 200, "dry_run": false, "confirm": true, "confirm_name": "200" }` deletes container 200 in `casa`.
- **Test the confirmation guard:** `proxmox_guest_remove { "vmid": 100, "dry_run": false, "confirm": true }` refuses with code 2, because `confirm_name` is missing.

### Tool `proxmox_backups`

**Purpose.** Lists the backups of VMs and containers, newest first, including the ones of deleted machines. The `volid` of each one is the value the other tools take in `volume`.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `vmid`: integer; required: no; default: none. Only the backups of this machine, from 100 to 999999999.
- `storage`: string; required: no; default: none. Reads only this storage.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.connection` and `data.backups`: `volid`, `storage`, `node`, `vmid`, `type` (`qemu` or `lxc`), `createdAt` in UTC, `size` in bytes, `format`, `notes` and `protected`.

**Effects and permissions.** Read-only. The token needs `VM.Backup` and `Datastore.AllocateSpace`, plus `Datastore.Audit` and `Sys.Audit`. Without the first two, Proxmox leaves the backups out of the list and returns no error.

**Refusals and limits.** A storage that does not take backups returns `2`; an unknown one, `6`; an inactive one, `5`. Without `storage`, inactive storages and offline nodes stay out of the list. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See all backups:** `proxmox_backups {}` returns the backups of the only connection.
- **See the ones of a VM:** `proxmox_backups { "vmid": 100 }` returns the backups of VM 100.
- **See one storage:** `proxmox_backups { "connection": "casa", "storage": "local" }` reads only `local`.
- **Find the volume to restore:** `proxmox_backups { "connection": "casa", "vmid": 200 }` carries in `volid` the text `proxmox_backup_restore` takes in `volume`.
- **Read through the Server edition:** `proxmox_backups { "edition": "server", "vmid": 100 }` runs through the Server edition.

### Tool `proxmox_backup_action`

**Purpose.** Backs up a VM or container, or deletes a backup. Older backups are kept when a new one is made. A deleted backup cannot be recovered.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `action`: `create` or `remove`; required: yes; default: none. Make a backup or delete one.
- `vmid`: integer; required: no; default: none. Only for `create`, which needs it: number of the machine, from 100 to 999999999.
- `volume`: string; required: no; default: none. Only for `remove`, which needs it: volume of the backup, as in `proxmox_backups`.
- `storage`: string; required: no; default: none. Only for `create`: storage of the backup; not needed when the node has only one for backups.
- `mode`: `snapshot`, `suspend` or `stop`; required: no; default: none. Only for `create`: copy without stopping, freeze for a while or shut down during the copy; without it, `snapshot` applies.
- `compress`: `zstd`, `gzip`, `lzo` or `none`; required: no; default: none. Only for `create`: compression; without it, `zstd` applies. A Proxmox Backup Server does not use it.
- `notes`: string; required: no; default: none. Only for `create`: text kept with the backup.
- `protected`: boolean; required: no; default: none. Only for `create`: protects the backup against removal.
- `timeout`: integer; required: no; default: none. Seconds to wait for the task, from 1 to 99999; without it, 1800 apply to `create` and 120 to `remove`.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.
- `confirm_name`: string; required: no; default: none. Only for `remove`: the volume again, typed by the user.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.dryRun`, `data.plan` and `data.steps` in the plan, or `data.plan`, `data.changed`, `data.upid`, `data.exitStatus` and `data.log` in the real run. `create` also carries `data.backup`, with the backup read back, and `remove` carries `data.removed`.

**Effects and permissions.** With `dry_run: true`, it only reads the current state. In the real run, sends the request to Proxmox and writes the log in `~/.setupvibe/logs/`. With `mode: "stop"`, the machine is offline during the copy. The token needs `VM.Backup` and `Datastore.AllocateSpace`, plus `VM.Audit`, `Datastore.Audit` and `Sys.Audit`.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. `remove` also refuses without `confirm_name` equal to the volume. A field of the other action, a protected backup, a volume repeated on more than one node, a storage that does not take backups and more than one possible without `storage` return `2`. An unknown machine, backup or storage returns `6`; an offline node or inactive storage, `5`. A failed task or a timeout returns `5`, with the UPID. After a timeout, the backup goes on in Proxmox. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See the plan:** `proxmox_backup_action { "action": "create", "vmid": 100 }` shows the storage, the mode and the compression.
- **Make the backup:** `proxmox_backup_action { "action": "create", "vmid": 100, "storage": "local", "notes": "antes do upgrade", "dry_run": false, "confirm": true }` copies the VM without stopping it and returns the backup.
- **Protect the copy of a container:** `proxmox_backup_action { "connection": "casa", "action": "create", "vmid": 200, "mode": "stop", "compress": "gzip", "protected": true, "timeout": 7200, "dry_run": false, "confirm": true }` shuts the container down during the copy and waits up to two hours.
- **Delete a backup:** `proxmox_backup_action { "action": "remove", "volume": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst", "dry_run": false, "confirm": true, "confirm_name": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst" }` deletes the backup, with the volume repeated by the user.
- **Test the confirmation guard:** `proxmox_backup_action { "action": "remove", "volume": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst", "dry_run": false, "confirm": true }` refuses with code 2, because `confirm_name` is missing.

### Tool `proxmox_backup_restore`

**Purpose.** Restores a backup. Without `force`, it creates a machine with new MAC addresses, and the original does not change. With `force`, it replaces a stopped machine, which loses its present disks.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `volume`: string; required: yes; default: none. Volume of the backup, as in `proxmox_backups`.
- `vmid`: integer; required: no; default: none. Number of the restored machine, from 100 to 999999999; without it, the next free ID applies. Required with `force`.
- `storage`: string; required: no; default: none. Storage of the disks; without it, the one in the backup applies to a VM and the one Proxmox chooses to a container, which may not take the disks.
- `force`: boolean; required: no; default: `false`. Replaces the stopped machine that has the `vmid`. Its present disks are deleted.
- `timeout`: integer; required: no; default: none. Seconds to wait for the task, from 1 to 99999; without it, 1800 apply.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.
- `confirm_name`: string; required: no; default: none. Only with `force`: the `vmid` again, typed by the user.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.dryRun`, `data.plan` and `data.steps` in the plan, or `data.plan`, `data.changed`, `data.upid`, `data.exitStatus`, `data.guest` and `data.log` in the real run. `data.guest` describes the restored machine, and `data.plan.replaces` carries the one to be replaced.

**Effects and permissions.** With `dry_run: true`, it only reads the current state and does not reserve the ID it shows. In the real run, sends the request to Proxmox and writes the log in `~/.setupvibe/logs/`. The backup stays. The token needs `VM.Allocate`, `VM.Backup` and `Datastore.AllocateSpace`, plus `VM.Audit`, `Datastore.Audit` and `Sys.Audit`. From Proxmox VE 8 on, it also needs `SDN.Use` on the network of the machine.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. With `force`, it also refuses without `vmid` and without `confirm_name` equal to it; `confirm_name` without `force` is refused. An ID in use without `force`, a machine that is not stopped, a backup of another type, a volume repeated on more than one node and a storage that does not take the disks return `2`. An unknown backup or storage returns `6`; an offline node or inactive storage, `5`. A failed task or a timeout returns `5`, with the UPID. After a timeout, the restore goes on in Proxmox: do not repeat the request. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See the plan:** `proxmox_backup_restore { "volume": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst" }` shows the next free ID, the node and the storage.
- **Restore to a new VM:** `proxmox_backup_restore { "volume": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst", "storage": "local-lvm", "dry_run": false, "confirm": true }` creates the VM and returns it in `data.guest`.
- **Restore a container with a chosen ID:** `proxmox_backup_restore { "connection": "casa", "volume": "local:backup/vzdump-lxc-200-2026_12_19-03_00_00.tar.zst", "vmid": 210, "storage": "local-lvm", "timeout": 3600, "dry_run": false, "confirm": true }` creates container 210 and waits up to one hour.
- **Replace a stopped VM:** `proxmox_backup_restore { "volume": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst", "vmid": 100, "force": true, "dry_run": false, "confirm": true, "confirm_name": "100" }` takes VM 100 back to what was in the backup, with the number repeated by the user.
- **Test the confirmation guard:** `proxmox_backup_restore { "volume": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst", "vmid": 100, "force": true, "dry_run": false, "confirm": true }` refuses with code 2, because `confirm_name` is missing.

### Tool `proxmox_backup_jobs`

**Purpose.** Lists the backup jobs of the cluster. With `id`, returns one job and the machines it covers today.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `id`: string; required: no; default: none. ID of one job, such as `backup-1a2b3c4d-5e6f`; without it, all of them come.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.connection` and `data.jobs`. Each job has `id`, `schedule`, `enabled`, `storage`, `selection`, `node`, `mode`, `compress`, `retention`, `notesTemplate`, `comment` and `nextRun` in UTC. With `id`, `data.job` carries these fields and `guests`, with `vmid`, `name`, `type` and `node`. `retention` is `null` when the one of the storage applies.

**Effects and permissions.** Only reads the server. The token needs `Sys.Audit` on `/`. With `id`, it also needs `VM.Audit` and, for a job by pool, `Pool.Audit`.

**Refusals and limits.** An ID in an impossible form returns `2`, and an unknown job, `6`. A job that is off comes with `enabled: false` and `nextRun: null`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **List the jobs:** `proxmox_backup_jobs {}` returns all of them, with the next run.
- **Choose the server:** `proxmox_backup_jobs { "connection": "casa" }` reads the connection `casa`.
- **See one job:** `proxmox_backup_jobs { "id": "backup-1a2b3c4d-5e6f" }` returns the fields and the covered machines.
- **See the machines on a chosen connection:** `proxmox_backup_jobs { "connection": "casa", "id": "backup-1a2b3c4d-5e6f" }` joins the two filters.
- **Check a wrong ID:** `proxmox_backup_jobs { "id": "backup-00000000-0000" }` returns code 6, because the job does not exist.

### Tool `proxmox_backup_uncovered`

**Purpose.** Lists the VMs and containers that are in no backup job.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.connection` and `data.guests`, each with `vmid`, `name` and `type` (`vm` or `lxc`). The list comes empty when every machine is in a job.

**Effects and permissions.** Only reads the server. The token needs `Sys.Audit` on `/` and `VM.Audit` on the machines. Without `VM.Audit` on a machine, Proxmox leaves it out of the list and returns no error.

**Refusals and limits.** Proxmox also counts the jobs that are off: a machine that is only in one of them does not show here. Check `enabled` in `proxmox_backup_jobs`. Backups made by hand do not count. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **Find the forgotten machines:** `proxmox_backup_uncovered {}` returns the ones outside every job.
- **Choose the server:** `proxmox_backup_uncovered { "connection": "casa" }` reads the connection `casa`.
- **Ask through the Linux edition:** `proxmox_backup_uncovered { "edition": "linux" }` uses the given edition instead of the connection edition.
- **Ask through the Server edition:** `proxmox_backup_uncovered { "connection": "casa", "edition": "server" }` reads the connection `casa` through the `server` edition.
- **Check a wrong connection:** `proxmox_backup_uncovered { "connection": "outra" }` returns code 6, because the connection does not exist.

### Tool `proxmox_backup_job_action`

**Purpose.** Creates, changes, runs now or deletes a backup job. To turn it on or off, use `update` with `enabled`. Deleting keeps the backups already made.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `action`: `create`, `update`, `run` or `remove`; required: yes; default: none. Create, change, run now or delete.
- `id`: string; required: no; default: none. Only for `update`, `run` and `remove`, which need it: ID of the job.
- `schedule`: string; required: no; default: none. When it runs, in the calendar format of Proxmox, such as `mon..fri 02:00`; required in `create`.
- `storage`: string; required: no; default: none. Storage of the backups; required in `create`.
- `vmid`: array of integer; required: no; default: none. Numbers of the machines. `create` needs one of `vmid`, `all` and `pool`.
- `all`: boolean; required: no; default: none. `true` backs up every machine, also the ones created later.
- `exclude`: array of integer; required: no; default: none. Exceptions to `all`.
- `pool`: string; required: no; default: none. Backs up the machines of this Proxmox pool.
- `node`: string; required: no; default: none. Runs only on this node; the machines of the others are left out. In `run`, it applies only this time.
- `timeout`: integer; required: no; default: none. Only for `run`: seconds to wait for the backup of each node, from 1 to 99999; without it, 14400 apply.
- `mode`: `snapshot`, `suspend` or `stop`; required: no; default: none. How to copy; in `create`, without it, `snapshot` applies.
- `compress`: `zstd`, `gzip`, `lzo` or `none`; required: no; default: none. Compression; in `create`, without it, `zstd` applies. A Proxmox Backup Server does not use it.
- `keep_last`: integer; required: no; default: none. Retention, from 0 to 999999999: how many of the newest backups of each machine to keep.
- `keep_hourly`: integer; required: no; default: none. Retention, from 0 to 999999999: for how many hours to keep the newest backup.
- `keep_daily`: integer; required: no; default: none. Retention, from 0 to 999999999: for how many days to keep the newest backup.
- `keep_weekly`: integer; required: no; default: none. Retention, from 0 to 999999999: for how many weeks to keep the newest backup.
- `keep_monthly`: integer; required: no; default: none. Retention, from 0 to 999999999: for how many months to keep the newest backup.
- `keep_yearly`: integer; required: no; default: none. Retention, from 0 to 999999999: for how many years to keep the newest backup.
- `keep_all`: boolean; required: no; default: none. `true` keeps every backup; it does not go with the other `keep_*`.
- `notes_template`: string; required: no; default: none. Notes of each backup; Proxmox fills in `{{guestname}}`, `{{node}}` and `{{vmid}}`.
- `comment`: string; required: no; default: none. Text kept with the job.
- `enabled`: boolean; required: no; default: none. `true` turns it on and `false` turns it off; `create` without it creates the job on.
- `clear`: array of `retention`, `comment`, `notes-template` or `node`; required: no; default: none. Only for `update`: options to take out of the job.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.
- `confirm_name`: string; required: no; default: none. Only for `remove`: the ID again, typed by the user.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.dryRun`, `data.plan` and `data.steps` in the plan, or `data.plan`, `data.changed`, `data.id` and `data.log` in the real run. `create` and `update` also carry `data.job`, with the job read back, and `remove` carries `data.removed` and `data.confirmed`. `run` carries `data.failed`, with how many nodes failed, and `data.runs`, with `node`, `vmids`, `upid`, `ok`, `message` and `errorKind` of each node. If a node fails, the answer comes with `isError: true` and the same data. In `update`, `data.plan.changes` lists each field with the present value and the new one.

**Effects and permissions.** With `dry_run: true`, it only reads the current state. In the real run, sends the request to Proxmox and writes the log in `~/.setupvibe/logs/`. Only `run` makes backups at once, one node after the other, without changing the schedule. At each run of the job, Proxmox deletes the backups beyond the retention, except the protected ones. In `create`, `update` and `remove`, the token needs `Sys.Modify` on `/` and, in `create` and `update`, `Datastore.Allocate` on the storage, plus `VM.Audit`, `Datastore.Audit` and `Sys.Audit`. With a pool, it also needs `Pool.Audit` and, in `create` and `update`, `VM.Backup` on the pool. In `run`, it needs `VM.Backup` on the machines, `Datastore.AllocateSpace` on the storage and, with an own retention, `Datastore.Allocate` on it.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. `remove` also refuses without `confirm_name` equal to the ID. A field of another action, a missing required field, more than one way of choosing the machines, `keep_all` with another retention, a storage that does not take backups and `update` with nothing to change return `2`. In `run`, only `node` and `timeout` go with `id`; a node without machines of the job returns `2`, and a failure on one node does not stop the next ones: the code is the one of the first failure. An unknown job, machine, storage or node returns `6`. A schedule Proxmox does not take returns `5` in the real run, with its message; the plan does not check the schedule. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See the plan:** `proxmox_backup_job_action { "action": "create", "schedule": "mon..fri 02:00", "storage": "pbs", "vmid": [100, 200] }` shows the covered machines and the request, without creating anything.
- **Create with retention:** `proxmox_backup_job_action { "action": "create", "schedule": "daily", "storage": "local", "all": true, "exclude": [200], "keep_daily": 7, "keep_weekly": 4, "dry_run": false, "confirm": true }` schedules every machine but 200, and keeps 7 days and 4 weeks.
- **Turn a job off:** `proxmox_backup_job_action { "action": "update", "id": "backup-1a2b3c4d-5e6f", "enabled": false, "dry_run": false, "confirm": true }` keeps the job stored, without running.
- **Go back to the retention of the storage:** `proxmox_backup_job_action { "connection": "casa", "action": "update", "id": "backup-1a2b3c4d-5e6f", "schedule": "sat 03:00", "clear": ["retention"], "dry_run": false, "confirm": true }` changes the schedule and takes the own retention out.
- **Run now:** `proxmox_backup_job_action { "action": "run", "id": "backup-1a2b3c4d-5e6f", "dry_run": false, "confirm": true }` makes the backups of the job and returns the result of each node.
- **Delete a job:** `proxmox_backup_job_action { "action": "remove", "id": "backup-1a2b3c4d-5e6f", "dry_run": false, "confirm": true, "confirm_name": "backup-1a2b3c4d-5e6f" }` deletes the job, with the ID repeated by the user, and keeps the backups.

### Tool `proxmox_backup_update`

**Purpose.** Changes the notes or the protection of an existing backup. The copy stays the same.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `volume`: string; required: yes; default: none. Volume of the backup, as in `proxmox_backups`.
- `notes`: string; required: no; default: none. New notes, in place of the present ones; an empty text erases them.
- `protected`: boolean; required: no; default: none. `true` protects the backup against removal; `false` takes the protection off.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.
- `confirm_name`: string; required: no; default: none. Only with `protected: false`: the volume again, typed by the user.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.dryRun`, `data.plan` and `data.steps` in the plan, or `data.plan`, `data.changed`, `data.backup` and `data.log` in the real run. `data.plan.changes` lists each field with the present value and the new one. `data.changed` is `false` when the backup already is as asked.

**Effects and permissions.** With `dry_run: true`, it only reads the current state. In the real run, sends the request to Proxmox and writes the log in `~/.setupvibe/logs/`. Without the protection, the backup can be deleted, also by the retention of a job. The token needs `Datastore.Allocate` on the storage, or `VM.Backup` with `Datastore.AllocateSpace`, plus `Datastore.Audit` and `Sys.Audit`.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. Taking the protection off also refuses without `confirm_name` equal to the volume, and `confirm_name` in the other cases is refused. A request without `notes` and without `protected`, an invalid volume and a volume repeated on more than one node return `2`. An unknown backup or storage returns `6`; an inactive storage, `5`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See the plan:** `proxmox_backup_update { "volume": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst", "notes": "antes da troca de disco" }` shows the present note and the new one.
- **Protect a backup:** `proxmox_backup_update { "volume": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst", "protected": true, "dry_run": false, "confirm": true }` prevents removal, also by the retention.
- **Change the note and protection of a container:** `proxmox_backup_update { "connection": "casa", "volume": "local:backup/vzdump-lxc-200-2026_12_19-03_00_00.tar.zst", "notes": "fechamento do mês", "protected": true, "dry_run": false, "confirm": true }` writes both at once.
- **Take the protection off:** `proxmox_backup_update { "volume": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst", "protected": false, "dry_run": false, "confirm": true, "confirm_name": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst" }` takes the protection off, with the volume repeated by the user.
- **Test the confirmation guard:** `proxmox_backup_update { "volume": "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst", "protected": false, "dry_run": false, "confirm": true }` refuses with code 2, because `confirm_name` is missing.

### Tool `proxmox_guest_migrate`

**Purpose.** Moves a VM or container to another node of the same cluster. A running VM moves without stopping. A running container is stopped, moved and started again.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `vmid`: integer; required: yes; default: none. Number of the VM or container, from 100 to 999999999.
- `target`: string; required: yes; default: none. Node that receives the machine.
- `with_local_disks`: boolean; required: no; default: `false`. Copies the disks that only exist on the present node; only for VMs.
- `target_storage`: string; required: no; default: none. Storage of the disks on the new node; without it, the one of the same name applies.
- `timeout`: integer; required: no; default: none. Seconds to wait for the task, from 1 to 99999; without it, 1800 apply.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.dryRun`, `data.plan` and `data.steps` in the plan, or `data.plan`, `data.changed`, `data.upid`, `data.exitStatus`, `data.node` and `data.log` in the real run. `data.plan.mode` is `online`, `restart` or `offline`, and `data.plan.localDisks` lists the local disks of a VM.

**Effects and permissions.** With `dry_run: true`, it only reads the current state. In the real run, sends the request to Proxmox and writes the log in `~/.setupvibe/logs/`. The token needs `VM.Migrate`, plus `VM.Audit`, `Datastore.Audit` and `Sys.Audit`. With `target_storage`, it also needs `Datastore.AllocateSpace` on the target and, for a VM, `VM.Config.Disk`.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. A server with a single node, a target equal to the present node, a VM with a local CD, a local disk without `with_local_disks` and that field on a container return `2`. An unknown machine, node or storage returns `6`; an offline node or inactive storage, `5`. A failed task or a timeout returns `5`, with the UPID. Under high availability, `data.node` may still be the source node when the task ends. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See the plan:** `proxmox_guest_migrate { "vmid": 100, "target": "pve2" }` shows the mode and the local disks.
- **Migrate a running VM:** `proxmox_guest_migrate { "vmid": 100, "target": "pve2", "dry_run": false, "confirm": true }` moves the VM without stopping it.
- **Copy the local disks too:** `proxmox_guest_migrate { "connection": "casa", "vmid": 100, "target": "pve2", "with_local_disks": true, "target_storage": "local-lvm", "timeout": 7200, "dry_run": false, "confirm": true }` copies the disks to `pve2` and waits up to two hours.
- **Migrate a container:** `proxmox_guest_migrate { "vmid": 200, "target": "pve2", "dry_run": false, "confirm": true }` moves the container, with a restart if it is running.
- **Test the confirmation guard:** `proxmox_guest_migrate { "vmid": 100, "target": "pve2", "dry_run": false }` refuses with code 2.

### Tool `proxmox_images`

**Purpose.** Lists the ISOs and container templates of the storage. The volume is the value of `iso` or `template` in `proxmox_guest_create`.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `kind`: `iso` or `template`; required: no; default: none. Only the ISOs or only the templates; without it, both come.
- `storage`: string; required: no; default: none. Only the images of this storage.
- `node`: string; required: no; default: none. Only the images this node reaches.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.connection` and `data.images`: `volume`, `name`, `kind`, `storage`, `node` and `sizeBytes`.

**Effects and permissions.** Read-only. On an API connection, the token needs `Datastore.Audit` and `Sys.Audit`. On a local connection, `pvesh` runs as root or through a passwordless `sudo` rule.

**Refusals and limits.** A storage that does not take the requested kind returns `2`. An unknown node or storage returns `6`; an offline node or inactive storage, `5`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. A shared storage is read from one node only. To download or delete an image, use `proxmox_image_manage`. The disk images are in `proxmox_files`.

**Examples.**

- **See everything:** `proxmox_images {}` brings the ISOs and templates of the only connection.
- **Find an ISO:** `proxmox_images { "kind": "iso", "node": "pve1" }` brings the ISOs `pve1` reaches.
- **Find a template:** `proxmox_images { "kind": "template", "storage": "local" }` brings the templates of `local`.
- **Choose the server:** `proxmox_images { "connection": "casa" }` reads the storage of `casa`.
- **Read through Server:** `proxmox_images { "edition": "server", "connection": "casa", "kind": "iso" }` runs through the Server edition.

### Tool `proxmox_bridges`

**Purpose.** Lists the network bridges of the nodes with state, address and comment. The name is the value of `bridge` in `proxmox_guest_create`.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `node`: string; required: no; default: none. Only this node.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.connection`, `data.bridges` (`name`, `node`, `active`, `address` and `comment`) and `data.offlineNodes`, with the nodes that were not read.

**Effects and permissions.** Read-only. On an API connection, the token needs `Sys.Audit` and, from Proxmox VE 8 on, `SDN.Use` or `SDN.Audit`: without them, the list comes empty. On a local connection, `pvesh` runs as root or through a passwordless `sudo` rule.

**Refusals and limits.** An unknown node returns `6`; an offline node in `node`, `5`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. The tool does not create or change bridges: use `proxmox_network_action`.

**Examples.**

- **See the bridges:** `proxmox_bridges {}` brings the online nodes of the only connection.
- **See one node:** `proxmox_bridges { "node": "pve1" }` filters by `pve1`.
- **Choose the server:** `proxmox_bridges { "connection": "casa" }` reads the nodes of `casa`.
- **Check before creating:** `proxmox_bridges { "connection": "casa", "node": "pve2" }` shows what `bridge` takes on `pve2`.
- **Read through Server:** `proxmox_bridges { "edition": "server", "connection": "casa" }` runs through the Server edition.

### Tool `proxmox_guest_create`

**Purpose.** Creates a VM, with an ISO to install the system, or a container, from a template, and follows the Proxmox task.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `kind`: `vm` or `ct`; required: yes; default: none. `vm` creates a VM; `ct` creates a container.
- `node`: string; required: yes; default: none. Node of the new machine. It must be online.
- `name`: string; required: yes; default: none. Name of the VM or hostname of the container: up to 63 letters, digits, hyphens and dots.
- `vmid`: integer; required: no; default: none. Number of the new machine, from 100 to 999999999; without it, the next free ID applies.
- `cores`: integer; required: no; default: none. Cores; without it, 2 in a VM and 1 in a container.
- `memory`: integer; required: no; default: none. Memory in MiB, from 16 up; without it, 2048 in a VM and 512 in a container.
- `storage`: string; required: yes; default: none. Storage of the disk: with `images` in its content for a VM and `rootdir` for a container.
- `disk`: integer; required: yes; default: none. Disk size in GiB.
- `bridge`: string; required: no; default: none. Bridge of the node; without it, `vmbr0` applies.
- `onboot`: boolean; required: no; default: none. Starts the machine together with the node.
- `start`: boolean; required: no; default: none. Starts the machine as soon as the creation ends.
- `iso`: string; required: no; default: none. Only with `vm`: volume of the installation ISO; without it, the VM has no media.
- `ostype`: `other`, `l24`, `l26`, `win7`, `win8`, `win10`, `win11` or `solaris`; required: no; default: none. Only with `vm`: system of the machine; without it, `l26`, current Linux, applies.
- `bios`: `seabios` or `ovmf`; required: no; default: none. Only with `vm`: firmware; without it, `seabios` applies. `ovmf` is UEFI.
- `agent`: boolean; required: no; default: none. Only with `vm`: turns on the QEMU agent, which is installed apart inside it.
- `description`: string; required: no; default: none. Only with `vm`: text kept with it.
- `template`: string; required: no; default: none. Only with `ct`, which needs it: volume of the template.
- `swap`: integer; required: no; default: none. Only with `ct`: swap in MiB; without it, 512. `0` creates it without swap.
- `ip`: string; required: no; default: none. Only with `ct`: `dhcp` or a fixed IPv4 with its mask; without it, `dhcp` applies.
- `gateway`: string; required: no; default: none. Only with `ct`: IPv4 of the router, together with a fixed address.
- `ssh_public_key`: string; required: no; default: none. Only with `ct`: public key of root, in the OpenSSH format. Never send the private key.
- `privileged`: boolean; required: no; default: none. Only with `ct`: root of the container becomes root of the node.
- `nesting`: boolean; required: no; default: none. Only with `ct`: allows containers inside it, as Docker needs.
- `timeout`: integer; required: no; default: none. Seconds to wait for the task, from 1 to 99999; without it, 600 apply.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.dryRun`, `data.plan` and `data.steps` in the plan, or `data.plan`, `data.changed`, `data.upid`, `data.exitStatus`, `data.guest` and `data.log` in the real run. `data.guest` describes the new machine. `data.plan.warning` tells when the VM has no media or the container has no public key.

**Effects and permissions.** With `dry_run: true`, it only reads the server and does not reserve the ID shown. In the real run, it creates the machine and its disk in Proxmox and writes the log in `~/.setupvibe/logs/`. The token needs `VM.Allocate`, `VM.Config.Disk`, `VM.Config.CPU`, `VM.Config.Memory`, `VM.Config.Network`, `VM.Config.Options` and `Datastore.AllocateSpace`, plus `VM.Audit`, `Datastore.Audit` and `Sys.Audit`. A VM also asks for `VM.Config.HWType`; `start`, for `VM.PowerMgmt`; `privileged`, for `Sys.Modify` on `/`. From Proxmox VE 8 on, it needs `SDN.Use` on the bridge.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. A field of the other kind returns `2`, also with `false` or `0`. `ct` without `template`, `gateway` without a fixed address, an invalid key, an ID in use and a storage that does not take the disk return `2`. An unknown node, storage, ISO, template or bridge returns `6`; an offline node or inactive storage, `5`. A failed task or a timeout returns `5`, with the UPID. After a timeout, the creation goes on in Proxmox: check before repeating. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. No field takes a password, and the agent must not ask for one: the way in to a container is the public key or the console of the node. Proxmox does not take `privileged` with `nesting` from a token.

**Examples.**

- **See the plan of a VM:** `proxmox_guest_create { "kind": "vm", "node": "pve1", "name": "web", "storage": "local-lvm", "disk": 32, "iso": "local:iso/debian-13.iso" }` shows the next free ID and the default values.
- **Create the VM:** `proxmox_guest_create { "kind": "vm", "node": "pve1", "name": "web", "storage": "local-lvm", "disk": 32, "iso": "local:iso/debian-13.iso", "cores": 4, "memory": 8192, "start": true, "dry_run": false, "confirm": true }` creates and starts the VM, returned in `data.guest`.
- **Create a container:** `proxmox_guest_create { "kind": "ct", "node": "pve1", "name": "db", "template": "local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst", "storage": "local-lvm", "disk": 8, "dry_run": false, "confirm": true }` creates the container with an address from DHCP.
- **Fix the address:** `proxmox_guest_create { "connection": "casa", "kind": "ct", "node": "pve1", "name": "db", "template": "local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst", "storage": "local-lvm", "disk": 8, "vmid": 210, "ip": "192.168.1.50/24", "gateway": "192.168.1.1", "dry_run": false, "confirm": true }` creates container 210 with a fixed IP.
- **Test the confirmation guard:** `proxmox_guest_create { "kind": "vm", "node": "pve1", "name": "web", "storage": "local-lvm", "disk": 32, "dry_run": false }` refuses with code 2.

### Tool `proxmox_guest_config`

**Purpose.** Changes cores, memory, swap, name, description or automatic start of a machine, or grows one of its disks.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `action`: `set` or `resize`; required: yes; default: none. `set` changes the configuration; `resize` grows a disk.
- `vmid`: integer; required: yes; default: none. Number of the VM or container, from 100 to 999999999.
- `cores`: integer; required: no; default: none. Only with `set`: cores; on a VM with more than one socket, per socket.
- `memory`: integer; required: no; default: none. Only with `set`: memory in MiB, from 16 up.
- `swap`: integer; required: no; default: none. Only with `set` and on a container: swap in MiB; `0` takes the swap out.
- `name`: string; required: no; default: none. Only with `set`: name of the VM or hostname of the container.
- `description`: string; required: no; default: none. Only with `set`: description; an empty text deletes the present one.
- `onboot`: boolean; required: no; default: none. Only with `set`: says whether the machine starts together with the node.
- `disk`: string; required: no; default: none. Only with `resize`, which needs it: disk as shown by `proxmox_guest`, for example `scsi0` or `rootfs`.
- `size`: string; required: no; default: none. Only with `resize`, which needs it: final size, such as `50G`, or how much to add, such as `+10G`.
- `timeout`: integer; required: no; default: none. Only with `resize`: seconds to wait for the task, from 1 to 99999; without it, 120 apply.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.dryRun`, `data.plan` and `data.steps` in the plan. In the real run of `set`, `data.plan`, `data.changed`, `data.config` and `data.log`. In the one of `resize`, `data.plan`, `data.changed`, `data.disk` and `data.log`, with `data.upid` and `data.exitStatus` when there was a task. `data.plan.changes` compares each present value with the new one.

**Effects and permissions.** With `dry_run: true`, it only reads the current state. In the real run, it changes the machine in Proxmox and writes the log in `~/.setupvibe/logs/`. The token needs `VM.Config.CPU`, `VM.Config.Memory`, `VM.Config.Options` or `VM.Config.Network` (container name), depending on the field. `resize` asks for `VM.Config.Disk` and `Datastore.AllocateSpace`. Both actions read with `VM.Audit` and `Sys.Audit`.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. A field of the other action, `set` without any field, `resize` without `disk` or `size`, `swap` on a VM and a size equal to or below the present one return `2`, and so does growing the disk of a template, a CD drive or a folder of the node. An unknown machine or disk returns `6`; an offline node, a failed task or a timeout, `5`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. When nothing changes, `data.changed` is `false`. A disk does not shrink afterwards. In a VM, the partition inside is grown apart. Cores and memory may only take effect after a restart.

**Examples.**

- **See the plan:** `proxmox_guest_config { "action": "set", "vmid": 100, "memory": 4096 }` compares the present memory with the new one.
- **Change cores and memory:** `proxmox_guest_config { "action": "set", "vmid": 100, "cores": 4, "memory": 4096, "dry_run": false, "confirm": true }` sends only what changed.
- **Delete the description:** `proxmox_guest_config { "action": "set", "vmid": 100, "description": "", "dry_run": false, "confirm": true }` leaves the VM without a description.
- **Grow a disk:** `proxmox_guest_config { "connection": "casa", "action": "resize", "vmid": 200, "disk": "rootfs", "size": "+10G", "dry_run": false, "confirm": true }` adds 10 GiB to the disk of the container.
- **Test the confirmation guard:** `proxmox_guest_config { "action": "resize", "vmid": 100, "disk": "scsi0", "size": "50G", "dry_run": false }` refuses with code 2.

### Tool `proxmox_image_catalog`

**Purpose.** Lists the container templates of the Proxmox catalog. The name is the value of `template` in `proxmox_image_manage`.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `node`: string; required: no; default: none. Node the catalog is read from; without it, the first online node applies.
- `section`: string; required: no; default: none. Only this section, such as `system` or `turnkeylinux`.
- `search`: string; required: no; default: none. Only the templates with this text in the name or the headline.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.connection`, `data.node`, `data.total` (the size of the catalog before the filters) and `data.templates`: `template`, `package`, `version`, `section`, `os`, `headline` and `volume`. `volume` is `null` when the node does not have the template yet.

**Effects and permissions.** Read-only. On an API connection, the token needs `Sys.Audit` and `Datastore.Audit`. On a local connection, `pvesh` runs as root or through a passwordless `sudo` rule.

**Refusals and limits.** An unknown node returns `6`; an offline node or no node online, `5`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. `data.total` equal to `0` means that the node never loaded the catalog: the user has to run `pveam update` on it, as root. The catalog has no ISOs.

**Examples.**

- **See the catalog:** `proxmox_image_catalog {}` reads the first online node of the only connection.
- **See the basic systems:** `proxmox_image_catalog { "section": "system" }` brings only the `system` section.
- **Search for a system:** `proxmox_image_catalog { "node": "pve1", "search": "debian" }` brings the Debian templates `pve1` offers.
- **Choose the server:** `proxmox_image_catalog { "connection": "casa" }` reads the catalog of `casa`.
- **Read through Server:** `proxmox_image_catalog { "edition": "server", "connection": "casa" }` runs through the Server edition.

### Tool `proxmox_image_manage`

**Purpose.** Has a node download an ISO or a container template, by address or from the catalog, or deletes one of these images.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `action`: `download` or `remove`; required: yes; default: none. `download` brings an image; `remove` deletes one.
- `node`: string; required: no; default: none. In `download`, which needs it, node that downloads the file. In `remove`, node of the image, when more than one has the same volume.
- `storage`: string; required: no; default: none. Only with `download`, which needs it: storage that takes ISOs or templates.
- `url`: string; required: no; default: none. Only with `download`: `http://` or `https://` address, without a user or a password. Send `url` or `template`.
- `template`: string; required: no; default: none. Only with `download`: name of a template of `proxmox_image_catalog`.
- `filename`: string; required: no; default: none. Only with `url`: name of the file; without it, the end of the address applies.
- `kind`: `iso` or `template`; required: no; default: none. Only with `url`: kind of image, which has to match the extension.
- `checksum`: string; required: no; default: none. Only with `url`: checksum the file must have, together with `checksum_algorithm`.
- `checksum_algorithm`: `md5`, `sha1`, `sha224`, `sha256`, `sha384` or `sha512`; required: no; default: none. Only with `url`: algorithm of the checksum.
- `timeout`: integer; required: no; default: none. Only with `download`: seconds to wait for the task, from 1 to 99999; without it, 1800 apply.
- `volume`: string; required: no; default: none. Only with `remove`, which needs it: volume of the image, as shown by `proxmox_images`.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.
- `confirm_name`: string; required: no; default: none. Only with `remove`: the volume again, typed by the user.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.dryRun`, `data.plan` and `data.steps` in the plan. In the real run, `data.plan`, `data.changed`, `data.volume` and `data.log`, with `data.upid` and `data.exitStatus` when there was a task; `remove` also carries `data.removed`. In the plan of `remove`, `data.plan.usedBy` lists the VMs with the ISO in the CD drive.

**Effects and permissions.** With `dry_run: true`, it only reads the server. In the real run, it writes or deletes the file in Proxmox and writes the log in `~/.setupvibe/logs/`. The token needs `Datastore.AllocateTemplate` to download and `Datastore.Allocate` to delete, on the storage. With `url`, it also needs `Sys.AccessNetwork` on the node, or `Sys.Audit` and `Sys.Modify` on `/`. To read, it uses `Datastore.Audit`, `Sys.Audit` and, in `remove`, `VM.Audit`.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. `remove` also refuses without `confirm_name` equal to the volume. A field of the other action, `url` together with `template`, an address with a user or password, an extension that is neither of an ISO nor of a template, a storage that does not take the kind and a file that already exists return `2`. An unknown node, storage, template or image returns `6`; an offline node, inactive storage, a failed task or a timeout, `5`. After a timeout, the download goes on in Proxmox: do not repeat it. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. An ISO in use is shown in the plan, not refused. To send a file of the machine of SetupVibe or download a disk image, use `proxmox_files_action`.

**Examples.**

- **See the plan of an ISO:** `proxmox_image_manage { "action": "download", "node": "pve1", "storage": "local", "url": "https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.1.0-amd64-netinst.iso" }` shows the volume it will have.
- **Download the ISO:** `proxmox_image_manage { "action": "download", "node": "pve1", "storage": "local", "url": "https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.1.0-amd64-netinst.iso", "dry_run": false, "confirm": true }` downloads it and returns the volume for `iso` in `proxmox_guest_create`.
- **Download a template:** `proxmox_image_manage { "action": "download", "node": "pve1", "storage": "local", "template": "debian-13-standard_13.0-1_amd64.tar.zst", "dry_run": false, "confirm": true }` downloads from the Proxmox catalog.
- **Delete an image:** `proxmox_image_manage { "connection": "casa", "action": "remove", "volume": "local:iso/debian-13.iso", "dry_run": false, "confirm": true, "confirm_name": "local:iso/debian-13.iso" }` deletes the ISO after the user typed the volume.
- **Test the confirmation guard:** `proxmox_image_manage { "action": "remove", "volume": "local:iso/debian-13.iso", "dry_run": false }` refuses with code 2.

### Tool `proxmox_guest_disk`

**Purpose.** Adds a disk to a VM or a mount point to a container, moves a disk to another storage of the node or takes one out.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `action`: `add`, `move` or `remove`; required: yes; default: none. `add` makes a disk; `move` takes one to another storage; `remove` takes one out of the machine.
- `vmid`: integer; required: yes; default: none. Number of the VM or container, from 100 to 999999999.
- `storage`: string; required: no; default: none. Only with `add` and `move`, which need it: storage that receives the disk, with `images` in its content for a VM and `rootdir` for a container.
- `size`: integer; required: no; default: none. Only with `add`, which needs it: size in GiB.
- `bus`: `scsi`, `virtio` or `sata`; required: no; default: none. Only with `add` on a VM: bus; without it, `scsi` applies.
- `ssd`: boolean; required: no; default: none. Only with `add` on a VM, on `scsi` or `sata`: tells the system that the disk is an SSD.
- `discard`: boolean; required: no; default: none. Only with `add` on a VM: gives the freed space back to the storage.
- `path`: string; required: no; default: none. Only with `add` on a container, which needs it: folder where the disk is mounted, such as `/data`.
- `no_backup`: boolean; required: no; default: none. Only with `add` on a container: leaves the disk out of the backups.
- `timeout`: integer; required: no; default: none. Only with `add` and `move`: seconds to wait for the task, from 1 to 99999; without it, 600 apply in `add` and 3600 in `move`.
- `disk`: string; required: no; default: none. Only with `move` and `remove`, which need it: disk as shown by `proxmox_guest`, for example `scsi1`, `mp0` or, in `remove`, `unused0`.
- `delete_source`: boolean; required: no; default: none. Only with `move`: deletes the old volume after the copy, with no way back.
- `format`: `raw`, `qcow2` or `vmdk`; required: no; default: none. Only with `move` on a VM: format of the new volume; without it, Proxmox chooses.
- `destroy`: boolean; required: no; default: none. Only with `remove`: also deletes the volume, with no way back.
- `confirm_name`: string; required: no; default: none. Only with a `remove` that deletes the volume: the number of the machine again, typed by the user.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.dryRun`, `data.plan` and `data.steps` in the plan. In the real run of `add`, `data.plan`, `data.changed`, `data.disk` and `data.log`. In the one of `move`, `data.plan`, `data.changed`, `data.disk`, `data.unused` (the position of the old volume that was kept) and `data.log`. In the one of `remove`, `data.plan`, `data.changed`, `data.destroyed`, `data.unused`, `data.tasks` and `data.log`. All three carry `data.upid` and `data.exitStatus` when there was a task.

**Effects and permissions.** With `dry_run: true`, it only reads the current state. In the real run, it changes the machine in Proxmox and writes the log in `~/.setupvibe/logs/`. The token needs `VM.Config.Disk` on the machine and, to create, move or delete the volume, `Datastore.AllocateSpace` on the storage, which in `move` is the target one. All three actions read with `VM.Audit`, `Datastore.Audit` and `Sys.Audit`.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. With `destroy` or on an `unused` disk, it also refuses without `confirm_name` equal to `vmid`; in the other cases, `confirm_name` is refused. A field of another action, a VM field on a container or the other way round, a template, a path already used, `rootfs`, a CD drive, the boot disk and `destroy` on a folder of the node return `2`. In `move`, a target equal to the present one or that does not take the disk, `format` on a container and a running container also return `2`. An unknown machine, disk or storage returns `6`; an offline node, inactive storage, a failed task or a timeout, `5`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. On a running machine, the change may stay pending until a restart. If `data.unused` comes as `null` in a removal without `destroy`, the volume does not show as an unused disk yet. Proxmox refuses `delete_source` on a disk with snapshots.

**Examples.**

- **See the plan:** `proxmox_guest_disk { "action": "add", "vmid": 100, "storage": "local-lvm", "size": 50 }` shows the position of the new disk.
- **Add to a VM:** `proxmox_guest_disk { "action": "add", "vmid": 100, "storage": "local-lvm", "size": 50, "ssd": true, "discard": true, "dry_run": false, "confirm": true }` makes the disk and attaches it to the VM.
- **Add to a container:** `proxmox_guest_disk { "connection": "casa", "action": "add", "vmid": 200, "storage": "local-lvm", "size": 8, "path": "/data", "dry_run": false, "confirm": true }` mounts the disk at `/data`.
- **Move a disk:** `proxmox_guest_disk { "action": "move", "vmid": 100, "disk": "scsi1", "storage": "ssd", "dry_run": false, "confirm": true }` moves the disk to `ssd` and keeps the old volume.
- **Take out and keep the volume:** `proxmox_guest_disk { "action": "remove", "vmid": 100, "disk": "scsi1", "dry_run": false, "confirm": true }` returns in `data.unused` the position of the kept volume.
- **Delete an unused disk:** `proxmox_guest_disk { "action": "remove", "vmid": 100, "disk": "unused0", "dry_run": false, "confirm": true, "confirm_name": "100" }` deletes the volume after the user typed the number.

### Tool `proxmox_guest_media`

**Purpose.** Puts an ISO in the CD drive of a VM or leaves the drive empty. If the VM has no drive, one is made.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `vmid`: integer; required: yes; default: none. Number of the VM, from 100 to 999999999.
- `iso`: string; required: no; default: none. Volume of the ISO, as shown by `proxmox_images`, for example `local:iso/debian-13.iso`. Send this field or `eject: true`, one of them.
- `eject`: boolean; required: no; default: none. `true` leaves the drive empty.
- `drive`: string; required: no; default: none. Drive to change, such as `ide2`; without it, the first one of the VM applies. On a VM without a drive, it is the position of the new one; without it, `ide2`.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.dryRun`, `data.plan` and `data.steps` in the plan. `data.plan` has the drive in `drive`, the present media in `current`, the new one in `next` and, in `creates`, whether the drive is new. In the real run, `data.plan`, `data.changed` and `data.log`, with `data.upid` and `data.exitStatus` when there was a task. `data.changed` comes as `false` when the drive was already like that.

**Effects and permissions.** With `dry_run: true`, it only reads the current state. In the real run, it changes the CD drive of the VM and writes the log in `~/.setupvibe/logs/`. The ISO stays on the storage. The token needs `VM.Config.CDROM` on the VM and, to put an ISO in, `Datastore.Audit` or `Datastore.AllocateSpace` on its storage. To read, it uses `VM.Audit`, `Datastore.Audit` and `Sys.Audit`.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. Without `iso` and `eject: true`, with both, a container, a `drive` that is a disk or the cloud-init drive and an invalid position for a new drive return `2`. An unknown VM, an ISO that is not on the node of the VM or a `drive` it does not have returns `6`, with the existing ones. An offline node or a failed task returns `5`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. On a running VM, a new drive may show only after a restart. The boot order does not change: use `proxmox_guest_boot`.

**Examples.**

- **See the plan:** `proxmox_guest_media { "vmid": 100, "iso": "local:iso/debian-13.iso" }` shows the present media, the new one and the drive.
- **Put an ISO in:** `proxmox_guest_media { "vmid": 100, "iso": "local:iso/debian-13.iso", "dry_run": false, "confirm": true }` puts the ISO in the first drive of the VM.
- **Take the ISO out:** `proxmox_guest_media { "vmid": 100, "eject": true, "dry_run": false, "confirm": true }` leaves the drive empty.
- **Choose the drive:** `proxmox_guest_media { "vmid": 100, "iso": "local:iso/debian-13.iso", "drive": "sata1", "dry_run": false, "confirm": true }` changes only the `sata1` drive.
- **Choose the connection:** `proxmox_guest_media { "connection": "casa", "vmid": 100, "eject": true }` shows the plan on the server `casa`.

### Tool `proxmox_guest_boot`

**Purpose.** Shows the boot order of a VM and, with `order`, changes it. Use it without `order` first, to know the devices the VM has.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `vmid`: integer; required: yes; default: none. Number of the VM, from 100 to 999999999.
- `order`: array of string; required: no; default: none. New order, from the first to the last, such as `scsi0`, `ide2` and `net0`. What is not in the list leaves the order. Without this field, the tool only reads.
- `dry_run`: boolean; required: no; default: `true`. With `order`, `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `order` and `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Without `order`, envelope with `data.connection`, `data.vmid`, `data.order` and `data.devices`, each one with `id`, `kind` (`disk`, `cdrom`, `net`, `usb` or `pci`) and `label`. An empty `data.order` means that the VM uses the default order of Proxmox. With `order`, `data.dryRun`, `data.plan` and `data.steps` in the plan, or `data.plan`, `data.changed`, `data.order` and `data.log` in the real run, with `data.upid` and `data.exitStatus` when there was a task.

**Effects and permissions.** Without `order` or with `dry_run: true`, it only reads the current state. In the real run, it changes the order in the configuration of the VM and writes the log in `~/.setupvibe/logs/`. To read, the token needs `VM.Audit` and `Sys.Audit`. To change, it also needs `VM.Config.Disk` on the VM.

**Refusals and limits.** With `order`, without `confirm: true` and with `dry_run: false`, refuses with `exitCode: 2`. A container, an empty `order`, a repeated device and an `unused` disk return `2`. An unknown VM or a device it does not have returns `6`, with the existing ones. An offline node or a failed task returns `5`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. On a running VM, the new order applies at the next start. With no disk in the order, the VM may not start its system, and the plan says so.

**Examples.**

- **See the order:** `proxmox_guest_boot { "vmid": 100 }` brings the present order and the devices that can be in it.
- **See the plan:** `proxmox_guest_boot { "vmid": 100, "order": ["scsi0", "ide2"] }` shows the present order and the new one.
- **Start from the CD:** `proxmox_guest_boot { "vmid": 100, "order": ["ide2", "scsi0"], "dry_run": false, "confirm": true }` tries the CD before the disk, to install a system.
- **Leave only the disk:** `proxmox_guest_boot { "vmid": 100, "order": ["scsi0"], "dry_run": false, "confirm": true }` takes the CD and the network out of the order.
- **Choose the connection:** `proxmox_guest_boot { "connection": "casa", "vmid": 100 }` reads the VM of the server `casa`.

### Tool `proxmox_console`

**Purpose.** Shows the address of the console of a VM or container, or of the shell of a node, and the command a person runs in a terminal to open the session. The tool neither opens the session nor sends keys.

**Input.** Send `vmid` or `node`, one of the two.

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `vmid`: integer; required: no; default: none. Number of the VM or container, from 100 to 999999999, for its console.
- `node`: string; required: no; default: none. Name of the node, as in `proxmox_nodes`, for its shell.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** With `vmid`, envelope with `data.connection`, `data.vmid`, `data.name`, `data.node` and `data.console`: `kind` (`container`, `serial` or `graphical`), `mode` (the `cmode` of a container: `tty` and `console` ask for a login, `shell` does not; `null` on a VM), `text` (whether there is a text console now), `reason` (`stopped`, `template`, `no-serial` or `null`), `url` and `command`. With `node`, `data.connection`, `data.node` and `data.console`, with `url`, `command` and `online`. `note` recalls that a person opens the session. `command` is `null` on a running VM without a serial port, and `url`, on a local connection that does not report the address of the node.

**Effects and permissions.** Only reads the server, with `VM.Audit`, `Datastore.Audit` and `Sys.Audit`. The session a person opens in the terminal needs `VM.Console` on the machine or `Sys.Console` on the node. The address opens the Proxmox interface, which asks for its own login.

**Refusals and limits.** `vmid` together with `node`, or neither, returns `2`. A field the tool does not know is refused with its name. A session belongs to a person in a terminal, and its credential does not go through the conversation with the agent: that is why there is no field for text or keys. An unknown machine or node returns `6`; a machine on an offline node, `5`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **Find the console of a container:** `proxmox_console { "vmid": 200 }` brings the address and the command for the person to run.
- **Open the graphical console of a VM:** `proxmox_console { "vmid": 100 }` brings in `url` the address for the browser.
- **Know why there is no text:** `proxmox_console { "vmid": 110 }` brings `reason` as `no-serial` on a VM without a serial port.
- **Find the shell of a node:** `proxmox_console { "node": "pve1" }` brings the address, the command and whether the node is online.
- **Choose the connection:** `proxmox_console { "connection": "casa", "vmid": 200 }` reads the container of the server `casa`.

### Tool `proxmox_guest_cloudinit`

**Purpose.** Shows the cloud-init of a VM: drive, user, public keys, addresses, DNS and what is not in the image yet. With `dump`, shows the configuration Proxmox generates from these fields. It changes nothing.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `vmid`: integer; required: yes; default: none. Number of the VM, from 100 to 999999999.
- `dump`: `user`, `network` or `meta`; required: no; default: none. Part of the generated configuration: user and keys, network or metadata. Without this field, the tool reads the saved fields.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Without `dump`, envelope with `data.connection`, `data.vmid`, `data.drive` (`null` without a drive), `data.user`, `data.passwordSet`, `data.sshKeys`, `data.networks`, `data.nameserver`, `data.searchdomain`, `data.upgrade`, `data.type`, `data.custom`, `data.pending` and `data.warning`. `data.pending` lists the fields missing from the image, or comes as `null` when Proxmox does not tell. With `dump`, `data.connection`, `data.vmid`, `data.type` and `data.text`.

**Effects and permissions.** Only reads the server. The token needs `VM.Audit` and `Sys.Audit`. With `dump` as `meta` on a VM with a stored password, it also needs `VM.Config.Cloudinit`.

**Refusals and limits.** A container returns `2`. A field the tool does not know is refused with its name. An unknown VM returns `6`; an offline node, `5`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. The password never shows: `passwordSet` tells whether there is one, and the generated text has `password: (oculta)`. Changing an address that already existed does not show in `data.pending`. The own files of `cicustom` are not in the generated text.

**Examples.**

- **See the cloud-init:** `proxmox_guest_cloudinit { "vmid": 100 }` brings the drive, the user, the keys and the addresses.
- **Check the user and the keys:** `proxmox_guest_cloudinit { "vmid": 100, "dump": "user" }` shows the text the VM receives, with the password hidden.
- **Check the network:** `proxmox_guest_cloudinit { "vmid": 100, "dump": "network" }` shows the generated addresses and DNS.
- **See the metadata:** `proxmox_guest_cloudinit { "vmid": 100, "dump": "meta" }` shows the ID of the instance.
- **Choose the connection:** `proxmox_guest_cloudinit { "connection": "casa", "vmid": 100 }` reads the VM of the server `casa`.

### Tool `proxmox_guest_cloudinit_action`

**Purpose.** Changes the cloud-init fields of a VM, adds or removes the drive that takes them to the system, or makes the image again.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `vmid`: integer; required: yes; default: none. Number of the VM, from 100 to 999999999.
- `action`: `set`, `drive` or `regenerate`; required: yes; default: none. `set` changes the fields; `drive` adds or removes the drive; `regenerate` makes the image again.
- `user`: string; required: no; default: none. Only with `set`: user that receives the keys; empty goes back to the default of the image.
- `ssh_keys`: array of string; required: no; default: none. Only with `set`: public keys, each one the text of a `.pub` file. Together they replace the whole list. Never send a private key.
- `no_ssh_keys`: boolean; required: no; default: none. Only with `set`: takes all the keys out.
- `ip`: array of string; required: no; default: none. Only with `set`: IPv4 by card, such as `net0=dhcp` or `net0=192.168.1.20/24,gw=192.168.1.1`; `net0=` takes the address out.
- `ip6`: array of string; required: no; default: none. Only with `set`: IPv6 by card, such as `net0=auto`, `net0=dhcp` or `net0=2001:db8::5/64,gw=2001:db8::1`; `net0=` takes the address out.
- `nameserver`: string; required: no; default: none. Only with `set`: name servers, separated by commas or spaces; empty uses the ones of the node.
- `searchdomain`: string; required: no; default: none. Only with `set`: search domain; empty uses the one of the node.
- `upgrade`: boolean; required: no; default: none. Only with `set`: whether the packages are upgraded at the first start.
- `clear_password`: boolean; required: no; default: none. Only with `set`: takes out the password stored in Proxmox.
- `no_regenerate`: boolean; required: no; default: none. Only with `set`: saves without making the image again.
- `storage`: string; required: no; default: none. Only with `drive`: storage of the new drive, with `images` in its content. Send this field or `remove: true`, one of them.
- `drive`: string; required: no; default: none. Only with `drive`, together with `storage`: free position of the new drive; without it, `ide2` or the next free one applies.
- `remove`: boolean; required: no; default: none. Only with `drive`: takes the drive out and deletes its volume; the fields stay.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.dryRun`, `data.plan` and `data.steps` in the plan. In `set`, `data.plan.changes` lists each field with the present value and the new one. In the real run, `data.plan`, `data.changed` and `data.log`. `set` also carries `data.regenerated` and `data.cloudInit`, read again; `drive`, `data.drive`, `data.destroyed` and `data.tasks`; `regenerate`, `data.hadPending`. `set` and `drive` carry `data.upid` and `data.exitStatus` when there was a task.

**Effects and permissions.** With `dry_run: true`, it only reads the current state. In the real run, it changes the VM in Proxmox and writes the log in `~/.setupvibe/logs/`. `set` sends only what changed and makes the image again, unless `no_regenerate` is `true`. The token needs `VM.Config.Cloudinit` on the VM and, in `drive`, also `VM.Config.CDROM`. To read, it uses `VM.Audit`, `Datastore.Audit` and `Sys.Audit`.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. A field of another action, `set` with nothing to change, `ssh_keys` with `no_ssh_keys`, `drive` without `storage` and `remove: true` or with both, an invalid or taken position, `regenerate` on a VM without a drive, an invalid address and a container return `2`. There is no password field, and a field the tool does not know is refused with its name: the access is by public key, so do not ask the user for a password. An unknown VM, card or storage returns `6`; an offline node or a failed task, `5`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. The VM reads the image at the next start. On a running VM, the drive may stay pending until it stops.

**Examples.**

- **See the plan:** `proxmox_guest_cloudinit_action { "vmid": 100, "action": "set", "user": "deploy", "ip": ["net0=dhcp"] }` shows each field before and after.
- **Give a fixed address:** `proxmox_guest_cloudinit_action { "vmid": 100, "action": "set", "ip": ["net0=192.168.1.20/24,gw=192.168.1.1"], "nameserver": "1.1.1.1", "dry_run": false, "confirm": true }` saves the address and the DNS and makes the image again.
- **Add the drive:** `proxmox_guest_cloudinit_action { "vmid": 100, "action": "drive", "storage": "local-lvm", "dry_run": false, "confirm": true }` makes the drive in `ide2` or in the next free position.
- **Take the drive out:** `proxmox_guest_cloudinit_action { "vmid": 100, "action": "drive", "remove": true }` shows the volume that will be deleted.
- **Make the image again:** `proxmox_guest_cloudinit_action { "vmid": 100, "action": "regenerate", "dry_run": false, "confirm": true }` puts the saved fields in the image.
- **Take the stored password out:** `proxmox_guest_cloudinit_action { "vmid": 100, "action": "set", "clear_password": true, "dry_run": false, "confirm": true }` leaves only the access by key.

### Tool `proxmox_guest_nic`

**Purpose.** Adds, changes or removes a network card of a VM or container.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `action`: `add`, `set` or `remove`; required: yes; default: none. `add` makes a card; `set` changes one; `remove` takes one out.
- `vmid`: integer; required: yes; default: none. Number of the VM or container, from 100 to 999999999.
- `nic`: string; required: no; default: none. Only with `set` and `remove`, which need it: card as shown by `proxmox_guest`, for example `net0`.
- `bridge`: string; required: no; default: none. With `add`, which needs it, and `set`: bridge as shown by `proxmox_bridges`.
- `vlan`: integer or `none`; required: no; default: none. With `add` and `set`: VLAN, from 1 to 4094. `none` takes the present one out, only with `set`.
- `firewall`: boolean; required: no; default: none. With `add` and `set`: uses the Proxmox firewall on the card.
- `model`: `virtio`, `e1000`, `rtl8139` or `vmxnet3`; required: no; default: none. With `add` and `set`, only on a VM: model of the card; on a new card, `virtio` applies.
- `ip`: string; required: no; default: none. With `add` and `set`, only on a container: `dhcp` or a fixed IPv4 with its mask; on a new card, `dhcp` applies.
- `gateway`: string; required: no; default: none. With `add` and `set`, only on a container with a fixed address: IPv4 of the router.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.dryRun`, `data.plan` and `data.steps` in the plan. In the real run of `add` and `set`, `data.plan`, `data.changed`, `data.nic` and `data.log`. In the one of `remove`, `data.plan`, `data.changed`, `data.removed` and `data.log`. In the plan of `set`, `data.plan.changes` compares each present value with the new one.

**Effects and permissions.** With `dry_run: true`, it only reads the current state. In the real run, it changes the machine in Proxmox, without creating a task, and writes the log in `~/.setupvibe/logs/`. The token needs `VM.Config.Network` on the machine, `VM.Audit` and `Sys.Audit` to read and, from Proxmox VE 8 on, `SDN.Use` on the bridge.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. `add` without `bridge` or with `nic`, `set` and `remove` without `nic`, `set` without any field, `remove` with a field of the card, a VM field on a container or the other way round and `gateway` without a fixed address return `2`. An unknown machine, card or bridge returns `6`; an offline node, `5`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. When nothing changes, `data.changed` is `false`. `set` keeps the MAC, and `ip: "dhcp"` also takes the gateway out. On a running machine, the change may cut the access to it: tell the user first.

**Examples.**

- **See the plan:** `proxmox_guest_nic { "action": "add", "vmid": 100, "bridge": "vmbr1" }` shows the position of the new card.
- **Add with a VLAN:** `proxmox_guest_nic { "action": "add", "vmid": 100, "bridge": "vmbr1", "vlan": 20, "firewall": true, "dry_run": false, "confirm": true }` puts the VM on VLAN 20.
- **Change the bridge:** `proxmox_guest_nic { "action": "set", "vmid": 100, "nic": "net0", "bridge": "vmbr1", "dry_run": false, "confirm": true }` changes the bridge and keeps the MAC.
- **Fix the address:** `proxmox_guest_nic { "connection": "casa", "action": "set", "vmid": 200, "nic": "net0", "ip": "192.168.1.50/24", "gateway": "192.168.1.1", "dry_run": false, "confirm": true }` gives the container a fixed IP.
- **Remove a card:** `proxmox_guest_nic { "action": "remove", "vmid": 100, "nic": "net1", "dry_run": false, "confirm": true }` takes the `net1` card out.

### Tool `proxmox_network`

**Purpose.** Lists the network interfaces of the nodes, the changes not applied yet and the management interface. With `iface`, it shows one interface and what uses it.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `node`: string; required: no; default: none. Only this node. With `iface`, not needed when the connection has only one.
- `type`: `eth`, `bridge`, `bond`, `vlan` or `other`; required: no; default: none. Only interfaces of this type, without `iface`. `other` is what is only read, such as Open vSwitch.
- `iface`: string; required: no; default: none. Reads this interface, with the guests, the bridge, the bond and the VLANs that use it.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Without `iface`, envelope with `data.connection`, `data.interfaces`, `data.nodes` (`node`, `pending`, `pendingKnown` and `management`) and `data.offlineNodes`. The interfaces already carry the pending values, and `pending` is the difference to the network in use, or `null`. With `iface`, `data.connection` and `data.interface`, with the same fields and `usedBy` (`guests`, `guestsNotRead`, `parent` and `vlans`).

**Effects and permissions.** Read-only. The token needs `Sys.Audit` and, to see the bridges from Proxmox VE 8 on, `SDN.Use` or `SDN.Audit` on `/sdn/zones/localnetwork`. Without them, Proxmox hides the bridges and gives no error. `VM.Audit` shows the guests that use the interface. On a local connection, `pvesh` runs as root or through a passwordless `sudo` rule.

**Refusals and limits.** `type` together with `iface` returns `2`, and a field the tool does not know is refused by name. An unknown node or interface returns `6`; an offline node, `5`; `iface` without `node` on a connection with several nodes, `2`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. With `pendingKnown` as `false`, the local connection cannot tell what is pending on another node of the cluster: do not say there is nothing.

**Examples.**

- **See the network of a node:** `proxmox_network { "node": "pve1" }` brings the interfaces and the pending changes of `pve1`.
- **See only the bridges:** `proxmox_network { "node": "pve1", "type": "bridge" }` filters by type.
- **Know what uses a bridge:** `proxmox_network { "node": "pve1", "iface": "vmbr1" }` brings the guests in `usedBy.guests`.
- **Look for pending changes:** `proxmox_network { "connection": "casa" }` brings `pending` of each node of `casa`.
- **Find the management:** `proxmox_network { "node": "pve2" }` brings in `management` the interfaces the node is reached through.

### Tool `proxmox_network_action`

**Purpose.** Creates, changes or removes a bridge, a VLAN or a bond of a node, and applies or discards the pending changes.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `node`: string; required: no; default: none. Node to change; not needed when the connection has only one.
- `action`: `create`, `set`, `remove`, `apply` or `revert`; required: yes; default: none. The first three save the change of one interface; `apply` puts what is pending in use; `revert` discards it.
- `type`: `bridge`, `vlan` or `bond`; required: no; default: none. Only in `create`, which needs it: type of the new interface.
- `name`: string; required: no; default: none. Only in `create`, which needs it: `vmbr1`, `bond1`, `vmbr0.30` or `vlan30`.
- `iface`: string; required: no; default: none. Only in `set` and `remove`, which need it: interface, as in `proxmox_network`.
- `ports`: array of string; required: no; default: none. Ports of a bridge. In `set`, they replace the present ones, and an empty list takes all out.
- `members`: array of string; required: no; default: none. Members of a bond, two or more. In `set`, they replace the present ones.
- `vlan_aware`: boolean; required: no; default: none. Whether the bridge carries the VLANs of the guests; a new one does not.
- `bond_mode`: `balance-rr`, `active-backup`, `balance-xor`, `broadcast`, `802.3ad`, `balance-tlb` or `balance-alb`; required: no; default: none. Mode of the bond; on a new one, `balance-rr` applies.
- `bond_primary`: string; required: no; default: none. Preferred member, only in `active-backup`; empty takes it out.
- `vlan_device`: string; required: no; default: none. Interface that carries a VLAN with its own name, such as `vlan30`.
- `vlan_id`: integer; required: no; default: none. Number of a VLAN with its own name, from 1 to 4094.
- `address`: string; required: no; default: none. IPv4 with its mask, such as `10.0.1.1/24`; empty takes it out.
- `gateway`: string; required: no; default: none. IPv4 gateway, one per node; empty takes it out.
- `address6`: string; required: no; default: none. IPv6 with its size, such as `fd00::1/64`; empty takes it out.
- `gateway6`: string; required: no; default: none. IPv6 gateway, one per node; empty takes it out.
- `mtu`: integer or empty text; required: no; default: none. From 1280 to 65520; empty takes it out.
- `autostart`: boolean; required: no; default: none. Whether the interface starts with the node; a new one does.
- `comment`: string; required: no; default: none. Comment of one line; empty takes it out.
- `allow_management`: boolean; required: no; default: none. Only in `set` and `apply`: accepts a change that touches the management. Send it only when the user read the warning of the plan and accepted it.
- `expect`: string; required: no; default: none. Only in `apply` and `revert`, which need it with `dry_run: false`: `pendingDigest` of the plan the user read.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** In the plan, envelope with `data.dryRun`, `data.plan` and `data.steps`. The plan of `apply` and `revert` carries `pending`, the whole difference, and `pendingDigest`. In the run of `create`, `set` and `remove`, `data.plan`, `data.changed`, `data.pending`, `data.applyCommand` and `data.log`. In the one of `apply`, `data.plan`, `data.changed`, `data.upid`, `data.exitStatus`, `data.network` and `data.log`. In the one of `revert`, `data.plan`, `data.changed` and `data.log`.

**Effects and permissions.** With `dry_run: true`, it only reads. `create`, `set` and `remove` save the change as pending: the network in use only changes with another call, of `apply`, which reloads the network of the node with everything that is pending on it, also what was changed in Proxmox. `revert` discards everything. The run writes the log in `~/.setupvibe/logs/`. The token needs `Sys.Modify` and `Sys.Audit` on `/nodes/<node>` and, from Proxmox VE 8 on, `SDN.Use` or `SDN.Audit` to see the bridges.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. These return `2` too: a field of another action or unknown, a needed field that is missing, `set` with nothing to change, `apply` and `revert` without `expect` in the run, pending changes that differ from the plan and a change of the management without `allow_management`. The management is never removed. A physical card only takes `comment`, `mtu` and `autostart`, and an interface on DHCP needs a fixed address. An unknown node or interface returns `6`; an offline node, a missing `ifupdown2` or a task that fails, `5`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. A mistake may take the node off the network: show the plan to the user before each step.

**Examples.**

- **See the plan of a bridge:** `proxmox_network_action { "action": "create", "node": "pve1", "type": "bridge", "name": "vmbr1", "address": "10.0.1.1/24" }` shows the values and saves nothing.
- **Save the bridge:** `proxmox_network_action { "action": "create", "node": "pve1", "type": "bridge", "name": "vmbr1", "address": "10.0.1.1/24", "dry_run": false, "confirm": true }` leaves the change pending.
- **Read what is left to apply:** `proxmox_network_action { "action": "apply", "node": "pve1" }` brings the difference and the `pendingDigest`.
- **Apply what was read:** `proxmox_network_action { "action": "apply", "node": "pve1", "expect": "220412f3733cc933fbe2043169d54af0af7adcff7b96819e74f9c1fd2289d9a0", "dry_run": false, "confirm": true }` reloads the network if nothing changed since the plan.
- **Take the ports of a bridge out:** `proxmox_network_action { "action": "set", "node": "pve1", "iface": "vmbr1", "ports": [], "dry_run": false, "confirm": true }` saves the bridge without a port.

### Tool `proxmox_storage_config`

**Purpose.** Lists the storages defined in Proxmox, with type, content, nodes, state and use, or details one of them and what uses it.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `storage`: string; required: no; default: none. Only this storage, with the guests and the backup jobs that use it. It does not go with the three filters below.
- `type`: `dir`, `nfs`, `cifs`, `pbs`, `lvm`, `lvmthin`, `zfspool` or `other`; required: no; default: none. Only this type. `other` holds what is only read, such as Ceph.
- `content`: `images`, `rootdir`, `iso`, `vztmpl`, `backup`, `snippets`, `import` or `none`; required: no; default: none. Only the ones that take this content.
- `node`: string; required: no; default: none. Only the ones of this node.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** In the list, envelope with `data.connection`, `data.storages`, `data.offlineNodes` and `data.nodesNotRead`. With `storage`, `data.connection` and `data.storage`, which also carries `usedBy`, with `nodes`, `guests` and `jobs`. Each storage has `fields`, with the fields of the type, and `usage`, with the use on each node. `hasPassword` and `hasEncryptionKey` only say whether the secret exists. `editable: false` marks what is only read.

**Effects and permissions.** Read-only. The token needs `Datastore.Audit` on `/storage`, `Sys.Audit` for the nodes and backup jobs and `VM.Audit` for the guests. Proxmox hides, with no error, what the token may not see, and the counts of `usedBy.nodes` only come complete with `Datastore.Allocate`. On a local connection, `pvesh` runs as root or through a passwordless `sudo` rule.

**Refusals and limits.** `type`, `content` or `node` together with `storage` returns `2`. An unknown storage or node returns `6`; an offline node in `node`, `5`; no visible storage, `7`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. The password and the encryption key never show.

**Examples.**

- **List:** `proxmox_storage_config {}` shows every defined storage.
- **Find backup destinations:** `proxmox_storage_config { "content": "backup" }` brings only the ones that take backups.
- **Filter by type:** `proxmox_storage_config { "type": "nfs" }` brings only the NFS ones.
- **See one node:** `proxmox_storage_config { "connection": "casa", "node": "pve1" }` brings the ones of the node.
- **See what uses it:** `proxmox_storage_config { "storage": "nas" }` brings the guests and backup jobs tied to it.

### Tool `proxmox_storage_action`

**Purpose.** Creates, changes or removes the definition of a storage over what already exists. It takes no password.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `action`: `create`, `set` or `remove`; required: yes; default: none. `create` defines a storage; `set` changes it, or turns it on or off; `remove` takes only the definition out.
- `storage`: string; required: yes; default: none. Name of the storage: a new one in `create`, or as in `proxmox_storage_config`.
- `type`: `dir`, `nfs`, `cifs`, `pbs`, `lvm`, `lvmthin` or `zfspool`; required: no; default: none. Only in `create`, which needs it. A `pbs`, and a `cifs` with `username`, need a password and are refused.
- `path`: string; required: no; default: none. Only in `create`: absolute path of the folder of a `dir`.
- `server`: string; required: no; default: none. Only in `create`: address or name of the server of an `nfs` or `cifs`.
- `export`: string; required: no; default: none. Only in `create`: path exported by the server of an `nfs`.
- `share`: string; required: no; default: none. Only in `create`: share of a `cifs`.
- `datastore`: string; required: no; default: none. Only in `create`: datastore of a `pbs`, which this tool does not create.
- `vgname`: string; required: no; default: none. Only in `create`: volume group of an `lvm` or `lvmthin`, which must already exist.
- `thinpool`: string; required: no; default: none. Only in `create`: thin pool of an `lvmthin`, which must already exist.
- `pool`: string; required: no; default: none. Only in `create`: pool or dataset of a `zfspool`, which must already exist.
- `content`: array of `images`, `rootdir`, `iso`, `vztmpl`, `backup`, `snippets`, `import` or `none`; required: no; default: none. What it takes. In `set`, it replaces the present one; in `create`, each type has its default.
- `nodes`: array of string; required: no; default: none. Only these nodes; an empty list is all of them.
- `enabled`: boolean; required: no; default: none. Whether it is on; a new one is.
- `mount_options`: string; required: no; default: none. Mount options of an `nfs` or `cifs`, without a password; empty takes them out.
- `username`: string; required: no; default: none. Only useful in `set`: user of a `pbs`, or of a `cifs` that already has one; the saved password stays.
- `domain`: string; required: no; default: none. Domain of the user of a `cifs`; empty takes it out.
- `smb_version`: `default`, `2.0`, `2.1`, `3`, `3.0` or `3.11`; required: no; default: none. Version of the SMB protocol of a `cifs`.
- `namespace`: string; required: no; default: none. Namespace of the datastore of a `pbs`; empty takes it out.
- `fingerprint`: string; required: no; default: none. SHA-256 fingerprint of the certificate of a `pbs`; empty takes it out.
- `prune_backups`: string; required: no; default: none. Backups to keep, such as `keep-last=3,keep-daily=7`, or `keep-all=1`; empty takes it out.
- `force`: boolean; required: no; default: none. Only in `set`: turns it off, or takes it from a node, with running guests that have disks in it. Send it only when the user read the warning of the plan and accepted it.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** In the plan, envelope with `data.dryRun`, `data.plan` and `data.steps`. In the run, `data.plan`, `data.changed` and `data.log`, and, in `remove`, `data.removed`. The plan of `set` carries `changes`, `needsForce` and `warning`; the one of `remove`, the storage and what uses it.

**Effects and permissions.** With `dry_run: true`, it only reads. The run changes the definition at once, with no task in Proxmox, and writes the log in `~/.setupvibe/logs/`. Nothing is formatted, and `remove` leaves the data where it is. The token needs `Datastore.Allocate` on `/storage`, besides `Datastore.Audit`, `Sys.Audit` and `VM.Audit` to read: without `VM.Audit`, the protection of the guests with disks in it does not see them.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. These return `2` too: a field of another action or unknown, a needed field that is missing, `set` with nothing to change, content the type does not take, a repeated name, a password in any field, a `pbs` and a `cifs` with a user in `create`, a read-only type, `remove` with disks of guests and a `set` that needs `force`. A person creates the ones with a password in the CLI, the TUI or the web, where the password is also changed: do not ask for the password in the conversation. `local` is never removed, turned off or limited to some nodes. An unknown storage or node returns `6`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See the plan of a NAS:** `proxmox_storage_action { "action": "create", "storage": "nas", "type": "nfs", "server": "10.0.0.5", "export": "/volume1/pve", "content": ["backup", "iso"] }` shows the fields and saves nothing.
- **Create the NAS:** `proxmox_storage_action { "action": "create", "storage": "nas", "type": "nfs", "server": "10.0.0.5", "export": "/volume1/pve", "content": ["backup", "iso"], "dry_run": false, "confirm": true }` creates the definition.
- **Limit it to one node:** `proxmox_storage_action { "action": "set", "storage": "nas", "nodes": ["pve1"] }` shows the plan and the affected guests.
- **Turn it off:** `proxmox_storage_action { "action": "set", "storage": "nas", "enabled": false, "dry_run": false, "confirm": true }` turns it off, if no running guest uses it.
- **Remove the definition:** `proxmox_storage_action { "action": "remove", "storage": "nas", "dry_run": false, "confirm": true }` takes the definition out and leaves the data.

### Tool `proxmox_access`

**Purpose.** Reads the users, groups, roles, API tokens, permissions and realms of Proxmox, or what is in effect for someone on a path. It never has a secret.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `resource`: `users`, `groups`, `roles`, `tokens`, `acl`, `permissions` or `realms`; required: yes; default: none. What to read: `acl` has the permissions as they were given, and `permissions`, what is in effect.
- `id`: string; required: no; default: none. Only in `users` and `roles`: reads this user, `user@realm`, or this role, with its permissions.
- `path`: string; required: no; default: none. Only in `acl` and `permissions`: only this path, such as `/vms/100`.
- `subject`: string; required: no; default: none. Only in `acl` and `permissions`: `user@realm`, `user@realm!token` or, in `acl`, `@group`. Without it, `permissions` has the access of the connection.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.connection` and the list asked for: `users`, `groups`, `roles` (with `privileges`), `tokens`, `acl`, `paths` (in `permissions`, with `subject`) or `realms`. With `id`, `data.user` or `data.role`. `self` marks what is of the access of the connection. `complete: false` says that Proxmox may have hidden what the token cannot see.

**Effects and permissions.** Read-only. To see everything, the token needs `Sys.Audit` on `/access`, which also applies on `/access/groups` when it propagates. The roles and the access of the connection itself need no privilege. On a local connection, `pvesh` runs as root or through a passwordless `sudo` rule.

**Refusals and limits.** A field the `resource` does not take returns `2`, and so does a group in `permissions`. An unknown user or role in `id` returns `6`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See the users:** `proxmox_access { "resource": "users" }` has groups, state and expiration.
- **See one user:** `proxmox_access { "resource": "users", "id": "ana@pve" }` also has tokens and permissions.
- **List the privileges:** `proxmox_access { "resource": "roles", "connection": "casa" }` has the roles and the privileges the server knows.
- **See who was given a machine:** `proxmox_access { "resource": "acl", "path": "/vms/100" }` has the permissions given on this path.
- **Check what is in effect:** `proxmox_access { "resource": "permissions", "subject": "ana@pve", "path": "/vms/100" }` adds up groups, roles and paths.

### Tool `proxmox_access_action`

**Purpose.** Creates, changes or removes users, groups, roles and tokens, and gives or takes permissions. It takes no password or secret and does not create a token.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `resource`: `user`, `group`, `role`, `token` or `acl`; required: yes; default: none. What to change; `acl` is the permissions.
- `action`: `create`, `set`, `remove`, `grant` or `revoke`; required: yes; default: none. `create`, `set` and `remove` are of `user`, `group` and `role`; `token` takes `set` and `remove`; `acl`, `grant` and `revoke`.
- `user`: string; required: no; default: none. User `user@realm`: the one of `user` and `token`, or who has the permission in `acl`.
- `group`: string; required: no; default: none. Group: the one of `group`, or who has the permission in `acl`.
- `role`: string; required: no; default: none. Role: the one of `role`, or the one `acl` gives or takes.
- `token`: string; required: no; default: none. In `token`, only the name, the part after the `!`; in `acl`, `user@realm!token`. Never the secret.
- `path`: string; required: no; default: none. Only in `acl`: path of the permission, such as `/vms/100`.
- `email`: string; required: no; default: none. Only in `user`: e-mail address; empty takes it out.
- `firstname`: string; required: no; default: none. Only in `user`: first name; empty takes it out.
- `lastname`: string; required: no; default: none. Only in `user`: last name; empty takes it out.
- `comment`: string; required: no; default: none. In `user`, `group` and `token`: comment, without a password; empty takes it out.
- `groups`: array of string; required: no; default: none. Only in `user`: its groups. In `set`, it replaces the present ones, and an empty list takes it out of all.
- `expire`: string; required: no; default: none. In `user` and `token`: date it stops working, `YYYY-MM-DD` in UTC, or `never`.
- `enabled`: boolean; required: no; default: none. Only in `user`: whether it is on; a new one is.
- `privs`: array of string; required: no; default: none. Only in `role`: its privileges. `create` needs it; in `set`, it replaces all the present ones.
- `add_privs`: array of string; required: no; default: none. Only in `set` of `role`: privileges to add.
- `remove_privs`: array of string; required: no; default: none. Only in `set` of `role`: privileges to take out.
- `privsep`: boolean; required: no; default: none. Only in `token`: `true` leaves only what is given to the token; `false`, everything the user can do.
- `propagate`: boolean; required: no; default: none. Only in `grant`: whether it also goes below the path; without it, it does.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** In the plan, envelope with `data.dryRun`, `data.plan` and `data.steps`. In the run, `data.plan`, `data.changed` and `data.log` and, in `remove`, `data.removed`. `needsAllowSelf: true` in the plan says that the change may take the access of SetupVibe to the server away.

**Effects and permissions.** With `dry_run: true`, it only reads. The run changes Proxmox at once, without creating a task, and writes the log in `~/.setupvibe/logs/`. The token needs `User.Modify` on `/access/groups` for users and tokens, and `Realm.AllocateUser` on `/access/realm/<realm>` to create or remove a user; `Group.Allocate` on `/access/groups` for groups; `Sys.Modify` on `/access` for roles; and `Permissions.Modify` on the path for permissions. A token left with every privilege of its user also needs `Realm.AllocateUser` on the realm and `Permissions.Modify` on `/`. On a local connection, `pvesh` runs as root or through a passwordless `sudo` rule.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. These return `2` too: a password or a secret in any field, `create` of `token`, a field of another action, a needed field that is missing, `set` with nothing to change, a role of Proxmox, a role in use, and removing or turning off `root@pam` or the user of the connection, and removing its token. The tool shows the plan of a change with `needsAllowSelf`, but never runs it. A person does that, creates tokens and creates users with a password in the CLI, the TUI or the web: do not ask for the password or the secret in the conversation. An unknown name returns `6`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See the plan of a user:** `proxmox_access_action { "resource": "user", "action": "create", "user": "ana@pve", "groups": ["ops"] }` shows the fields, without creating.
- **Create a role:** `proxmox_access_action { "resource": "role", "action": "create", "role": "Operador", "privs": ["VM.Audit", "VM.PowerMgmt"], "dry_run": false, "confirm": true }` creates the role.
- **Give a permission:** `proxmox_access_action { "resource": "acl", "action": "grant", "path": "/vms/100", "role": "Operador", "user": "ana@pve", "dry_run": false, "confirm": true }` opens only machine 100.
- **Turn a user off:** `proxmox_access_action { "resource": "user", "action": "set", "user": "ana@pve", "enabled": false, "dry_run": false, "confirm": true }` turns its tokens off too.
- **See what goes with a token:** `proxmox_access_action { "resource": "token", "action": "remove", "user": "ana@pve", "token": "painel" }` shows the permissions of the token.

### Tool `proxmox_firewall`

**Purpose.** Reads the firewall of Proxmox, of the datacenter, of a node or of a machine: state and policies, rules, groups, aliases, IP sets, macros or log.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `resource`: `summary`, `rules`, `groups`, `aliases`, `ipsets`, `macros` or `log`; required: yes; default: none. What to read: `summary` has the state and the policies, and `macros`, the services a rule can name.
- `name`: string; required: no; default: none. Only in `groups` and `ipsets`: reads this group, with its rules, or this IP set, with its entries.
- `node`: string; required: no; default: none. Only in `summary`, `rules` and `log`: the firewall of this node.
- `guest`: integer; required: no; default: none. Only in `summary`, `rules`, `aliases`, `ipsets` and `log`: the firewall of the machine with this number.
- `group`: string; required: no; default: none. Only in `rules`: the rules of this security group.
- `lines`: integer from 1 to 999999; required: no; default: none. Only in `log`: how many of the last lines. Without it, 50.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.connection` and what was asked for: `firewall`, `level` with `rules` and `digest`, `groups` with `notRead`, `aliases`, `ipsets`, `macros` or `level` with `lines`. With `name`, `data.group` or `data.ipset`. In `firewall`, `effective: false` says that the rules are not in effect, and `management`, whether a rule surely accepts port 8006. `pos` identifies the rule.

**Effects and permissions.** Read-only. The token needs `Sys.Audit` on `/`, for the datacenter and the groups, `Sys.Audit` on `/nodes/<node>`, for a node, or `VM.Audit` on `/vms/<vmid>`, for a machine. The log needs `Sys.Syslog` on the node or `VM.Console` on the machine. The macros need no privilege. On a local connection, `pvesh` runs as root or through a passwordless `sudo` rule.

**Refusals and limits.** A field the `resource` does not take, more than one level or `log` without `node` and `guest` returns `2`. A node has no aliases or IP sets. An unknown name, node or machine returns `6`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See the state of the datacenter:** `proxmox_firewall { "resource": "summary" }` says whether the firewall is on and whether the management is covered.
- **See the rules of a machine:** `proxmox_firewall { "resource": "rules", "guest": 100 }` has the rules in order and the `digest`.
- **See a group:** `proxmox_firewall { "resource": "groups", "name": "web" }` has the rules of the group and where it is used.
- **See an IP set:** `proxmox_firewall { "resource": "ipsets", "name": "gerencia", "connection": "casa" }` has the addresses.
- **Read the log of a node:** `proxmox_firewall { "resource": "log", "node": "pve1", "lines": 100 }` has the last 100 lines.

### Tool `proxmox_firewall_action`

**Purpose.** Creates, changes, moves or removes rules, changes security groups, aliases and IP sets, and turns a firewall on or off.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `resource`: `rule`, `group`, `alias`, `ipset`, `ipset_entry` or `options`; required: yes; default: none. What to change: `group` is a security group, and `ipset_entry`, an address in an IP set.
- `action`: `add`, `create`, `set`, `move`, `remove` or `delete`; required: yes; default: none. `rule` takes `add`, `set`, `move` and `remove`; `group` and `alias`, `create`, `set` and `remove`; `ipset`, `create` and `remove`; `ipset_entry`, `add` and `delete`; `options`, `set`.
- `node`: string; required: no; default: none. In `rule` and `options`: the firewall of this node, instead of the datacenter.
- `guest`: integer; required: no; default: none. In everything but `group`: the firewall of the machine with this number.
- `group`: string; required: no; default: none. In `group`, its name; in `rule`, changes the rules of this group.
- `pos`: integer from 0 to 999999; required: no; default: none. Only in `rule`: the position of the rule, as in `proxmox_firewall`. In `add`, where the new one enters; without it, first.
- `to`: integer from 0 to 999999; required: no; default: none. Only in `move` of `rule`: the final position.
- `expect`: string; required: no; default: none. Only in `set`, `move` and `remove` of `rule`: the `digest` of the list, from the plan or from `proxmox_firewall`. Always send it: the change is refused if the list is another one.
- `direction`: `in` or `out`; required: no; default: none. Only in `rule`: what comes in or what goes out.
- `rule_action`: `ACCEPT`, `DROP` or `REJECT`; required: no; default: none. Only in `rule`: what to do with the traffic.
- `use_group`: string; required: no; default: none. Only in `rule`: uses the rules of this group, instead of `direction` and `rule_action`.
- `macro`: string; required: no; default: none. Only in `rule`: service Proxmox knows, such as `SSH`. In `set`, an empty text takes the field out, as in the next ones.
- `proto`: string; required: no; default: none. Only in `rule`: protocol, such as `tcp` or `udp`.
- `source`: string; required: no; default: none. Only in `rule`: where it comes from, by address, network, range, list, `+name` of an IP set or name of an alias. Without it, anywhere.
- `dest`: string; required: no; default: none. Only in `rule`: where it goes to, in the same forms.
- `sport`: string; required: no; default: none. Only in `rule`: source port.
- `dport`: string; required: no; default: none. Only in `rule`: destination port, range `8000:8100` or list. Needs `proto`.
- `iface`: string; required: no; default: none. Only in `rule`: interface of the node or card of the machine, such as `net0`. Not in the rules of a group.
- `log`: `emerg`, `alert`, `crit`, `err`, `warning`, `notice`, `info`, `debug`, `nolog` or empty; required: no; default: none. Only in `rule`: log level.
- `comment`: string; required: no; default: none. In everything but `options`: comment; in `set`, empty takes it out.
- `enabled`: boolean; required: no; default: none. In `rule` and `options`: whether it is on; a new rule is.
- `name`: string; required: no; default: none. In `alias`, `ipset` and `ipset_entry`: name of the alias or of the IP set.
- `cidr`: string; required: no; default: none. In `alias`, the address or network; in `ipset_entry`, also the name of an alias.
- `rename`: string; required: no; default: none. Only in `set` of `group`: the new name. The rules that use it follow.
- `nomatch`: boolean; required: no; default: none. Only in `add` of `ipset_entry`: leaves this address out, inside a larger network of the IP set.
- `force`: boolean; required: no; default: none. Only in `remove` of `ipset`: removes its entries too.
- `policy_in`: `ACCEPT`, `DROP` or `REJECT`; required: no; default: none. Only in `options`, except on a node: what to do with what comes in and no rule decides.
- `policy_out`: `ACCEPT`, `DROP` or `REJECT`; required: no; default: none. Only in `options`, except on a node: the same for what goes out.
- `dhcp`: boolean; required: no; default: none. Only in `options` with `guest`: lets the machine get its address by DHCP.
- `ipfilter`: boolean; required: no; default: none. Only in `options` with `guest`: only lets the machine use its own addresses.
- `macfilter`: boolean; required: no; default: none. Only in `options` with `guest`: only lets the machine use its own MAC address.
- `ndp`: boolean; required: no; default: none. Only in `options` with `guest`: lets the machine find its neighbors by IPv6.
- `radv`: boolean; required: no; default: none. Only in `options` with `guest`: lets the machine announce itself as an IPv6 router.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** In the plan, envelope with `data.dryRun`, `data.plan` and `data.steps`. In the run, `data.plan`, `data.changed` and `data.log`. In the rules, `data.plan.digest` is what goes in `expect`. `needsAllowLockout: true` in the plan says that the change may close port 8006.

**Effects and permissions.** With `dry_run: true`, it only reads. The run changes Proxmox at once, without creating a task, and writes the log in `~/.setupvibe/logs/`. The token needs `Sys.Modify` on `/`, for the datacenter, the groups, the aliases and the IP sets; `Sys.Modify` on `/nodes/<node>`, for a node; or `VM.Config.Network` on `/vms/<vmid>`, for a machine, and the read privileges. On a local connection, `pvesh` runs as root or through a passwordless `sudo` rule.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. These return `2` too: a field of another action, a needed field that is missing, `set` with nothing to change, a list other than `expect`, a port without a protocol, a policy on a node, and a group, an alias or an IP set in use. The tool shows the plan of a change with `needsAllowLockout`, but never runs it: an agent that closes the port cannot open it again. Create the rule that accepts 8006 first, or leave the change to a person, in the CLI, the TUI or the web. An unknown rule, name, node or machine returns `6`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See the plan of a rule:** `proxmox_firewall_action { "resource": "rule", "action": "add", "direction": "in", "rule_action": "ACCEPT", "proto": "tcp", "dport": "443", "guest": 100 }` shows the rule, without creating it.
- **Use a group in a machine:** `proxmox_firewall_action { "resource": "rule", "action": "add", "use_group": "web", "guest": 100, "dry_run": false, "confirm": true }` puts the rules of the group in machine 100.
- **Turn a rule off:** `proxmox_firewall_action { "resource": "rule", "action": "set", "pos": 2, "enabled": false, "expect": "<digest>", "dry_run": false, "confirm": true }` only goes on if the list is still the same.
- **Put a network in an IP set:** `proxmox_firewall_action { "resource": "ipset_entry", "action": "add", "name": "gerencia", "cidr": "10.0.0.0/24", "dry_run": false, "confirm": true }` applies at once in the rules that use the IP set.
- **Check before turning it on:** `proxmox_firewall_action { "resource": "options", "action": "set", "enabled": true }` says whether the management is covered.

### Tool `proxmox_cluster`

**Purpose.** Reads the cluster of Proxmox: quorum, votes and nodes, options of the datacenter, data for another node to join and the high availability, with its machines and groups.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `resource`: `status`, `options`, `join_info`, `ha_status`, `ha_resources` or `ha_groups`; required: yes; default: none. What to read: `status` has the quorum, the votes and the nodes; `options`, the options of the datacenter; `join_info`, what another node needs to join.
- `name`: integer from 100 or string; required: no; default: none. Only in `ha_resources`, with the number of the machine, and in `ha_groups`, with the name of the group: reads a single one.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.connection` and what was asked for: `cluster`, `options` with `other` and `complete`, `join`, `ha`, `resources` or `groups` with `supported`. With `name`, `data.resource` or `data.group`. `quorate: false` says that Proxmox refuses changes. In `ha_resources`, `state` is the state asked for and `status`, the present one.

**Effects and permissions.** Read-only. The token needs `Sys.Audit` on `/`, and `VM.Audit` on `/vms` to see the names of the machines. Without `Sys.Audit`, `options` comes back with `complete: false` and only part of the options. On a local connection, `pvesh` runs as root or through a passwordless `sudo` rule.

**Refusals and limits.** `name` outside `ha_resources` and `ha_groups`, or in the wrong format, returns `2`. `join_info` on a server without a cluster, a machine outside the high availability or an unknown group returns `6`. In Proxmox VE 9, `ha_groups` has `supported: false`. No password goes through this tool. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See the quorum:** `proxmox_cluster { "resource": "status" }` has the votes and the state of each node.
- **See the options of the datacenter:** `proxmox_cluster { "resource": "options", "connection": "casa" }` has the values and the defaults.
- **See the data to join:** `proxmox_cluster { "resource": "join_info" }` has the address and the fingerprint `pvecm add` uses.
- **Follow a machine:** `proxmox_cluster { "resource": "ha_resources", "name": 100 }` has the state and the node of VM 100.
- **See the groups:** `proxmox_cluster { "resource": "ha_groups" }` has the nodes, the priorities and what uses each group.

### Tool `proxmox_cluster_action`

**Purpose.** Changes the options of the datacenter, adds, changes, moves or takes out machines of the high availability and handles the groups of nodes.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `resource`: `options`, `ha_resource` or `ha_group`; required: yes; default: none. What to change: the options of the datacenter, a machine of the high availability or a group of nodes.
- `action`: `set`, `add`, `create`, `remove`, `migrate` or `relocate`; required: yes; default: none. `options` takes `set`; `ha_resource`, `add`, `set`, `remove`, `migrate` and `relocate`; `ha_group`, `create`, `set` and `remove`.
- `keyboard`: string; required: no; default: none. Only in `options`: keyboard layout of the console of the VMs, such as `pt-br`. An empty text goes back to the default, as in the next ones.
- `language`: string; required: no; default: none. Only in `options`: language of the Proxmox web interface, such as `pt_BR`.
- `console`: `html5`, `vv`, `xtermjs` or empty; required: no; default: none. Only in `options`: console the Proxmox interface opens.
- `migration_type`: `secure`, `insecure` or empty; required: no; default: none. Only in `options`: how a machine goes from one node to another; `insecure` is not encrypted.
- `migration_network`: string; required: no; default: none. Only in `options`: network of the migrations, such as `10.10.0.0/24`.
- `bwlimit`: string; required: no; default: none. Only in `options`: limits in KiB/s, such as `migration=102400,restore=51200`. They replace the present ones.
- `mac_prefix`: string; required: no; default: none. Only in `options`: start of the MAC address of new cards, such as `BC:24:11`.
- `email_from`: string; required: no; default: none. Only in `options`: address the notifications come from.
- `http_proxy`: string; required: no; default: none. Only in `options`: proxy of the downloads, `http://host:port`, without a user or a password.
- `ha_shutdown_policy`: `conditional`, `failover`, `freeze`, `migrate` or empty; required: no; default: none. Only in `options`: what the high availability does when a node is turned off.
- `description`: string; required: no; default: none. Only in `options`: notes of the datacenter, which replace the present ones.
- `max_workers`: integer from 1 to 9999 or empty; required: no; default: none. Only in `options`: how many machines a node starts, stops or moves at the same time.
- `vmid`: integer; required: no; default: none. Only in `ha_resource`, and required there: number of the VM or container.
- `group`: string; required: no; default: none. In `ha_group`, its name; in `add` and `set` of `ha_resource`, the group the machine runs in. In `set`, empty takes it out.
- `state`: `started`, `stopped`, `disabled` or `ignored`; required: no; default: none. Only in `add` and `set` of `ha_resource`: the state asked for. `stopped` and `disabled` turn the machine off. A new machine gets `started`.
- `max_restart`: integer from 0 to 999999; required: no; default: none. Only in `add` and `set` of `ha_resource`: attempts on the same node. A new machine gets 1.
- `max_relocate`: integer from 0 to 999999; required: no; default: none. Only in `add` and `set` of `ha_resource`: attempts on other nodes. A new machine gets 1.
- `comment`: string; required: no; default: none. In `ha_resource` and `ha_group`: comment; in `set`, empty takes it out.
- `target`: string; required: no; default: none. Only in `migrate` and `relocate`, and required there: node the machine goes to.
- `nodes`: array of string; required: no; default: none. Only in `ha_group`, and required in `create`: the nodes, with an optional priority, such as `pve1:2`. In `set`, they replace the present ones.
- `restricted`: boolean; required: no; default: none. Only in `ha_group`: whether the machines only run on the nodes of the group.
- `nofailback`: boolean; required: no; default: none. Only in `ha_group`: whether the machine stays where it is when the preferred node is back.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** In the plan, envelope with `data.dryRun`, `data.plan` and `data.steps`. In the run, `data.plan`, `data.changed` and `data.log`. In `migrate` and `relocate`, also `data.comigrated`, with the machines that go along, and `data.blocking`.

**Effects and permissions.** With `dry_run: true`, it only reads. The run changes Proxmox without creating a task and writes the log in `~/.setupvibe/logs/`. The token needs `Sys.Modify` on `/`, for the options, or `Sys.Console` on `/`, for the high availability, besides `Sys.Audit` on `/` and `VM.Audit` on `/vms`. `migrate` and `relocate` only enter the queue: follow them with `proxmox_cluster`. On a local connection, `pvesh` runs as root or through a passwordless `sudo` rule.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. These return `2` too: a field of another action, a needed field that is missing, `set` with nothing to change, `http_proxy` with a user and password, a group in use, a target outside the restricted group and a group on Proxmox VE 9. Creating a cluster, joining one and removing a node are for a person, on the node, as root: the tool refuses and shows the `pvecm create`, the `pvecm add` or the `pvecm delnode`. No password goes through this tool. An unknown machine, group or node returns `6`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See the plan of watching a machine:** `proxmox_cluster_action { "resource": "ha_resource", "action": "add", "vmid": 100, "group": "principal" }` shows the warnings, without changing anything.
- **Migrate a machine:** `proxmox_cluster_action { "resource": "ha_resource", "action": "migrate", "vmid": 100, "target": "pve2", "dry_run": false, "confirm": true }` queues the move.
- **Get out of the error:** `proxmox_cluster_action { "resource": "ha_resource", "action": "set", "vmid": 100, "state": "disabled", "dry_run": false, "confirm": true }` is the first step before asking for `started` again.
- **Create a group:** `proxmox_cluster_action { "resource": "ha_group", "action": "create", "group": "principal", "nodes": ["pve1:2", "pve2:1"], "dry_run": false, "confirm": true }` prefers pve1.
- **Change the migration network:** `proxmox_cluster_action { "resource": "options", "action": "set", "migration_network": "10.10.0.0/24" }` shows the present value and the new one.

### Tool `proxmox_files`

**Purpose.** Lists the images of the storages, with the disk images that become templates, the storages that receive files and the cloud-init files, with the VMs that use each one.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `resource`: `images`, `targets` or `snippets`; required: yes; default: none. What to read: the images, the storages that receive files or the cloud-init files.
- `kind`: `iso`, `template` or `disk`; required: no; default: none. Only in `images`: only the ISOs, only the container templates or only the disk images.
- `storage`: string; required: no; default: none. Only in `images` and `snippets`: only this storage.
- `node`: string; required: no; default: none. Only this node.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.connection` and the list. `images` carries `data.images`: `volume`, `name`, `kind`, `storage`, `node`, `sizeBytes` and `format`. `targets` carries `data.targets`: `node`, `storage`, `type`, `contents`, `folderBased`, `active`, `availableBytes` and `totalBytes`, with `data.offlineNodes` and `data.nodesNotRead`. `snippets` carries `data.snippets`: `volume`, `name`, `storage`, `node`, `sizeBytes` and `usedBy`, with `data.offlineNodes` and `data.unchecked`.

**Effects and permissions.** Read-only. The token needs `Datastore.Audit` and `Sys.Audit`. To see the cloud-init files, it also needs `Datastore.Allocate` on the storage, and without it the list comes empty, with no error. To know who uses each one, it uses `VM.Audit`. On a local connection, `pvesh` runs as root or through a passwordless `sudo` rule.

**Refusals and limits.** A field the `resource` does not take and a storage that does not take the requested kind return `2`. An unknown node or storage returns `6`; an offline node or inactive storage, `5`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. Only a storage with `folderBased` as `true` receives a file of the machine of SetupVibe. The content of a cloud-init file is not read here, because it can have passwords: a person sees it with `proxmox snippet show`.

**Examples.**

- **See where a file fits:** `proxmox_files { "resource": "targets", "node": "pve1" }` brings the free space and what each storage takes.
- **Find a disk image:** `proxmox_files { "resource": "images", "kind": "disk" }` brings the images that become templates.
- **See every image of a storage:** `proxmox_files { "resource": "images", "storage": "local" }` brings the ISOs, templates and disks of `local`.
- **See the cloud-init files:** `proxmox_files { "resource": "snippets" }` brings each file and the VMs that use it.
- **Choose the server:** `proxmox_files { "connection": "casa", "resource": "snippets", "node": "pve1" }` reads `pve1` of `casa`.

### Tool `proxmox_files_action`

**Purpose.** Sends, downloads or deletes an image, creates a VM template from a disk image, saves or deletes a cloud-init file and chooses the own files of a VM.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `resource`: `image`, `template`, `snippet` or `cloudinit`; required: yes; default: none. What to change: an image, a template, a cloud-init file or the files a VM uses.
- `action`: `upload`, `download`, `create`, `write`, `remove` or `set`; required: yes; default: none. `image` takes `upload`, `download` and `remove`; `template`, `create`; `snippet`, `write` and `remove`; `cloudinit`, `set`.
- `path`: string; required: no; default: none. Only in `upload` and `write`, and required there: whole path of the file on the machine where SetupVibe runs. The content is never sent here.
- `url`: string; required: no; default: none. Only in `download`, and required there: `http://` or `https://` address, without a user or a password.
- `volume`: string; required: no; default: none. Only in `create` and `remove`, and required there: the volume of the image or of the file, as shown by `proxmox_files`.
- `name`: string; required: no; default: none. In `create`, which needs it, name of the template. In `write`, which needs it, name of the file, ending in `.yaml`, `.yml` or `.json`.
- `node`: string; required: no; default: none. Node of the storage. Required in `upload` and `download`; in `create` and `remove`, only when more than one node has the volume.
- `storage`: string; required: no; default: none. Required in `upload`, `download` and `write`, as the storage that receives the file, and in `create`, as the one of the disk of the template.
- `filename`: string; required: no; default: none. Only in `upload` and `download`: name on the storage, with the extension; without it, the one of the path or of the address applies.
- `kind`: `iso`, `template` or `disk`; required: no; default: none. Only in `upload` and `download`: kind of image; without it, the one of the extension applies. An `.img` is an ISO, unless you send `disk`.
- `checksum`: string; required: no; default: none. Only in `upload` and `download`: checksum the file must have, together with `checksum_algorithm`.
- `checksum_algorithm`: `md5`, `sha1`, `sha224`, `sha256`, `sha384` or `sha512`; required: no; default: none. Only in `upload` and `download`: algorithm of the checksum.
- `timeout`: integer; required: no; default: none. Only in `upload`, `download` and `create`: seconds to wait for Proxmox, from 1 to 99999. Without it, 1800 apply in the upload and the download and 600 in the template.
- `vmid`: integer; required: no; default: none. In `set`, which needs it, number of the VM. In `create`, ID of the template; without it, the next free one applies.
- `memory`: integer; required: no; default: none. Only in `create`: memory in MiB; without it, 2048.
- `cores`: integer; required: no; default: none. Only in `create`: CPU cores; without it, 2.
- `bridge`: string; required: no; default: none. Only in `create`: bridge of the network card; without it, `vmbr0`.
- `disk_size`: integer; required: no; default: none. Only in `create`: size of the disk in GiB, which only grows; without it, the one of the image applies.
- `no_agent`: boolean; required: no; default: none. Only in `create`: leaves the QEMU guest agent off.
- `no_template`: boolean; required: no; default: none. Only in `create`: leaves it as an ordinary VM, without converting it into a template.
- `custom_user`: string; required: no; default: none. Only in `set`: file with the `user` part, such as `local:snippets/base-user.yaml`. It replaces the user, the password and the keys. An empty text takes the file out, as in the next ones.
- `custom_network`: string; required: no; default: none. Only in `set`: file with the `network` part. It replaces the addresses and the DNS.
- `custom_meta`: string; required: no; default: none. Only in `set`: file with the `meta` part, the identification of the machine.
- `custom_vendor`: string; required: no; default: none. Only in `set`: file with the `vendor` part, which adds to what the others configure.
- `no_regenerate`: boolean; required: no; default: none. Only in `set`: saves without making the cloud-init image again.
- `confirm_name`: string; required: no; default: none. Only in the `remove` of `image`: the volume again, typed by the user.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** In the plan, envelope with `data.dryRun`, `data.plan` and `data.steps`. In the run, `data.plan`, `data.changed` and `data.log`, with `data.volume` on the images and the files and `data.upid` and `data.exitStatus` when there was a task. `create` carries `data.vmid`, `data.template`, `data.steps`, with the state of each step, and `data.failure`, with what to run to finish or delete when a step fails. `set` carries `data.regenerated` and `data.cloudInit`. The plan of `write` has the size and the path, never the content.

**Effects and permissions.** With `dry_run: true`, it only reads. The run changes Proxmox and writes the log in `~/.setupvibe/logs/`. On the storage, the token needs `Datastore.AllocateTemplate` to send and download, with `Sys.AccessNetwork` on the node to download, and `Datastore.Allocate` to delete. `create` needs `VM.Allocate`, `VM.Config.*`, `Datastore.AllocateSpace` and `SDN.Use`. `set` needs `VM.Config.Cloudinit` and `Datastore.AllocateSpace`. `write` only works on a local connection, on the node itself, as root or through a passwordless `sudo` rule.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. These return `2` too: an action the `resource` does not take, a field of another action, a needed field that is missing, a `path` that is not a whole path, `set` without any file, `write` with a token and the `remove` of an image without `confirm_name` equal to the volume. The tool does not replace a file that exists, does not delete a cloud-init file in use and does not reveal passwords: the refusal sends a person to the CLI, the TUI or the web. There is no field for the content, so do not ask the user to paste it in the conversation. A failure in the middle of `create` leaves the VM made and returns `5`: do not repeat it, follow `data.failure`. An unknown volume, node, storage or VM returns `6`; an offline node, inactive storage, a task with an error or a timeout, `5`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See the plan of an upload:** `proxmox_files_action { "resource": "image", "action": "upload", "path": "/home/ana/debian-13.iso", "node": "pve1", "storage": "local" }` checks the free space and whether the file exists.
- **Download a cloud image:** `proxmox_files_action { "resource": "image", "action": "download", "url": "https://cloud.debian.org/images/cloud/trixie/latest/debian-13-genericcloud-amd64.qcow2", "node": "pve1", "storage": "local", "dry_run": false, "confirm": true }` keeps the image in `local`.
- **Create the template:** `proxmox_files_action { "resource": "template", "action": "create", "volume": "local:import/debian-13-genericcloud-amd64.qcow2", "name": "debian-13", "storage": "local-lvm", "vmid": 9000, "disk_size": 20, "dry_run": false, "confirm": true }` creates the template `9000`.
- **Save a cloud-init file:** `proxmox_files_action { "resource": "snippet", "action": "write", "name": "base-user.yaml", "path": "/root/base-user.yaml", "storage": "local", "dry_run": false, "confirm": true }` copies the file on the local connection.
- **Use the file on a VM:** `proxmox_files_action { "resource": "cloudinit", "action": "set", "vmid": 110, "custom_user": "local:snippets/base-user.yaml" }` shows the plan, with the warning that the user and the keys are replaced.

### Tool `proxmox_disks`

**Purpose.** Reads the physical disks of the nodes, one disk with its SMART, the pools over them or one pool.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `resource`: `disks`, `disk`, `pools` or `pool`; required: yes; default: none. What to read: the disks, one disk with its SMART, the pools or one pool.
- `node`: string; required: no; default: none. Only this node. In `disk`, needed when the connection has more than one, because the same path is another disk on each node. In `pool`, when more than one node has the name.
- `unused`: boolean; required: no; default: none. Only in `disks`: only the disks without any use, which a new pool takes.
- `disk`: string; required: no; default: none. Only in `disk`, and required there: path of the whole disk, such as `/dev/sdb`.
- `kind`: `lvm`, `lvmthin`, `zfs` or `directory`; required: no; default: none. Only in `pools` and `pool`: kind of the pool.
- `name`: string; required: no; default: none. Only in `pool`, and required there: name of the pool.
- `volume_group`: string; required: no; default: none. Only in `pool`: volume group of an LVM-thin pool, needed when two groups have one with the name.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.connection` and what was read. `disks` carries `data.disks`, `data.offlineNodes`, `data.nodesNotRead` and `data.healthNotRead`, the nodes where SMART took too long. In each disk, `unused: true` tells that a new pool takes it, `system: true`, that it is of the system, `wearoutUsedPercent`, the life already used, and `attention`, what is wrong. `disk` carries `data.disk`, with `smart`. `pools` carries `data.pools` and `data.notes`. `pool` carries `data.pool`, with `zfs` in a ZFS pool, and `data.notes`.

**Effects and permissions.** Read-only. The token needs `Sys.Audit` on `/`. To see the storages over each pool, it uses `Datastore.Audit` on `/storage`. On a local connection, `pvesh` runs as root or through a passwordless `sudo` rule.

**Refusals and limits.** A field the `resource` does not take, a needed field that is missing, a partition in the place of the disk and a repeated pool name return `2`. An unknown disk, pool or node returns `6`; an offline node, `5`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`. The `/dev/sdX` path may be of another disk after a restart: identify each one by its serial number.

**Examples.**

- **See the free disks:** `proxmox_disks { "resource": "disks", "node": "pve1", "unused": true }` brings the ones a new pool takes.
- **Check the health of a disk:** `proxmox_disks { "resource": "disk", "disk": "/dev/sdb", "node": "pve1" }` brings the partitions and the SMART.
- **See the pools:** `proxmox_disks { "resource": "pools" }` brings the pools of every node and the storages over each one.
- **See the state of a ZFS pool:** `proxmox_disks { "resource": "pool", "name": "tank", "kind": "zfs" }` brings the state and the errors of each disk.
- **Choose the server:** `proxmox_disks { "connection": "casa", "resource": "disks" }` reads the disks of `casa`.

### Tool `proxmox_disks_action`

**Purpose.** Writes a GPT table on an unused disk or creates an LVM group, an LVM-thin pool, a ZFS pool or a directory on unused disks.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `resource`: `disk` or `pool`; required: yes; default: none. What to prepare: a disk or a pool over disks.
- `action`: `init` or `create`; required: yes; default: none. `disk` takes `init`, and `pool`, `create`.
- `node`: string; required: no; default: none. Node of the disk. Needed when the connection has more than one.
- `disk`: string; required: no; default: none. Only in `init`, and required there: path of the whole disk, as shown by `proxmox_disks`.
- `name`: string; required: no; default: none. Only in `create`, and required there: name of the pool and of its storage. It starts with a letter.
- `kind`: `lvm`, `lvmthin`, `zfs` or `directory`; required: no; default: none. Only in `create`, and required there: kind of the pool.
- `device`: array; required: no; default: none. Only in `create`, and required there: paths of whole disks without use. Only `zfs` takes more than one.
- `no_storage`: boolean; required: no; default: none. Only in `create`: does not register a storage of Proxmox over the pool.
- `raid`: `single`, `mirror`, `raid10`, `raidz`, `raidz2` or `raidz3`; required: no; default: none. Only in `create` with `zfs`: how it uses the disks. With one disk, `single` applies; with two or more, it has to be chosen.
- `ashift`: integer; required: no; default: none. Only in `create` with `zfs`: sector size, as a power of 2, from 9 to 16; without it, 12.
- `compression`: `on`, `off`, `lz4`, `zstd`, `gzip`, `lzjb` or `zle`; required: no; default: none. Only in `create` with `zfs`: compression; without it, `on`.
- `filesystem`: `ext4` or `xfs`; required: no; default: none. Only in `create` with `directory`: file system; without it, `ext4`.
- `expect_serial`: string or array; required: no; default: none. The `expectSerial` of the plan the user reviewed: the serial number of the disk or, in `create`, the list in the order of `device`. Leave it out only when the plan has `null`.
- `timeout`: integer; required: no; default: none. Seconds to wait for the Proxmox task, from 1 to 99999; without it, 600.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** In the plan, envelope with `data.dryRun`, `data.plan` and `data.steps`. The plan has the disk or the disks, with model, serial and size, and `expectSerial`. In `create`, it also has `estimatedBytes`, the estimated usable capacity of a ZFS pool, and `mountPoint`, in a directory. In the run, `data.plan`, `data.changed`, `data.upid`, `data.exitStatus` and `data.log`.

**Effects and permissions.** With `dry_run: true`, it only reads. The run formats the chosen disks and writes the log in `~/.setupvibe/logs/`. The token needs `Sys.Modify` on `/` and, to register the storage, `Datastore.Allocate` on `/storage`. With `VM.Audit` on `/vms`, it checks whether a disk was given whole to a machine.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. These return `2` too: a disk of the system or in use, an invalid name or one already used, too few disks for the level, a field of the other action, a needed field that is missing and a serial number other than the expected one. The tool wipes no disk, removes no pool and does not take `confirm_name`, `cleanup_disks`, `cleanup_config` or `force`: the refusal sends a person to the CLI, the TUI or the web, because the data do not come back. Show the user the model, the serial and the size of each disk, not only the path. An unknown disk or node returns `6`; an offline node, a task with an error or a timeout, `5`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See the plan of a mirror:** `proxmox_disks_action { "resource": "pool", "action": "create", "name": "tank", "kind": "zfs", "device": ["/dev/sdb", "/dev/sdc"], "raid": "mirror", "node": "pve1" }` brings the disks, the capacity and `expectSerial`.
- **Create the mirror:** `proxmox_disks_action { "resource": "pool", "action": "create", "name": "tank", "kind": "zfs", "device": ["/dev/sdb", "/dev/sdc"], "raid": "mirror", "node": "pve1", "expect_serial": ["WD-WCC7K1111111", "WD-WCC7K2222222"], "dry_run": false, "confirm": true }` only creates it if the serials are the ones of the plan.
- **Plan a directory for backups:** `proxmox_disks_action { "resource": "pool", "action": "create", "name": "backups", "kind": "directory", "device": ["/dev/nvme0n1"], "filesystem": "xfs", "node": "pve1" }` shows the path where it will be mounted.
- **Plan a GPT:** `proxmox_disks_action { "resource": "disk", "action": "init", "disk": "/dev/sdb", "node": "pve1" }` shows the disk. A new pool does not need this.
- **Plan an LVM group without a storage:** `proxmox_disks_action { "resource": "pool", "action": "create", "name": "vmdata", "kind": "lvm", "device": ["/dev/sdc"], "no_storage": true, "node": "pve1" }` creates only the group.

### Tool `proxmox_node`

**Purpose.** Reads a node: state, services, updates, DNS, time, certificates, system log and tasks.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `resource`: `status`, `services`, `updates`, `changelog`, `plan`, `dns`, `time`, `certificates`, `log`, `tasks` or `task`; required: yes; default: none. What to read. `changelog` is the notes of a package, and `plan`, the guide for a person to install the updates.
- `node`: string; required: no; default: none. Name of the node. Needed, except in `task`, whose `upid` already has it.
- `package`: string; required: no; default: none. Only in `changelog`, and required there: name of a package with an update.
- `upid`: string; required: no; default: none. Only in `task`, and required there: identifier of the task, as in `tasks`.
- `lines`: integer; required: no; default: none. Only in `log` and `task`: how many of the last lines, from 1 to 5000; without it, 100.
- `since`: string; required: no; default: none. Only in `log` and `tasks`: only what is newer than this, such as `15m`, `2h` or `1d`.
- `service`: string; required: no; default: none. Only in `log`: only the lines of this service. Without `since`, it searches the last 5000 lines of the node.
- `errors`: boolean; required: no; default: none. Only in `tasks`: only the ones that failed or were cut.
- `type`: string; required: no; default: none. Only in `tasks`: only this type, such as `vzdump` or `qmstart`.
- `user`: string; required: no; default: none. Only in `tasks`: only the ones of the users with this text in the name.
- `limit`: integer; required: no; default: none. Only in `tasks`: how many, from 1 to 500; without it, 50.
- `vmid`: integer; required: no; default: none. Only in `tasks`: only the ones of this VM or container.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** Envelope with `data.connection` and what was read. `status` has `data.node`, in which `rebootPending: true` is a kernel waiting for the restart. `services` has `data.services`, with `essential`. `updates` has `data.updates` and `data.refreshedAt`. `changelog` has `data.changelog`. `plan` has `data.guide`, with the command in `command`. `dns`, `time` and `certificates` have the fields of the same name; a certificate in `expiring` has less than 30 days left. `log` has `data.log`, with `lines`, `truncated` and `note`. `tasks` has `data.tasks`, and `task`, `data.task`, with its log in `log`.

**Effects and permissions.** Read-only. The token needs `Sys.Audit` on `/nodes/<node>`, `Sys.Syslog` for `log` and `Sys.Modify` for `changelog`. In `plan`, it uses `VM.Audit` on `/vms` to see the machines that are on. On a local connection, `pvesh` runs as root or through a passwordless `sudo` rule.

**Refusals and limits.** A field the `resource` does not take, a needed field that is missing and a `node` other than the one of the `upid` return `2`. An unknown node or package returns `6`; an offline node, `5`. The logs come as the last lines, with the secrets masked, never as a stream: ask for few lines, with `since` and `service`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See the state of the node:** `proxmox_node { "resource": "status", "node": "pve1" }` brings the version, the use, the subscription and the pending restart.
- **Find the tasks that failed:** `proxmox_node { "resource": "tasks", "node": "pve1", "errors": true, "limit": 20 }` brings the reason in `status`.
- **Read a task:** `proxmox_node { "resource": "task", "upid": "UPID:pve1:0001A2B3:0C0D0E0F:676E9A00:vzdump:100:root@pam:" }` brings the last lines of its log.
- **Read the log of a service:** `proxmox_node { "resource": "log", "node": "pve1", "service": "postfix", "since": "1h", "lines": 50 }` brings up to 50 lines of the last hour.
- **See how to update:** `proxmox_node { "resource": "plan", "node": "pve1" }` brings the packages, the machines that are on and the command for the person to run.

### Tool `proxmox_node_action`

**Purpose.** Acts on a service that is not essential, reads the list of packages again or changes the DNS or the time zone of a node.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `resource`: `service`, `updates`, `dns` or `time`; required: yes; default: none. What to change: a service, the list of packages, the DNS or the time zone.
- `action`: `start`, `stop`, `restart`, `reload`, `refresh` or `set`; required: yes; default: none. `service` takes the first four; `updates`, `refresh`; `dns` and `time`, `set`.
- `node`: string; required: no; default: none. Name of the node. Needed in every action.
- `service`: string; required: no; default: none. Only in `service`, and required there: name of the service. An essential one is refused.
- `server`: array; required: no; default: none. Only in `dns`: one to three addresses, in the order of use. The list replaces the whole present one.
- `search`: string; required: no; default: none. Only in `dns`: search domain, such as `casa.lan`.
- `timezone`: string; required: no; default: none. Only in `time`, and required there: name of the time zone, such as `America/Sao_Paulo` or `UTC`.
- `timeout`: integer; required: no; default: none. Only in `service` and `updates`: seconds to wait for the Proxmox task; without it, 120, and 600 in `updates`.
- `dry_run`: boolean; required: no; default: `true`. `true` returns the plan; `false` runs it.
- `confirm`: boolean; required: no; default: `false`. The user reviewed the plan and confirmed; required with `dry_run: false`.

Common field: `edition`, optional text with the edition of the request; without it, the connection edition applies.

**Output.** In the plan, envelope with `data.dryRun`, `data.plan` and `data.steps`. The plan of `dns` and of `time` has the present and the new in `changes`, and the one of a service, its state. In the run, `data.plan`, `data.changed` and, when something was sent, `data.log`. `service` and `updates` also have `data.upid` and `data.exitStatus`, and `updates`, `data.pending`, with how many packages wait.

**Effects and permissions.** With `dry_run: true`, it only reads. The run changes the node and writes the log in `~/.setupvibe/logs/`. `refresh` only reads the repositories again and installs nothing. The new time zone also moves the hours of the scheduled jobs, such as the backups. The token needs `Sys.Modify` and `Sys.Audit` on `/nodes/<node>`.

**Refusals and limits.** Without `confirm: true` when `dry_run: false`, refuses with `exitCode: 2`. These return `2` too: an action the `resource` does not take, a field of another `resource`, a needed field that is missing, `dns` without `server` and `search`, an invalid address or time zone and `reload` on a stopped service. `pveproxy`, `pvedaemon`, `pve-cluster`, `corosync` and `sshd` are refused in every action, in the plan too. The tool does not restart or shut down a node, installs no updates and does not take `power`, `allow_essential`, `allow_quorum_loss` or `confirm_name`: the refusal sends a person to the CLI, the TUI or the web. An unknown node or service returns `6`; an offline node, a task with an error or a timeout, `5`. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server that does not answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See the plan of a service restart:** `proxmox_node_action { "resource": "service", "action": "restart", "service": "postfix", "node": "pve1" }` shows the present state and sends nothing.
- **Restart the service:** `proxmox_node_action { "resource": "service", "action": "restart", "service": "postfix", "node": "pve1", "dry_run": false, "confirm": true }` runs after the approval.
- **Read the list of packages again:** `proxmox_node_action { "resource": "updates", "action": "refresh", "node": "pve1", "dry_run": false, "confirm": true }` returns how many packages wait.
- **Plan the DNS:** `proxmox_node_action { "resource": "dns", "action": "set", "node": "pve1", "server": ["1.1.1.1", "9.9.9.9"], "search": "casa.lan" }` shows the present and the new.
- **Plan the time zone:** `proxmox_node_action { "resource": "time", "action": "set", "node": "pve1", "timezone": "America/Sao_Paulo" }` warns about the scheduled jobs.

### Tool `proxmox_metrics`

**Purpose.** Reads the history of use that Proxmox keeps: the one of a node, a guest or a storage, the guests that used the most and the forecast of when each storage fills.

**Input.**

- `connection`: string; required: no; default: none. Connection name; not needed when there is only one.
- `resource`: `node`, `guest`, `storage`, `top` or `forecast`; required: yes; default: none. What to read: a node, a guest, a storage, the top consumers or the forecast.
- `node`: string; required: no; default: none. Name of the node. Required in `node`; in `storage`, needed when each node has its own with this name; in `top` and `forecast`, only what is on this node.
- `vmid`: integer; required: no; default: none. Only in `guest`, and required there: number of the VM or container.
- `storage`: string; required: no; default: none. Only in `storage`, required there, and in `forecast`: name of the storage.
- `timeframe`: `hour`, `day`, `week`, `month` or `year`; required: no; default: none. Period; without it, `day`, and `month` in `forecast`.
- `cf`: `average` or `max`; required: no; default: none. Only in `node`, `guest` and `storage`: whether each point is the average or the highest value; without it, `average`.
- `metrics`: array; required: no; default: none. Only in `node`, `guest` and `storage`: only these metrics. `node` has `cpu`, `iowait`, `load`, `memory`, `swap`, `rootfs`, `net-in` and `net-out`; `guest`, `cpu`, `memory`, `rootfs` (only a container), `net-in`, `net-out`, `disk-read` and `disk-write`; `storage`, `usage`.
- `points`: integer; required: no; default: none. Only in `node`, `guest` and `storage`: also brings the series, with up to this many points, from 1 to 120. Without it, only the summary and the trend.
- `metric`: `cpu`, `memory`, `network` or `disk-io`; required: no; default: none. Only in `top`: what to compare; without it, `cpu`.
- `by`: `average` or `max`; required: no; default: none. Only in `top`: orders by the average or by the highest point; without it, `average`.
- `limit`: integer; required: no; default: none. Only in `top`: how many guests, from 1 to 50; without it, 10.
- `threshold`: integer; required: no; default: none. Only in `forecast`: percentage of the size that counts as full, from 1 to 100; without it, 100.

Common field: `edition`, optional text with the edition of the request; without it, the edition of the connection applies.

**Output.** Envelope with `data.connection` and what was read. `node`, `guest` and `storage` bring `data.metrics`, with `target` and, in `series`, `metric`, `unit`, `total`, `summary`, `reason` and `trend` of each metric. With `points`, `times`, `epochs`, `stepSeconds` and `values` come too, where `null` is a stretch without data, never zero. `top` brings `data.top`, with `consumers`, and `forecast`, `data.forecast`, with `storages`. `ratio` goes from 0 to 1 over all the cores of the target, and network and disk are bytes per second. `warnings` tells what was left out.

**Effects and permissions.** Read-only. The token needs `Sys.Audit` on `/nodes/<node>` for a node, `VM.Audit` on `/vms/<vmid>` for the guests and `Datastore.Audit` on `/storage/<storage>` for the storages. On a local connection, `pvesh` runs as root or through a passwordless `sudo` rule.

**Refusals and limits.** A field of another `resource` or a missing required field returns `2`. A metric the target does not have and a storage that each node has on its own, without `node`, also return `2`. An unknown target returns `6`; an offline node, `5`. `top` reads up to 200 guests and may take long on a large connection: choose a `node`. `forecast` is a straight line over the history, an estimate that may be wrong, and with less than a week of data it comes as `insufficient`, without a number. An unknown connection returns `6`. More than one connection without `connection` returns `2`, with the names. A refused token, TLS or a server without an answer returns `5`; missing permission, `7`; a secret missing from the vault, `4`.

**Examples.**

- **See the day of a node:** `proxmox_metrics { "resource": "node", "node": "pve1" }` brings the summary and the trend of each metric.
- **Find who used the most processor:** `proxmox_metrics { "resource": "top", "metric": "cpu", "timeframe": "week", "limit": 5 }` brings the first five of the week.
- **See the week of a guest:** `proxmox_metrics { "resource": "guest", "vmid": 100, "timeframe": "week", "metrics": ["cpu", "memory"], "points": 56 }` also brings the series.
- **See the used space in the month:** `proxmox_metrics { "resource": "storage", "storage": "backups", "timeframe": "month" }` brings the use with the total.
- **Tell when it fills:** `proxmox_metrics { "resource": "forecast", "storage": "backups", "threshold": 90 }` brings the days to 90%, if it grows.

### Tool `proxmox_groups`

**Purpose.** Reads Proxmox resource pools with their members and summed usage, tags in use with datacenter rules and the selection of guests a set of criteria reaches (with the plan of any bulk action, without changing anything).

**Input.**

- `connection`: string; required: no; default: the only registered connection. Name of the registered connection.
- `resource`: `pools`, `pool`, `tags`, `tag` or `selection`; required: yes; default: none. What to read.
- `pool`: string; required: yes in `pool`; default: none. In `pool`, name of the resource pool; in `selection`, criterion to filter only guests in this pool.
- `tag`: string; required: yes in `tag`; default: none. Only in `tag`: tag name.
- `bulk_action`: `start`, `shutdown`, `stop`, `reboot` or `suspend`; required: no; default: `start`. Only in `selection`: action previewed in the plan (always read-only).
- `parallel`: integer from 1 to 8; required: no; default: `2`. Only in `selection`: concurrent task limit shown in the plan.
- `tags`: array of strings; required: no; default: none. Only in `selection`: required tags (intersection).
- `node`: string; required: no; default: none. Only in `selection`: node name.
- `type`: `vm` or `lxc`; required: no; default: none. Only in `selection`: restrict to VMs or containers.
- `vmids`: array of integers from 100 up; required: no; default: none. Only in `selection`: list of VMIDs; a nonexistent VMID is refused.

Common field: `edition`, optional text with the edition of the request; without it, the edition of the connection applies.

**Output.** Envelope with the same `data` as the commands: `pools` (`proxmox pool list`), `pool` (`proxmox pool show`), `tags` (`proxmox tag list`), `tag` (`proxmox tag show`) or `selection` (`proxmox bulk plan`). In `selection`, `plan.targets` brings each reached guest with `vmid`, `name`, `type`, `node` and `status`, and `plan.excluded` brings the ones left out with the reason (`template`, `already-in-state`, `locked`, `unsupported-type` or `unreachable`). Templates never enter. `warning` tells when the token may not see every guest.

**Effects and permissions.** Read-only. Needs `Pool.Audit` on `/pool` for pools, `VM.Audit` on `/vms` for tags and selection, and `Sys.Audit` on `/` for datacenter rules.

**Refusals and limits.** A field of another `resource`, a missing required field or `selection` without any criterion returns `2`. Unknown pool, tag or VMID returns `6`. This tool only reads; shutting down, stopping, rebooting or suspending a group, removing a pool and acting on a whole node do not exist in MCP because they require typed confirmation from a person in the CLI, TUI or web interface.

**Examples.**

- **List pools:** `proxmox_groups { "resource": "pools" }` returns pools with comment and counts.
- **Inspect a pool:** `proxmox_groups { "resource": "pool", "pool": "producao" }` returns VMs, containers, storages and summed usage.
- **List tags:** `proxmox_groups { "resource": "tags" }` returns tags in use, colors and datacenter rules.
- **See who carries a tag:** `proxmox_groups { "resource": "tag", "tag": "web" }` lists guests with `web`.
- **Preview a selection:** `proxmox_groups { "resource": "selection", "bulk_action": "shutdown", "tags": ["web"], "node": "pve1" }` shows targets and excluded guests without shutting anything down.

### Tool `proxmox_groups_action`

**Purpose.** Creates and edits the comment of a pool, adds and drops pool members, adds and removes tags on a selection of guests, or starts a group of guests. Returns only the plan by default (`dry_run: true`) and requires `confirm: true` to execute.

**Input.**

- `connection`: string; required: no; default: the only registered connection. Name of the registered connection.
- `resource`: `pool`, `tag` or `group`; required: yes; default: none. What to change.
- `action`: `create`, `set`, `add`, `drop`, `remove` or `start`; required: yes; default: none. Accepted combinations: `pool` with `create`, `set`, `add` or `drop`; `tag` with `add` or `remove`; `group` with `start`.
- `pool`: string; required: yes in `pool`; default: none. In `pool`, the pool name; in `tag` and `group`, a selection criterion.
- `comment`: string (single line); required: yes in `pool set`; default: none. Only in `pool create` and `pool set`: pool comment.
- `vmids`: array of integers from 100 up; required: no; default: none. In `pool add` and `pool drop`, guests to add or drop; in `tag` and `group`, a selection criterion. A nonexistent VMID is refused.
- `storages`: array of strings; required: no; default: none. Only in `pool add` and `pool drop`: storages to add or drop.
- `move`: boolean; required: no; default: `false`. Only in `pool add`: allow moving a guest that already belongs to another pool.
- `tag`: string; required: yes in `tag`; default: none. Only in `tag`: tag to add or remove.
- `tags`: array of strings; required: no; default: none. Only in `tag` and `group`: tag filter (intersection).
- `node`: string; required: no; default: none. Only in `tag` and `group`: node filter.
- `type`: `vm` or `lxc`; required: no; default: none. Only in `tag` and `group`: type filter.
- `parallel`: integer from 1 to 8; required: no; default: `2`. Only in `group start`: maximum concurrent tasks.
- `stop_on_error`: boolean; required: no; default: `false`. Only in `group start`: stop starting new guests after the first failure.
- `timeout`: positive integer; required: no; default: `180`. Only in `group start`: seconds to wait per task.
- `dry_run`: boolean; required: no; default: `true`. With `true`, returns only the plan.
- `confirm`: boolean; required: no; default: `false`. Must be `true` when `dry_run` is `false`.

Common field: `edition`, optional text with the edition of the request; without it, the edition of the connection applies.

**Output.** With `dry_run: true`, returns the plan with every reached guest (in `tag`, before and after; in `group start`, targets and excluded guests). With `dry_run: false` and `confirm: true`, runs the matching command and returns the per-guest result.

**Effects and permissions.** Changes pools (`Pool.Allocate`, plus `VM.Allocate` for guests), tags (`VM.Config.Options`) or starts guests (`VM.PowerMgmt`). Paused guests do not enter `group start`.

**Refusals and limits.** For safety, this tool **never** shuts down (`shutdown`), force-stops (`stop`), reboots (`reboot`) or suspends (`suspend`) a group, **never** removes a pool (`pool remove`) and **never** runs whole-node guest actions (`node guests`). Those actions take down several machines or delete resources and require typed confirmation (guest count, pool name or node name) from a person in the CLI, TUI or web interface. Any attempt is refused with `2`. `dry_run: false` without `confirm: true`, a field of another action or an empty selection also returns `2`.

**Examples.**

- **Preview creating a pool:** `proxmox_groups_action { "resource": "pool", "action": "create", "pool": "producao", "comment": "Clientes" }` returns the plan without writing.
- **Add a tag to a pool:** `proxmox_groups_action { "resource": "tag", "action": "add", "tag": "web", "pool": "producao", "dry_run": false, "confirm": true }` applies the tag to every guest in the pool.
- **Preview starting a group:** `proxmox_groups_action { "resource": "group", "action": "start", "tags": ["web"] }` lists targets and excluded guests.
- **Start a group:** `proxmox_groups_action { "resource": "group", "action": "start", "tags": ["web"], "parallel": 2, "dry_run": false, "confirm": true }` starts two guests at a time and returns per-guest results.
- **Test the safety guard:** `proxmox_groups_action { "resource": "pool", "action": "remove", "pool": "vazio" }` refuses and tells the user to use the CLI, TUI or web interface.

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

**Purpose.** Returns the edition inventory as JSON: the same record the binary uses to install, verify and list.

**Input.**

No parameter beyond the URI.

**Output.** `schemaVersion`, `edition`, `systems`, `categories`, `repositories`, `profiles` and `items`; each item carries `id`, `name`, `description`, `version`, `versionPolicy`, `install`, `verify`, `requires`, `plugins` and `flags`, when present.

**Effects and permissions.** Read-only. The content is embedded in the binary and depends on no network or local file.

**Refusals and limits.** No refusal of its own.

**Examples.**

- **Find ids:** read `setupvibe://inventory` before building `install` or `remove`.
- **Check the pinned version:** find the item and read `version` and `versionPolicy`.
- **See the profiles:** `profiles` carries the edition profiles, such as `essencial`, with the item list of each one.
- **Check the method:** `install` shows the method per system, such as `mise`, `native` or `installer`.
- **Audit an item:** `verify` shows the command and the expected value used by `check`.

### Resource `setupvibe://selection`

**Purpose.** Returns the `selection.json` of this machine: the chosen items, the installed version and the status of the last check.

**Input.**

No parameter beyond the URI.

**Output.** `schemaVersion`, `profile`, `items` with `id`, `version`, `status` (`ok` or `fail`) and `adopted` when `init` found the item already installed. Without the file, it returns `items: []`.

**Effects and permissions.** Read-only. It neither creates nor changes the selection.

**Refusals and limits.** No refusal of its own.

**Examples.**

- **See what was chosen:** read `setupvibe://selection` before suggesting `update`.
- **Find an adopted item:** `adopted: true` marks an item `init` found on the machine.
- **See check failures:** `status: "fail"` marks the item that needs `install --force` in the CLI.
- **Check the installed version:** compare `version` with the inventory to find what is off.
- **New machine:** the resource returns `items: []` before the first `init`.

### Resource `setupvibe://about`

**Purpose.** Returns the binary identity and runtime as JSON, the same as the `about` tool.

**Input.**

No parameter beyond the URI.

**Output.** The same fields as the `about` tool: `bin`, `title`, `version`, `edition`, `runtime`, `platform`, `system`, `pid`, `dataDir` and `credits`.

**Effects and permissions.** Read-only. It writes nothing and makes no network call.

**Refusals and limits.** No refusal of its own.

**Examples.**

- **Check the version:** read `setupvibe://about` before quoting a new behavior.
- **Check the edition:** `bin` and `title` show the edition of the session.
- **Check the folder:** `dataDir` shows the effective data folder.
- **Collect credits:** `credits` brings the name, role and URL of each project.
- **Check the platform:** `platform` shows the system and architecture of the process.

### Resource `setupvibe://exit-codes`

**Purpose.** Returns the exit-code table as JSON, the same as the `exit_codes` tool.

**Input.**

No parameter beyond the URI.

**Output.** `codes`, with `code`, `name` and `description` of each code.

**Effects and permissions.** Read-only.

**Refusals and limits.** No refusal of its own.

**Examples.**

- **Build the handling:** read `setupvibe://exit-codes` to map the codes in the agent.
- **Explain 10:** confirm `PARTIAL` and the message before answering the person.
- **Explain 13:** confirm `SUDO_PASSWORD` and the passwordless rule.
- **Explain 30:** confirm `LOCKED` and the run lock.
- **Explain 130:** confirm `INTERRUPTED` and that nothing was completed.

### Resource `setupvibe://skill`

**Purpose.** Returns all the embedded documentation as Markdown, like `{{bin}} --skill` without a topic.

**Input.**

No parameter beyond the URI.

**Output.** Markdown with the README, the CLI, the TUI, the MCP, the configuration, the exit codes, the troubleshooting, the migration and the inventory.

**Effects and permissions.** Read-only. The answer is long and consumes context.

**Refusals and limits.** No refusal of its own.

**Examples.**

- **Read everything before operating:** read `setupvibe://skill` in a session with no prior knowledge.
- **Check the documentation of a version:** the text comes from the running binary, not from the repository.
- **Prepare a new agent:** hand the Markdown over as the starting instruction.
- **Audit the embedded doc:** compare the Markdown with the files in `docs/`.
- **Avoid when context is short:** prefer `setupvibe://skill/cli` for a CLI task.

### Resource `setupvibe://skill/{topic}`

**Purpose.** Returns one section of the embedded documentation.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `topic` | string in the URI | yes | none | `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory` or `reference` |

**Output.** Markdown of the requested section. The template lists one resource per topic.

**Effects and permissions.** Read-only. The language follows `SETUPVIBE_LANG`.

**Refusals and limits.** A topic outside the list returns a resource read error, with the list of accepted topics.

**Examples.**

- **Learn the CLI:** read `setupvibe://skill/cli` before suggesting a command.
- **Check keys:** read `setupvibe://skill/tui` to guide someone in the TUI.
- **Solve a failure:** read `setupvibe://skill/troubleshooting`.
- **Migrate a machine:** read `setupvibe://skill/migration` to bring a SetupVibe 1 setup to Omarchy.
- **Find items:** read `setupvibe://skill/inventory` for one table per category.

### Tool `tailscale_network`

**Purpose.** Reads the Tailscale tailnet through the one credential a person connected on this machine, never returning its value: the credential, the tailnet machines, one machine, the plan of the `tag:setupvibe` tag, the plan of an entry key and the result of the last entry of this machine.

**Input.**

- `resource`: `credential`, `devices`, `device`, `policy`, `key` or `enroll`; required: yes; default: none. What to read.
- `device`: string; required: no; default: none. Only in `device`, and required there: name or ID of the machine in the tailnet, as `devices` lists it. It cannot start with `-`.

Common field: `edition`, optional text with the edition of the request (`remote`, `server`, `linux` or `omarchy`); without it, the edition of the connection applies.

**Output.** Envelope with the same `data` as the command: `credential` (`tailscale credential show`: kind, tailnet, permissions and expiry), `devices` (`tailscale devices`: tags, owner, connection, key expiry, update and approval), `device` (`tailscale device show`: addresses, system and client version), `policy` (`tailscale network prepare --dry-run`: the difference, nothing written), `key` (`tailscale key create --dry-run`: the plan and the terminal command, no key created) and `enroll` (the record of the last entry by `tailscale enroll --after`, without the key). Without a credential, the read answers `available: false` with the reason.

**Effects and permissions.** Read only. It uses the credential stored in the vault of this machine, through the account running the server, and queries the Tailscale API. Nothing is written to the tailnet or to this machine.

**Refusals and limits.** The credential and entry keys do not go through here: the agent would see them and the conversation could keep them. To connect the credential, the person runs `tailscale credential connect` in a terminal or uses the web. `device` without the `device` field, or a name starting with `-`, returns `2`. A machine that does not exist returns `6`. A credential refused by Tailscale returns `4`; an API failure, `5`. An edition without the `tailscale` command refuses with the reason.

**Examples.**

- **See the credential:** `tailscale_network { "resource": "credential" }` returns the kind, tailnet, permissions and expiry, without the secret.
- **List the machines:** `tailscale_network { "resource": "devices" }` shows who waits for approval and whose key is expiring.
- **See one machine:** `tailscale_network { "resource": "device", "device": "web-1" }` returns addresses and client version.
- **Check the tag:** `tailscale_network { "resource": "policy" }` shows what `tailscale network prepare` would change in the policy.
- **Follow the entry:** `tailscale_network { "resource": "enroll" }` tells whether the last background entry worked.

### Tool `tailscale_network_action`

**Purpose.** Approves a tailnet machine that waits for approval, with the one credential. It is the only tailnet change an agent can ask for.

**Input.**

- `action`: `approve`; required: yes; default: none. The action.
- `device`: string; required: yes; default: none. Name or ID of the machine to approve.
- `confirm`: boolean; required: no; default: `false`. Without it, only the plan comes back and nothing is sent; with `true`, `tailscale device approve <device> --yes` runs.

Common field: `edition`, optional text with the edition of the request (`remote`, `server`, `linux` or `omarchy`); without it, the edition of the connection applies.

**Output.** Without `confirm`, the plan envelope (`--dry-run`) with the machine and what changes. With `confirm: true`, the envelope of `tailscale device approve`, with the approved machine or the notice that it was already approved.

**Effects and permissions.** With `confirm: true`, it marks the machine as approved in the tailnet through the Tailscale API. The credential needs the `devices:core` permission.

**Refusals and limits.** Writing the policy, putting this machine in the tailnet, creating an entry key, changing the key expiry, removing a machine and removing the credential are not here: each can cut tailnet access or hand a secret to the agent context, so a person does them in the CLI, the TUI or the web. Without `device`, or with an `action` other than `approve`, it returns `2`. A machine that does not exist returns `6`; a credential without the permission, `4`.

**Examples.**

- **See the plan:** `tailscale_network_action { "action": "approve", "device": "web-1" }` shows what changes, without sending anything.
- **Approve:** `tailscale_network_action { "action": "approve", "device": "web-1", "confirm": true }` approves after the person saw the plan.
- **Approve by ID:** `tailscale_network_action { "action": "approve", "device": "n1a2b3c4CNTRL", "confirm": true }` helps when two names look alike.
- **Another edition:** `tailscale_network_action { "edition": "server", "action": "approve", "device": "db-1" }` asks for the plan on the Server edition.
- **First, find who waits:** `tailscale_network { "resource": "devices" }` lists the machines with approval pending.

### Tool `machines`

**Purpose.** Reads the list of machines you administer over SSH (the list, one machine with its terminal CLI command, the keys of this machine and the last saved state) or the action history (`view: runs`, newest first). It opens no SSH.

**Input.**

- `resource`: `list`, `show`, `keys` or `status`; required: no (send either `resource` or `view`, and only one of them); default: none. What to read.
- `view`: `runs`; required: no (send either `resource` or `view`, and only one of them); default: none. Reads the per-machine action history (`machines runs`), with a clean summary and never the full output.
- `name`: string; required: no; default: none. Only in `show` and `status`, and required there: name of the machine in the list.
- `tag`: string; required: no; default: none. Only in `list`: filters by tag.
- `machine`: string; required: no; default: none. Only in `view: runs`: filters by runs of this machine.
- `since`: ISO 8601 string; required: no; default: none. Only in `view: runs`: runs started at or after this date and time (such as `2026-12-29T10:00:00Z`).
- `limit`: integer from 1 to 5000; required: no; default: `200`. Only in `view: runs`: maximum number of runs returned.

Common field: `edition`, optional text with the edition of the request (`remote`, `server`, `linux` or `omarchy`); without it, the edition of the connection applies.

**Output.** Envelope with the same `data` as the command: `list` (`machines list`, each machine with `nextStep`: `id`, `level` and `command`), `show` (`machines show`, with `nextStep` and the terminal CLI command), `keys` (`machines keys list`, without the private key path), `status` (the last saved state from `machines show`, with the time of the read) and `view: runs` (`machines runs`, with a clean summary of up to 4 KiB per row). Example of `nextStep` in `list` and `show`:

```json
{
  "nextStep": {
    "id": "identity-unknown",
    "level": "warn",
    "command": "{{bin}} machines trust vps-1"
  }
}
```

**Effects and permissions.** Read only, from `service.db` and the public keys in `~/.ssh`, through the account running the server. No connection leaves from here.

**Refusals and limits.** Passwords, private keys, passphrases and free commands enter no tool. Sending both `resource` and `view`, or neither, returns `2`. `show` or `status` without `name` returns `2`. A machine that does not exist returns `6`. Outside Remote, Server, Linux and Omarchy, it refuses with the reason. To read the state now, use `machines_action` with `status`.

**Examples.**

- **List:** `machines { "resource": "list" }` returns every machine with address, tags and origins.
- **Filter:** `machines { "resource": "list", "tag": "staycloud" }` returns only the VPSs with that tag.
- **See one machine:** `machines { "resource": "show", "name": "vps-1" }` returns the confirmed fingerprint, the links and the terminal CLI command.
- **See the keys:** `machines { "resource": "keys" }` lists type, fingerprint and who uses each key.
- **Action history:** `machines { "view": "runs", "machine": "vps-1", "since": "2026-12-29T00:00:00Z", "limit": 20 }` returns the newest runs of the machine.

### Tool `machines_action`

**Purpose.** Reads the state of the machines now, over SSH, installs Tailscale or updates packages (`update`) on Debian and Ubuntu machines in the list.

**Input.**

- `action`: `status`, `tailscale-install` or `update`; required: yes; default: none. The action.
- `names`: list of strings; required: no; default: none. Machine names.
- `tag`: string; required: no; default: none. The machines with this tag.
- `all`: boolean; required: no; default: `false`. Every machine in the list.
- `confirm`: boolean; required: no; default: `false`. In `tailscale-install` and `update`: without it, the plan comes back (`--dry-run`); with `true`, it runs with `--yes`.

Common field: `edition`, optional text with the edition of the request (`remote`, `server`, `linux` or `omarchy`); without it, the edition of the connection applies.

**Output.** `status` returns the envelope of `machines status`, with each machine, its state and the next step for the ones that failed. `tailscale-install` and `update` return the plan per machine or the result of each one (including how many packages were upgraded and whether a reboot is required).

**Effects and permissions.** `status` runs the read script of `machines status`, without sudo, and stores the last state. `tailscale-install` with `confirm: true` installs the package and puts each machine in the tailnet with a single use key. `update` with `confirm: true` runs noninteractive `apt-get update` and `apt-get -y upgrade` without removing packages and records the summary in `machine_runs`. The server account needs key login and the confirmed identity of each machine; the Tailscale install uses the Tailscale credential.

**Refusals and limits.** Without `names`, `tag` or `all`, it returns `2`. A machine that asks for the sudo password or has no confirmed identity yet is refused with the CLI command for the person to run in a terminal. Terminal, free command, reboot, `remote init`, Ansible inventory, adding, editing, removing, importing, confirming identities, handling keys and switching addresses stay out of the MCP because they grant free access, take services down, create accounts or write project files. Some machine with a failure or refusal returns `10`; without a Tailscale credential, `4`.

**Examples.**

- **Read one state:** `machines_action { "action": "status", "names": ["vps-1"] }` connects now and returns the read.
- **Tailscale plan:** `machines_action { "action": "tailscale-install", "names": ["vps-1", "db-1"] }` shows what each machine would get.
- **Install Tailscale:** `machines_action { "action": "tailscale-install", "tag": "staycloud", "confirm": true }` installs after the person saw the plan.
- **Update plan:** `machines_action { "action": "update", "tag": "staycloud" }` shows the system, pending updates and sudo mode of each machine.
- **Update packages:** `machines_action { "action": "update", "names": ["vps-1"], "confirm": true }` updates after the person saw the plan.

## Prompts

### Prompt `operate`

**Purpose.** Builds the starting instruction for an agent to operate the binary: read the documentation, run the CLI with `--json` and handle the exit code.

**Input.**

| Field | Type | Required | Default | Effect |
| --- | --- | --- | --- | --- |
| `task` | string | yes | none | What the person wants to do with the binary |

**Output.** One user message in `messages`, with the binary name and version, the reading order and the received task.

**Effects and permissions.** None. The prompt runs no command; it prepares the conversation.

**Refusals and limits.** Without `task`, the schema rejects the call.

**Examples.**

- **Start a session:** `operate { "task": "install the development environment" }` returns the full instruction.
- **Diagnose:** `operate { "task": "find out why node is off its version" }` guides the agent to read the CLI and run `check`.
- **Migrate:** `operate { "task": "migrate this machine from SetupVibe 1" }` guides the agent to read `migration`, since Omarchy has no `migrate` tool.
- **Provision a server:** `operate { "task": "prepare a VPS with Docker Swarm" }` guides the server flow.
- **Review configuration:** `operate { "task": "check settings.json and the vault" }` guides the agent to read `config` and use `config_list`.

## Configure in the agents

`{{bin}} mcp install` finds the agents in `PATH`, in `~/.local/bin` and in the mise shims, and registers the server with the absolute path of the binary. In OpenCode the file is read, the `mcp` block is merged and the previous copy stays in `opencode.json.setupvibe.bak`.

```bash
{{bin}} mcp install --dry-run
{{bin}} mcp install
{{bin}} mcp install --json
```

A missing agent appears as `not installed` on stderr and in `data.skipped`. The run is idempotent: `mcp get` avoids registering it twice.

## Adding a tool

1. Create the file in `shared/core/mcp/tools/<name>.ts` (framework tool) or add the tool in `shared/mcp/tools.ts` (SetupVibe operation).
2. Declare `inputSchema` with Zod and describe each field with `.describe()`; use `.default()` for the default that shows in the schema.
3. Return `content` as text and `structuredContent` with the same object. Mark `isError` when the call fails.
4. Register it in the `catalog` (`tools`, `resources` or `prompts`) so `mcp --list` sees the item.
5. Register the function in `registerAll` of `shared/core/mcp/server.ts`.
6. Document the tool in this file, with the five usage situations, and run `bun test`.

Tool names use `snake_case`. The description says when to use it and what it returns. A tool that writes must say so and never echo a secret.

## Testing

```bash
npx @modelcontextprotocol/inspector {{bin}} mcp
{{bin}} mcp --list --json
bun test shared/tests/mcp-tools.test.ts shared/tests/docs-mcp-reference.test.ts
```

The Inspector opens a local page to call tools, read resources and follow the JSON-RPC messages. The documentation test compares `mcp --list` with this file in both languages and both editions.
