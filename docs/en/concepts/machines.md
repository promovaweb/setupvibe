# Machines

The Machines module keeps in one list the other machines you administer over
SSH from this one: VPSs, home servers, Swarm nodes, Ansible hosts and Proxmox
VMs. With the list, you confirm the identity of each one, read the state of all
of them at once, look after SSH keys and install Tailscale on several. It exists
on Remote, Server, Linux and Omarchy, through the CLI, the TUI, the web and the
MCP.

## What is stored

The list lives in `~/.setupvibe/service.db`: name, address, user, port, the key
in use, tags, where the machine came from, the links to the other modules, the
confirmed fingerprint and the last state read.

SetupVibe never stores a password. No password, private key or passphrase goes
to the database, the web or the MCP. The identity confirmation stays in your
`~/.ssh/known_hosts`, the same file `ssh` uses.

## Adding and importing

Add a machine by hand with the name you want:

```bash
setupvibe server machines add vps-1 --address 192.0.2.10 --user deploy --tag staycloud
```

On the web (`/machines/new`) and in the TUI (`n`), the form starts with the
**Paste a command or address** field. It accepts
`ssh user@address -p port -i key` (and `-l user`), `user@address:port`,
`ssh://user@address:port` and IPv6 (bracketed or bare), and fills the fields in
one step. Nothing is executed and no connection is opened: the text is only
split into words.

- **What it refuses**: empty text, any shell sign (`;`, `&`, `|`, `` ` ``,
  `$(`, `<`, `>` or a line break), text without an address, a user outside the
  Linux naming rule, an invalid address or a port outside 1 to 65535. When it
  refuses, no field receives an invalid value.
- **What it ignores**: `ssh` options without a field in the form (such as `-v`,
  `-o` or `-J`) and any remote command after the address. Everything left out
  is listed in the screen notice.
- **Key on the web**: the key field is filled only when the path in `-i`
  matches a complete key pair in `~/.ssh`. Otherwise, `-i` goes into the
  ignored list.
- **After saving on the web**: creating a machine at `/machines/new` moves
  straight to `/machines/<name>/trust` to confirm its identity. Editing at
  `/machines/<name>/edit` returns to `/machines/<name>`.

Or bring machines from where they already are. Every import shows the preview
first, writing nothing; then you choose with `--pick` or `--all`. On the web,
`/machines/import` explains when to use each source, what it brings and what it
needs, and closes with the **Add by hand** card.

| Source | What it reads |
| --- | --- |
| `ssh-config` | the `Host` entries of your `~/.ssh/config`, read only |
| `tailscale` | the tailnet machines through the credential; without it, the peers of the local client, which may be incomplete |
| `swarm` | the Docker Swarm nodes, on a manager |
| `ansible` | the hosts of an Ansible project and environment (`--project` and `--environment`) |
| `proxmox` | the VMs and containers of a Proxmox connection (`--connection`); one without an address takes `--address <name>=<ip>` |

```bash
setupvibe server machines import ssh-config
setupvibe server machines import ansible --project infra --environment prod --all --yes
```

The same machine coming from two sources becomes one when it has the same
Tailscale node ID, the same address and port, or an address equal to a tailnet
address or MagicDNS name. Two machines with the same SSH identity and different
addresses are not merged: the list warns, because cloned VMs can share a host
key.

## Confirming the identity

Before the first use, confirm the fingerprint of the machine:

```bash
setupvibe server machines trust vps-1 --dry-run
setupvibe server machines trust vps-1
```

The command reads the host keys the machine presents and shows the fingerprint
(`SHA256:...`). Check it with whoever runs the machine, through another
channel, and only then confirm. What you confirm goes to `known_hosts`. In a
script, pass the expected fingerprint with `--fingerprint`.

Every `ssh` of the module uses `StrictHostKeyChecking=yes`. If the identity
changes, the command stops, and there is no option to ignore it. The change
can be a reinstall, an address that now points at another machine or someone
in the middle. Check with whoever runs the machine. If the change is expected,
remove the old line and confirm again:

```bash
ssh-keygen -R 192.0.2.10
setupvibe server machines trust vps-1
```

## Passwords

- The SSH password is typed only at the prompt of `ssh` itself, in a terminal.
  That happens when you install a key on a machine that still takes only a
  password. SetupVibe never sees that password.
- The sudo password, when the Tailscale install needs it, is asked only in a
  hidden field of the CLI or the TUI, in a terminal, and stays in memory during
  the run. The web and the MCP refuse that machine and show the CLI command.
- After a key is installed, the login uses the key and the state read asks for
  no password.

## SSH keys

```bash
setupvibe server machines keys list
setupvibe server machines keys create deploy
setupvibe server machines keys install vps-1 --key ~/.ssh/deploy.pub
setupvibe server machines keys remove vps-1 --key ~/.ssh/antiga.pub --confirm-name vps-1
```

`keys create` runs `ssh-keygen` in a terminal and never overwrites a file.
`keys install` appends the public key to the `authorized_keys` of the machine
and tests the login with it. `keys remove` takes a key off only after checking,
with a real login, that another key of yours still gets in; the last key
stays.

## State

```bash
setupvibe server machines status --all
```

The command sends one fixed, read-only script without sudo to each machine,
eight at a time, with 15 seconds for each one. It brings system, uptime, CPU,
memory, disk, updates, Docker, Swarm and Tailscale, and stores the summary as
the last state. A machine that did not answer, has no confirmed identity or
only takes a password is left out, with the next step, and the command exits
with `PARTIAL` (10).

## Next step

The core computes one next step (`nextStep`) per machine from the last saved
reading, the saved fingerprint and the origins. This calculation never opens an
SSH or network connection, and gives the same result in the CLI, the API, the
MCP, the web and the TUI. A reading older than 24 hours is marked as old,
without changing the machine state. Disk usage asks for attention from 90%
upwards. A `.ts.net` name or a `100.64.0.0/10` address, as well as a Tailscale
origin or link, already counts as being on the tailnet.

When a machine has more than one reason, it gets only the first one in the
order below, from the most serious to up to date:

| Order | Step (`id`) | Level | What it means | Why it appears | Resolving command |
| --- | --- | --- | --- | --- | --- |
| 1 | `identity-changed` | `error` | Identity changed | The host key changed compared to `known_hosts` | `machines trust <name>` |
| 2 | `identity-unknown` | `warn` | Untrusted | The machine has no confirmed fingerprint yet | `machines trust <name>` |
| 3 | `needs-key` | `warn` | Needs a key | The machine does not accept an SSH key from this machine yet | `machines keys install <name> --key ~/.ssh/id_ed25519.pub` |
| 4 | `never-read` | `info` | Never read | The machine is in the list, but its state was never read | `machines status <name>` |
| 5 | `unreachable` | `error` | Not answering | The machine did not answer on the last read | `machines status <name>` |
| 6 | `access-failed` | `warn` | Refused or failed | Access was refused or the read failed for another reason | `machines show <name>` |
| 7 | `disk-full` | `error` | Disk almost full | Usage of `/` reached 90% or more on the last read | `machines ssh <name>` |
| 8 | `updates` | `warn` | Pending updates | The last read found packages ready to upgrade | `machines update <name>` |
| 9 | `tailscale` | `info` | Outside Tailscale | The machine is not on the Tailscale network | `machines tailscale install <name>` |
| 10 | `ok` | `ok` | Up to date | Answering, identity confirmed, disk below 90%, no pending updates and on Tailscale | `machines status <name>` |

For `identity-changed`, check the change with whoever runs the machine and
remove the old key with `ssh-keygen -R <address>` before confirming again with
`machines trust <name>`.

## Tailscale on several machines

```bash
setupvibe server machines tailscale install --tag staycloud --dry-run
setupvibe server machines tailscale install --tag staycloud --yes
setupvibe server machines tailscale use-address vps-1 --dry-run
```

The install works on Debian and Ubuntu, uses the official Tailscale repository
and puts each machine in the tailnet with a single use key, with
`tag:setupvibe`, which expires in 1 hour and arrives only on the stdin of the
SSH session. The credential stays on this machine (see
[Tailscale credential](tailscale-credential.md)). Then `use-address` moves the
machine to its tailnet address (`100.64.0.x`), checking first that the SSH
identity is the same.

## Daily actions

Once you confirm the identity of your machines, you can run daily work straight from the module:

```bash
setupvibe server machines ssh vps-1
setupvibe server machines run --tag staycloud --dry-run -- uptime
setupvibe server machines update --tag staycloud --yes
setupvibe server machines reboot vps-1 --confirm-name vps-1 --wait
setupvibe server machines remote-init vps-1 --user dev --ssh-key ~/.ssh/id_ed25519.pub --nopasswd --dry-run
setupvibe server machines ansible-inventory --project infra --environment prod --group web vps-1 --dry-run
setupvibe server machines runs --machine vps-1
```

The rules of these actions, in plain words:

- **Terminal and free command stay in the CLI and the TUI.** `machines ssh` and `machines run` do not exist on the web, the API or the MCP. A free command over the API or MCP would hand full control of the machine to a session or an agent. On the web, `/machines/<name>/terminal` shows the CLI command with a copy button.
- **Rebooting asks for the name of each machine.** `machines reboot` requires `--confirm-name` with every chosen name. It never reboots this machine, refuses to take down all Docker Swarm managers or break quorum in one request and, when this machine cannot read Swarm nodes, allows at most one manager at a time.
- **"Reboot requested" does not mean the machine is back.** Without `--wait`, the command finishes as soon as `systemctl reboot` is accepted. To confirm the machine came back online with the same SSH identity, pass `--wait` (up to 10 minutes).
- **Updating never removes packages.** `machines update` runs noninteractive `apt-get update` and `apt-get -y upgrade` on Debian and Ubuntu, keeping local config files and without `dist-upgrade` or package removals. Remote Arch and Omarchy stay out.
- **The sudo password enters only in a terminal.** When a machine asks for a sudo password, it is typed into a hidden field in the CLI or the TUI and stays only in memory during the run. The API refuses `sudo_secret` on every `machines` operation, because `sudo_secret` is the password of this machine, never of a remote one.
- **The `remote init` key is the `.pub` file.** `machines remote-init` accepts only the public key (`.pub`) in `--ssh-key`, never the private key, and runs without a Tailscale key. To join the tailnet afterwards, use `machines tailscale install`.
- **The history keeps only a clean summary.** `machines runs` reads `machine_runs` in `service.db` with action, origin (`cli`, `tui`, `web` or `mcp`), time, exit code, state and a clean summary of up to 4 KiB. It never stores the full output or secrets, keeps 90 days and at most 5,000 rows, and deletes them when the machine is removed from the list.

## What the module does not do

- It does not close ports, change the firewall or turn off public SSH. Once
  you use the tailnet address, that is up to you.
- Taking a machine out of the list (`machines remove`) changes nothing on the
  server or in `known_hosts`. To take your key off it, run
  `machines keys remove` first.
- A terminal and a free command never go through the web, the API or the MCP:
  they belong to the CLI and the TUI, in a terminal. Where the web does not do
  an action, it shows the CLI command with a copy button.
- The MCP only reads the list and the action history (`view: runs`), reads the
  state now, installs Tailscale and updates packages with confirmation.
  Terminal, free command, reboot, `remote init`, Ansible inventory, adding,
  importing, confirming identities, handling keys and switching addresses stay
  with a person.

## Where each part is

The 24 `machines` commands are in the manual of each edition:
[Remote](../../../remote/docs/en/cli.md),
[Server](../../../server/docs/en/cli.md),
[Linux](../../../linux/docs/en/cli.md) and
[Omarchy](../../../omarchy/docs/en/cli.md). The `machines` and
`machines_action` tools are in `mcp.md`, the Machines screen
(`--tab machines`) in `tui.md` and the `/machines` web page in the
[web service concept page](web-service-and-mcp.md).

Back to the [concepts](README.md).
