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

Or bring machines from where they already are. Every import shows the preview
first, writing nothing; then you choose with `--pick` or `--all`.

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

## What the module does not do

- It does not close ports, change the firewall or turn off public SSH. Once
  you use the tailnet address, that is up to you.
- Taking a machine out of the list (`machines remove`) changes nothing on the
  server or in `known_hosts`. To take your key off it, run
  `machines keys remove` first.
- A free command never goes through the web, the API or the MCP: it belongs to
  the CLI and the TUI, in a terminal. Today the module runs no free command;
  use `ssh` in the terminal. Where the web does not do an action, it shows the
  CLI command with a copy button.
- The MCP only reads the list, reads the state now and installs Tailscale with
  confirmation. Adding, importing, confirming identities, handling keys and
  switching addresses stay with a person.

## Where each part is

The 17 `machines` commands are in the manual of each edition:
[Remote](../../../remote/docs/en/cli.md),
[Server](../../../server/docs/en/cli.md),
[Linux](../../../linux/docs/en/cli.md) and
[Omarchy](../../../omarchy/docs/en/cli.md). The `machines` and
`machines_action` tools are in `mcp.md`, the Machines screen
(`--tab machines`) in `tui.md` and the `/machines` web page in the
[web service concept page](web-service-and-mcp.md).

Back to the [concepts](README.md).
