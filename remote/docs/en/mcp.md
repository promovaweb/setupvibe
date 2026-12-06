# Remote edition MCP

`{{bin}} mcp` turns the process into a Model Context Protocol server over
stdio. An agent lists the tools, reads the machine state and runs the same CLI
a person would run. Nothing but the protocol goes to stdout; diagnostics go to
stderr.

```json
{ "mcpServers": { "setupvibe": { "command": "/usr/local/bin/setupvibe", "args": ["remote", "mcp"] } } }
```

In a session without a login shell, use the absolute binary path. For a local
client controlling the VPS, the stdio transport can go through SSH:

```bash
ssh -T dev@203.0.113.10 /usr/local/bin/setupvibe remote mcp
```

Validate the key connection and the binary path first. An MCP session receives
only protocol messages on stdout.

## Configuring the clients

```bash
{{bin}} mcp install --dry-run
{{bin}} mcp install
{{bin}} mcp --list
{{bin}} mcp --list --json
```

`mcp install` registers the server in Claude Code, Codex and OpenCode when they
are installed. Running it again does not change what is already configured. The
`--list` output shows the name and description of each tool, the URI of each
resource and the prompt.

## Session edition

Every tool accepts `edition`. Without the parameter, the server uses the
edition saved by the user. Because the server was started with the `remote`
prefix, the connection edition is Remote. An explicit call keeps the target
visible:

```json
{ "name": "check", "arguments": { "edition": "remote", "items": ["node", "php"] } }
```

## Useful tools on Remote

| Tool | What it does | Changes the machine |
| --- | --- | --- |
| `system` | OS, version, architecture, WSL, headless, public IP and variant | no |
| `list` | inventory items with their status on this system | no |
| `check` | installed items against the pinned versions | no |
| `install` | installs items and dependencies | only with `dry_run: false` |
| `update` | updates items whose pinned version changed | only with `dry_run: false` |
| `remove` | removes items from the user space | only with `dry_run: false` and `confirm: true` |
| `doctor` | runtime and findings, with the fixing command | no |
| `health` | only the SetupVibe findings | no |
| `init` | prepares the Remote base | only with `dry_run: false` |
| `migrate` | moves a SetupVibe 1 machine | only with `dry_run: false` and `confirm: true` |
| `tailscale` | local client, tailnet, peers, Serve and health | no |
| `machine` | CPU, memory, disks, network and processes | no |
| `logs` | runs and events of one of them | no |
| `report` | Markdown report, without secrets | no |
| `remote_tailscale` | status, netcheck and private Serve routes | only with `dry_run: false` and `confirm: true` |
| `edition_skills` | catalog skills by `agent` and `scope` | only with `dry_run: false` and `confirm: true` |
| `edition_ecosystem` | Promovaweb catalog and the install of one CLI | only with `dry_run: false` and `confirm: true` |

The `init` tool receives `user`, `ssh_key` and `nopasswd`, plus `dry_run`. It
does not receive a password: a new account without a key needs the CLI in a
terminal. The other core tools, such as `about`, `exit_codes`, `skill`,
`config_list`, `config_get` and `credentials_status`, remain available and do
not change the machine.

```json
{ "name": "init", "arguments": { "edition": "remote", "user": "dev", "ssh_key": "ssh-ed25519 AAAA...", "dry_run": true } }
```

## Edition tools

Every operation that changes the machine starts from `dry_run: true` and
returns the plan of the command's own `--dry-run`. To apply, send
`dry_run: false` with `confirm: true`, after showing the plan to the user. An
action without `--dry-run` in the CLI returns, in the preview, a plan in the
same format (`{ dryRun, provider, action, target, steps[] }`) without running
anything. An edition outside the tool, an unknown field or an invalid value
returns `exitCode: 2` before the CLI runs; a refused host, such as Windows
Server, returns 11. None of these tools exists when the server starts with
`desktop` or `server`.

| Tool | `operation.action` | Fields |
| --- | --- | --- |
| `remote_tailscale` | `status`, `netcheck`, `serve_list` | none |
| `remote_tailscale` | `serve_add` | `path` (default `/`), `port`, `http` |
| `remote_tailscale` | `serve_remove` | `path`, `http` |
| `edition_skills` | `list`, `install`, `update`, `remove` | `id` (skill or group `promovaweb`, `recommended`), `agent`, `scope` |
| `edition_ecosystem` | `list`, `install` | `id` of a catalog CLI |

Serve routes come back with the published address only: the local target and
any URL with credentials stay out of the reply.

```json
{ "name": "remote_tailscale", "arguments": { "operation": { "action": "serve_add", "path": "/app", "port": 3000 } } }
```

## Resources and prompt

The server publishes the inventory, the selection, the identity, the exit code
table and the embedded documentation as resources. The `operate` prompt guides
an agent to start with diagnostics and to show the plan before installing.

## Limits

Tools that change the machine default to a dry run. `remove` and `migrate` also
require `confirm: true`. No tool returns a credential value and no tool writes
`settings.json`: preference writes stay in the CLI. A `doctor` finding with
`fail` returns `isError` and the matching code; read `exitCode` before
`isError`.

Before suggesting a command, read the `cli` topic through the `skill` tool.
Before installing or removing, run the dry run and show the plan to the person.
The full catalog comes from `{{bin}} mcp --list --json`; the state file
configuration is in [configuration.md](configuration.md).
