# Tutorial: update SetupVibe 2

Updating SetupVibe has two parts: swapping the binary and applying the versions
the new list pins. This tutorial walks both, shows how to update one item alone
and what to do when an update leaves something broken.

## What you will get

At the end, you know how to:

- check the binary version and the version available on the channel;
- swap the binary for the newest release, with the checksum checked;
- see which items changed their pinned version;
- update one item or the whole selection;
- check the result with `check` and `doctor`;
- roll back to a previous version when you need to.

## Before you start

- SetupVibe already installed, with `init` completed. If it is not installed
  yet, follow the [install tutorial](01-install.md).
- The account that installed the binary. When it is in `/usr/local/bin`, the
  swap needs write permission in that directory.
- A terminal with access to `github.com`. `upgrade` downloads the release
  binary.
- A copy of the current selection, if the machine has items you do not want to
  lose:

```bash
setupvibe linux config export selecao-antes.json
```

The file carries no credential and serves to repeat the selection on another
machine or to check what changed later.

## Step 1. See what is installed

Start with the version and the platform:

```bash
setupvibe --version
setupvibe linux about
```

```text
setupvibe 2.0.0-dev.105
```

```text
SetupVibe Linux v2.0.0-dev.105
Development environment on Linux with a graphical session: Debian, Ubuntu, Linux Mint and Zorin.

Binary

  Executable  /home/ana/.local/bin/setupvibe
  Runtime     Bun 1.4.5
  Platform    linux-x64
  System      Debian GNU/Linux 13 (trixie) · x64 · remote-headless
  Data        /home/ana/.setupvibe
```

The `Platform` field matters: `upgrade` downloads the binary for that system and
architecture pair.

Then check the selection and the state of each item:

```bash
setupvibe linux list --check
```

`list` shows the pinned version and the state; with `--check`, it also runs the
check of each selected item. An `outdated` item is the one `update` will swap.

## Step 2. See whether there is a new binary version

```bash
setupvibe linux upgrade --check
```

```text
✓ setupvibe 2.0.0-dev.105 is the latest stable release.
```

When a newer version exists, the output points to the command:

```text
↑ 2.0.0-dev.105 → 2.0.0-dev.105. Run: setupvibe upgrade
```

The channel comes from `config.json` and can be changed for this run only:

```bash
setupvibe linux upgrade --check --channel beta
```

The `beta` channel serves to test a version before the stable one.

## Step 3. Update the binary

```bash
setupvibe linux upgrade
```

```text
✓ setupvibe 2.0.0-dev.105 → 2.0.0-dev.105 (/home/ana/.local/bin/setupvibe); signature verified with cosign.
```

The check is the same as the installer: `SHA256SUMS` and, when `cosign` exists,
the Sigstore signature of that file. A diverging signature stops the swap and
the old binary stays in place. Without write permission in the directory, the
command exits with 7, `PERMISSION`.

If the binary runs as a service on the Remote, Linux, Omarchy or Server
editions, the running process keeps the old version until it restarts.
`service status` reports the version on disk and the restart command:

```bash
setupvibe linux service status
sudo systemctl restart setupvibe
```

On a regular account, `status` itself shows `sudo systemctl restart setupvibe`.

## Step 4. See what changed in the items

`update` does not query the internet. It compares the selection with the list of
the running binary and shows only the items whose pinned version changed. Run
the plan first:

```bash
setupvibe linux update --dry-run
```

When nothing changed, the output is short:

```text
✓ Every selected item matches the inventory.
```

When there are new items, the plan lists each one with the source and the target
version. Read it before applying: the target version is the one this binary
pins, not the vendor's latest.

## Step 5. Update one item

To handle one item at a time, name the id:

```bash
setupvibe linux update node --dry-run
setupvibe linux update node
setupvibe linux check node
```

`check` confirms the item is at the pinned version and answers with 0 when it
matches. An item installed with `install --external` does not go into `update`;
it is updated by the tool itself or by a new `install --external`.

## Step 6. Update everything

```bash
setupvibe linux update
```

Each item is updated and checked. The complete result stays in
`~/.setupvibe/logs/`, with one event per line. The exit codes that matter:

| Exit code | Situation | Next action |
| --- | --- | --- |
| 0 | everything updated and checked | open a new shell |
| 10 `PARTIAL` | part of the items failed | read the log and `doctor` |
| 12 `ROOT` | run as root on an edition that refuses it | run as your account |
| 13 `SUDO_PASSWORD` | sudo asks for a password without a terminal | run in the terminal or create the rule with `user nopasswd <account>` |
| 30 `LOCKED` | another run is in progress | wait for the process to finish |

On the `windows` edition, `update` answers with 11, `UNSUPPORTED_SYSTEM`,
because the adapter does not update the kit yet. Update the item through its
provider (WinGet, Chocolatey, Windows capability or npm) and confirm with
`setupvibe windows check`. On `wsl`, `update` exists inside the distro, with
`setupvibe remote update`.

## Step 7. Check with `check` and `doctor`

```bash
setupvibe linux check
setupvibe linux doctor
```

`check` answers 0 when every selected item matches and 10 when one fails.
`doctor` looks at the whole machine: runtime, state, prerequisites, items and
SetupVibe 1 leftovers. `✓` is approved, `!` is a warning and `✗` is a problem.

A `fail` finding makes `doctor` exit with 3, `CONFIG`, even when the others are
approved. Read the text next to the symbol before treating the code as a
configuration failure.

To fix what is safe, use:

```bash
setupvibe linux doctor --fix --dry-run
setupvibe linux doctor --fix
```

`--fix` creates `~/.local/bin`, fixes the mode of the state folder and rewrites
the shell block. What needs a choice from you stays listed with the command that
solves it.

## Roll back when something fails

`upgrade` replaces the binary and does not keep the previous one. To go back,
reinstall the version that worked and reinstall the affected items with it.

1. Reinstall the binary at the previous version, downloading the installer
   again:

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_VERSION=2.0.0-dev.105 sh install.sh --edition linux
```

1. Reinstall the item at the version pinned by the reinstalled binary:

```bash
setupvibe linux install node --force
setupvibe linux check node
```

`--force` reinstalls the version pinned by the running binary, even when the
item already passes its check. An item that comes from a system package may
refuse an older version in the manager; in that case, follow the output and the
troubleshooting topic of the edition.

1. If the failure came from the shell block, restore the original copy.
`shell apply` keeps the previous file in `~/.setupvibe/backups/` before the
first change:

```bash
ls ~/.setupvibe/backups/
```

1. If the machine ended in a state you cannot explain, attach the `doctor`
report to the last lines of the log before touching it again:

```bash
setupvibe linux report --output report.md
tail -n 40 ~/.setupvibe/logs/*.log
```

The report masks values of sensitive variables. It does not replace the whole
log when the problem depends on detail.

1. As a last resort, `self uninstall` removes the shell blocks, the sudo rule,
the binaries and the state files in `~/.setupvibe/`. The backups and the
Portainer data stay; with `--keep-data`, only the `shell` folder goes.

```bash
setupvibe linux self uninstall --dry-run
setupvibe linux self uninstall --keep-data --yes
```

## Coming from SetupVibe 1

On a machine prepared by SetupVibe 1, `migrate` converts the shell and keeps
your lines. Updating the binary does not erase what the old version left behind.

```bash
setupvibe linux system
setupvibe linux migrate --dry-run
```

`system` shows the finding and `doctor` repeats it with the command that solves
it. The `migrate` plan lists the files that change and the duplicates found;
read it before running:

```bash
setupvibe linux migrate
setupvibe linux migrate --remove-legacy go,rbenv
```

Without a terminal, name in `--remove-legacy` what may go, or use `all`.
Linuxbrew stays, because other formulas may depend on it. At the end, the
`config.json` records `migratedFromV1`.

On Omarchy, which has no `migrate`, use `setupvibe omarchy list` and
`setupvibe omarchy shell apply`. On `wsl`, use `setupvibe remote migrate` inside
the distro. The chapter
[Coming from SetupVibe 1](../../user/10-vindo-do-setupvibe-1.md) (Portuguese)
shows what each trace means and what to check afterwards.

## Common problems

| Output | Likely cause | What to do |
| --- | --- | --- |
| `is the latest stable release` | there is no new version | nothing to do |
| exit code 5 `NETWORK_OR_API` | network, proxy or `version.json` down | check the connection and repeat |
| exit code 7 `PERMISSION` | no write access in the binary directory | run with permission or reinstall in your own folder |
| exit code 3 `CONFIG` in `doctor` | one `fail` finding | read the text and apply the indicated command |
| `Every selected item matches the inventory` | no item changed its pinned version | the new binary brought no new version |
| exit code 10 `PARTIAL` | part of the items failed | read `~/.setupvibe/logs/` and the `report` |
| `update` exits with 11 on Windows | the edition does not update the kit yet | use the item provider and confirm with `check` |
| `Running from source` in `upgrade` | the binary was called by a script, not compiled | use the installed executable |

## Where to go next

- [Maintenance](../../user/06-manutencao.md) (Portuguese): `doctor`, `report`,
  logs, selection export and removal.
- [Items and pinned versions](../../user/03-itens-e-versoes.md) (Portuguese):
  what an item version means and when `update` acts.
- [Automatic installation](../../user/02-instalacao-automatica.md) (Portuguese):
  repeating the selection with `config import` and `auto --config`.
- [Coming from SetupVibe 1](../../user/10-vindo-do-setupvibe-1.md)
  (Portuguese): the complete migration.
- [Tutorial: install SetupVibe 2](01-install.md): the walkthrough for a new
  machine.
- The guide of your edition in [editions/](../editions/README.md), with the common
  problems of that system.
