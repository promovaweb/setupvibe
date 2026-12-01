# Remote edition CLI

The Remote CLI prepares the machine, chooses items and diagnoses the base.
Every command starts with `{{bin}}`; without the prefix, the binary uses the
saved edition. The full tree, with every option and exit code, comes from
`{{bin}} --help` and `{{bin}} --skill reference`.

## Conventions

- Options accept `--key value` and `--key=value`.
- `--` ends option parsing; what follows is an argument.
- Output for a consumer goes to stdout; progress and errors go to stderr.
- `--json` returns the envelope `{ ok, command, data }` or `{ ok, command, error }`.
- Commands that change the machine accept `--dry-run`, which shows the plan
  without executing it.
- Enter account passwords at the hidden prompt or use `--password-stdin`.
  `--ssh-key` accepts a public key or the path to its file.

The edition is saved once and applies to the next sessions:

```bash
setupvibe edition set remote
{{bin}} system
```

## Preparing the machine

`init` is the entry point of the edition. It requires Debian or Ubuntu without
a graphical session, including a Debian guest in WSL 2 or QEMU. Root must name
the working account with `--user`; a regular user only prepares their own
account.

```bash
{{bin}} init --user dev --ssh-key ./dev.pub --dry-run
{{bin}} init --user dev --ssh-key ./dev.pub
{{bin}} init --user dev --ssh-key ./dev.pub --password-stdin
{{bin}} init --user dev --ssh-key ./dev.pub --nopasswd
{{bin}} init --user dev --config ./respostas.json --non-interactive --yes
```

The plan lists the packages that already exist, the ones that are missing and
the steps. Without `--dry-run`, the command installs the base through APT,
creates or adopts the account, authorizes the key, verifies sudo, installs mise
and Starship, writes the shell blocks, sets the login shell to Zsh and runs
`doctor` as the working user. `--password-stdin` reads one stdin line.
`--nopasswd` only applies to a new key-only account and never changes an
existing policy. The `next` field says how to continue when an external step is
pending.

Automatic installation follows the same path:

```bash
{{bin}} auto --dry-run
{{bin}} auto --profile essencial
```

## Choosing items

```bash
{{bin}} list
{{bin}} list --category ai --check
{{bin}} install node php --dry-run
{{bin}} install node php
{{bin}} check
{{bin}} update --dry-run
{{bin}} remove php --yes
```

`list` shows each item status on the system. `install` resolves dependencies,
installs through the inventory method and checks the binary on the target user
PATH. `check` compares with the pinned version. `update` replaces the versions
that changed in the binary inventory. `remove` takes out what SetupVibe
installed; add `--include-native` to also remove a system package and
`--force` when another item depends on it.

For a tool outside the inventory:

```bash
{{bin}} install --external terraform@1.13.4
{{bin}} remove --external terraform --yes
```

## Diagnosing

```bash
{{bin}} doctor
{{bin}} doctor --json
{{bin}} doctor --fix
{{bin}} report --output ./setupvibe-report.md
```

The Remote `doctor` checks runtime, init, the base (Git, Zsh, mise, Starship and
Tailscale), the chosen items and SetupVibe 1 leftovers. It tells a stopped
daemon, a pending pairing and a device waiting for tailnet approval apart.
`--fix` applies only the safe fixes. `report` writes a Markdown file without
secrets to attach to an issue.

## Private network

```bash
{{bin}} tailscale status
{{bin}} tailscale netcheck
{{bin}} tailscale login
{{bin}} tailscale serve add --port 3000 --path /app
{{bin}} tailscale serve list
{{bin}} tailscale serve remove --path /app
```

`login` shows the URL and QR on the connected terminal. Without a TTY or with
`--json`, it returns the state and the instruction to continue. `serve add`
publishes a loopback HTTP service on a private route and checks the rule read
back from the client; `--http` uses the tailnet port 80. `serve remove` deletes
only the given route.

## Account, access and shell

```bash
{{bin}} user list --json
{{bin}} user list dev --json
{{bin}} user create dev --sudo --ssh-key ~/.ssh/id_ed25519.pub
{{bin}} user sudo dev --nopasswd --dry-run
{{bin}} user nopasswd dev --remove
{{bin}} ssh copy-id dev@203.0.113.10 --port 2222
{{bin}} shell apply --dry-run
{{bin}} migrate --dry-run
```

Run account commands as a regular user. `user list` returns all NSS accounts, including services and root, in `data.users`. With an exact name it returns `data.account`. Fields restricted by Linux are omitted.

`user create NAME` creates an ordinary login. For administrative access, scripts that relied on implicit sudo must add `--sudo` or choose `--nopasswd` for passwordless sudo. All three modes require a local password. Enter and confirm it at the prompt, or pipe one line with `--password-stdin`. `--ssh-key` accepts a public key or its file. Preview changes with `--dry-run`.

A new login requires an unused home directory and no existing SetupVibe sudo rule for its name.

For an existing login, `user sudo NAME` adds ordinary sudo and removes the SetupVibe passwordless rule. Add `--nopasswd` to grant passwordless sudo. `user nopasswd NAME --remove` removes only that rule. Other groups and policies are preserved.

`ssh copy-id` authorizes your key
on another server. `shell apply` reapplies the shell blocks and `shell remove`
takes them out. For a machine that came from SetupVibe 1, see
[migration.md](migration.md).

## Maintaining the program

```bash
{{bin}} upgrade --check
{{bin}} upgrade
{{bin}} self uninstall --dry-run
{{bin}} self uninstall --yes
{{bin}} docs cli --lang en
{{bin}} mcp --list --json
{{bin}} mcp install --dry-run
```

`upgrade` replaces the binary with the channel version, verified against
SHA256SUMS and, when cosign is installed, its signature. `self uninstall`
removes only the parts SetupVibe controls. `docs` prints the embedded topics and
`mcp install` registers the server in the agent clients.

## Shared reference

The commands that read and write preferences, credentials, updates and
completions are the same core commands. Instead of repeating every table here,
the binary publishes the generated reference:

```bash
{{bin}} --help
{{bin}} --skill reference
{{bin}} --skill inventory
{{bin}} docs inventory
{{bin}} config schema
```

The `reference` topic lists commands, options and exit codes of this edition
tree. The `inventory` topic brings the profiles and items by category.
[configuration.md](configuration.md) covers the state files and environment
variables; [exit-codes.md](exit-codes.md) covers the code table.
