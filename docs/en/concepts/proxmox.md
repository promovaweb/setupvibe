# Proxmox

The Proxmox module connects SetupVibe to one or more Proxmox VE servers. It shows the nodes, VMs, LXC containers and storage and controls the power of each machine, from the CLI, the TUI, the web interface, the API and MCP.

The module exists in the `remote`, `omarchy`, `linux` and `server` editions. The `macos`, `windows` and `wsl` editions do not register the `proxmox` group.

## What the module does

| Subject | What you see or do | Command |
| --- | --- | --- |
| Connections | add, list, test and remove servers | `proxmox connection` |
| Nodes | state, CPU, memory, disk and uptime | `proxmox nodes` |
| VMs and containers | list with filters and the full data of one machine | `proxmox guests` and `proxmox guest show` |
| Storage | use and state on each node | `proxmox storage` |
| Power | start, shut down, reboot, suspend, resume and force stop | `proxmox guest start`, `shutdown`, `reboot`, `suspend`, `resume` and `stop` |

Suspend and resume apply only to VMs. A VM or container template appears in the list and has no power action.

Every power action shows a plan with `--dry-run`, asks for confirmation and follows the task in Proxmox to its end. The result carries the UPID, the identifier of the task. A force stop cuts the power at once, so it requires the number of the machine in `--confirm`.

## Over the API or on the node itself

| Mode | When to use it | What it needs |
| --- | --- | --- |
| API | Proxmox is on another machine, on the network or the tailnet | an `https` address, the ID and the secret of a token |
| Local | SetupVibe runs on the Proxmox node itself | the `pvesh` program, as root or with a sudo rule |

In API mode, the default port is 8006. In local mode, a regular user needs this rule in `/etc/sudoers.d/`, because SetupVibe calls `pvesh` with `sudo -n`, without asking for a password:

```text
<user> ALL=(root) NOPASSWD: /usr/bin/pvesh
```

The web service uses the account that runs it. For local mode to work on the web and in MCP over HTTP, that account must be root or have the rule.

## Create the token with the minimum permission

An API token with its own permissions limits what SetupVibe can reach. Four privileges are enough:

| Privilege | What it is for |
| --- | --- |
| `VM.Audit` | read the VMs, the containers and their configuration |
| `VM.PowerMgmt` | start, shut down, reboot, suspend, resume and stop |
| `Datastore.Audit` | read the storage and its use |
| `Sys.Audit` | read the state and the resources of the nodes |

In the Proxmox shell, create a role with these privileges, create the token and give it the role:

```bash
pveum role add SetupVibe --privs "VM.Audit VM.PowerMgmt Datastore.Audit Sys.Audit"
pveum user token add root@pam setupvibe
pveum acl modify / --tokens 'root@pam!setupvibe' --roles SetupVibe
```

The second command shows the secret only once. Copy it right away. To read without controlling the power, leave `VM.PowerMgmt` out.

In the Proxmox interface, the path is **Datacenter**, **Permissions**, **API Tokens**, **Add**. The built-in roles `PVEAuditor` and `PVEVMUser`, suggested on the SetupVibe screens, also work, but `PVEVMUser` allows more than power control.

## Add the server

The secret comes from an environment variable, from standard input or from the credential `proxmox.<name>` already in the vault. It is never accepted as an argument, so it does not stay in the shell history.

```bash
read -rs PVE_TOKEN && export PVE_TOKEN
setupvibe linux proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN
unset PVE_TOKEN
setupvibe linux proxmox connection test casa
```

Use single quotes around the token ID: without them, an interactive shell tries to interpret the `!`.

On the node itself, the name of the connection is enough:

```bash
setupvibe server proxmox connection add pve1 --local
```

## Where the secret is kept

- The token secret stays in the encrypted vault, `~/.setupvibe/credentials.json`, under the name `proxmox.<name>`.
- The address, the token ID and the date of the last test stay in `~/.setupvibe/service.db`, without the secret.
- The CLI, the TUI, the web, the API and MCP never return the secret.
- `proxmox connection remove` deletes the connection and the secret. Proxmox and its machines stay untouched, and the token still exists there until you delete it.

Adding a server with its secret through the API requires a web session. The API key reads the data and requests actions, but does not save a token. In MCP, the secret never goes through the call.

## TLS certificate

Proxmox creates its own certificate, which SetupVibe refuses by default. There are two ways out:

- **Install a valid certificate** in Proxmox, the recommended path.
- **Accept it unverified**, with `--insecure` when adding the server. The connection keeps this choice and shows a permanent warning.

Without the check, someone on the path can pose as the server and receive the token. Use `--insecure` only on a network you trust.

## Daily use

```bash
setupvibe linux proxmox nodes
setupvibe linux proxmox guests --status running
setupvibe linux proxmox guest show 100
setupvibe linux proxmox guest shutdown 100 --dry-run
setupvibe linux proxmox guest shutdown 100 --yes
```

With a single connection, `--connection` is optional. With several, the lists bring them all together, and a failing connection does not hide the others.

In the TUI, open the module with `tui --tab proxmox`. On the web, the address is `/proxmox`.

## What comes later

This version reads the servers and controls the power. Creating and cloning machines, snapshots, backups and network configuration are left for future versions. Until then, use the Proxmox interface for these tasks.

## Where to go next

- See every command and option in the [commands index](../commands/README.md#proxmox).
- Read about the vault in [Configuration](configuration.md).
- See the service and MCP in [Web service and MCP](web-service-and-mcp.md).

Back to [Concepts](README.md) or to the [documentation home](../README.md).
