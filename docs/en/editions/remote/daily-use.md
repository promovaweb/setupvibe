# Daily use of the Remote edition

This guide covers ongoing maintenance on a Remote machine: updating the binary and tools, checking the environment, removing items, exporting settings, migrating from SetupVibe 1 and troubleshooting common issues.

## Update the binary and tools

SetupVibe separates updating the executable itself (`upgrade`) from updating the pinned catalog tools (`update`):

```bash
setupvibe remote upgrade --check
setupvibe remote upgrade
setupvibe remote update --dry-run
setupvibe remote update
```

`upgrade` downloads the new release, verifies SHA-256 and the Sigstore signature and replaces the binary. Then `update` aligns installed tools with the pinned versions of the new release. Reference: [`upgrade`](../../../../remote/docs/en/cli.md#upgrade), [`update`](../../../../remote/docs/en/cli.md#update).

## Verify the environment

Use `doctor` to inspect the runtime, shell, `mise`, service and Tailscale; use `check` to validate installed versions and `show` to inspect paths, dependencies and links for an item.

```bash
setupvibe remote doctor
setupvibe remote check
setupvibe remote check node php
setupvibe remote show node
setupvibe remote report --output setupvibe-report.md
```

Reference: [`doctor`](../../../../remote/docs/en/cli.md#doctor), [`check`](../../../../remote/docs/en/cli.md#check), [`show`](../../../../remote/docs/en/cli.md#show), [`report`](../../../../remote/docs/en/cli.md#report).

## Remove items, shell blocks or SetupVibe itself

Always run `--dry-run` before removing anything to inspect what leaves and whether dependents exist:

```bash
setupvibe remote remove node --dry-run
setupvibe remote remove node
setupvibe remote shell remove --dry-run
setupvibe remote self uninstall --dry-run
```

`shell remove` strips only the SetupVibe-managed blocks without touching your own shell config outside them. `self uninstall` previews removing the binary and state files. Reference: [`remove`](../../../../remote/docs/en/cli.md#remove), [`shell remove`](../../../../remote/docs/en/cli.md#shell-remove), [`self uninstall`](../../../../remote/docs/en/cli.md#self-uninstall).

## Backup and migration

### Export and import settings

Export `settings.json` and your item selection to replicate on another VPS (the encrypted credentials vault is never exported in plain text):

```bash
setupvibe remote config export > setupvibe-backup.json
setupvibe remote config import setupvibe-backup.json --dry-run
```

Original shell files before the first edit are preserved in `~/.setupvibe/backups/`. Reference: [`config export`](../../../../remote/docs/en/cli.md#config-export), [`config import`](../../../../remote/docs/en/cli.md#config-import).

### Migrate from SetupVibe 1

If the machine had SetupVibe 1 installed, preview the conversion plan with `migrate --dry-run` before applying:

```bash
setupvibe remote migrate --dry-run
setupvibe remote migrate
```

Reference: [`migrate`](../../../../remote/docs/en/cli.md#migrate), [migration guide](../../../../remote/docs/en/migration.md).

## Common issues

| Symptom | Command that confirms | Fix |
| --- | --- | --- |
| Exit code 11 (`UNSUPPORTED_SYSTEM`) on `init` or `auto` | `setupvibe remote system` | Confirm the system is headless Debian 12+ or Ubuntu 24.04+. On desktop Linux, use `setupvibe linux`. |
| Exit code 12 (`ROOT`) | `id -u` | You ran a command other than `remote init` as root. Switch to the work account (for example `su - dev` or a new SSH session). |
| Exit code 15 (`EDITION_REQUIRED`) | `setupvibe edition` | No saved edition. Run `setupvibe edition set remote` or pass the `remote` prefix. |
| `setupvibe` not found in the shell | `echo "$PATH"` | Add `~/.local/bin` to `PATH` (`export PATH="$HOME/.local/bin:$PATH"`) or run `setupvibe remote shell apply`. |
| `doctor` reports tailnet pending or offline | `setupvibe remote tailscale status` | Run `setupvibe remote tailscale login` in an interactive SSH terminal and approve the device in the Tailscale admin console. |
| `install` or `update` exits with code 3 | `setupvibe remote doctor` | `init` has not prepared the account yet or `mise` is missing. Run `setupvibe remote init`. |

More symptoms in [troubleshooting](../../../../remote/docs/en/troubleshooting.md) and all codes in [exit codes](../../../../remote/docs/en/exit-codes.md).

Back to [Remote edition](README.md) or the [main documentation](../../README.md).
