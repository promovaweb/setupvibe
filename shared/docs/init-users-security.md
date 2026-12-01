# init, users and security

Commands of the `setupvibe` executable that prepare a machine.
They implement sections 3, 6, 12, 17 and 18 of the specification. Every
command that changes the machine accepts `--dry-run`, which prints the plan
without running it.

## Execution model (`shared/exec/runner.ts`)

Work is a list of steps. Each step has commands (argv arrays, never shell
strings), an optional `skipIf` command and an optional code action, such as a
verified download. Privileged commands run through `sudo -n` with
`DEBIAN_FRONTEND=noninteractive`, `NEEDRESTART_MODE=a`, `NONINTERACTIVE=1` and
`CI=1`. Independent steps continue after a failure. Account plans stop when a prerequisite
fails, so a failed creation or group assignment cannot grant sudo in a later step.
The command exits with `PARTIAL` (10) and logs each executed step. Network commands (Git
clones and fetches, `mise use`, APT, Omarchy and Homebrew installs) and
downloads are retried three times, waiting 2, 4 and 8 seconds.

## Install methods (`shared/install/methods.ts`)

`itemSteps(item, system)` turns the resolved install entry into steps:

| Method | Steps |
| --- | --- |
| `native` | APT, `omarchy pkg add` or Homebrew; a `repository` is added first, after its key fingerprint matches the inventory |
| `mise` | `mise use --global <tool>@<version>` or an isolated `mise install php@8.6.0` on Omarchy |
| `brew`, `winget` | Homebrew formula or cask; WinGet ids, skipped when already installed |
| `git` | clone and check out the pinned commit, tmux plugins included |
| `archive` | download, SHA-256 check and extraction |
| `installer` | official installer downloaded and run with its arguments |
| `composer`, `gem` | pinned package versions |

mise itself is installed by `init` from the GitHub release, verified against
the release `SHASUMS256.txt`.

## `init`

Checks privileges, free disk space (10 GB for Desktop and Omarchy,
5 GB for Server), memory, UTF-8 locale, network and clock, and Windows
component store health. Server accepts root on Linux. Desktop and Omarchy
require a regular user. Then it installs inventory items marked
`initOnly` (build dependencies and mise) and writes the `init` record to
`config.json`. Exit codes: `ROOT` (12), `UNSUPPORTED_SYSTEM` (11),
`DISK_SPACE` (14), `NETWORK_OR_API` (5), `PARTIAL` (10).

In a terminal, init asks once for the Git name and e-mail when Git has none
and saves them in `config.json`. On a machine set up by SetupVibe 1 or by
hand, it builds the first `selection.json` from the items that already pass
their check, marked `adopted`. `remove` keeps adopted items unless `--force`,
because SetupVibe did not install them.

## Linux accounts

`user list` enumerates NSS accounts with `getent passwd`. The CLI and the
Users module share the account operations on Desktop, Server, Omarchy and Remote.
`user list NAME --json` returns one account and the details the operator can read.
`user create NAME` creates an ordinary account. Pass `--sudo` for administrative
access or `--nopasswd` for passwordless sudo. Creation requires a confirmed local
password in the TUI or terminal. Both interfaces accept an optional public SSH key. Scripts supply a single line over a pipe with
`--password-stdin`. The installer also requires a password for a new working user.
Existing installation scripts that relied on implicit sudo must pass `--sudo`.

`user sudo NAME` adds an existing account to the administrative group
(`wheel` on Omarchy) and removes SetupVibe’s passwordless rule. Add
`--nopasswd` to install the validated rule. Other sudo policies remain
effective. The automatic installer explicitly requests administrative access
for its working account.

## `security apply`

The security module: UFW denying incoming traffic except SSH (and the Swarm
ports with `--swarm` on the server), the fail2ban sshd jail, automatic
security updates on Debian and Ubuntu, NTP sync and an optional
`--timezone`. SSH moves to key-only login with
`/etc/ssh/sshd_config.d/10-setupvibe.conf` only when the current user has an
authorized key; the file passes `sshd -t` before the service reloads.
When Server detects a local graphical session, it asks before applying this
module. Preview it with `setupvibe server security apply --dry-run`. In an
unattended run, pass `--confirm-security` after reviewing the plan.

Before the first change, the module records the previous state in
`~/.setupvibe/state/security.json`: whether UFW and fail2ban were active and
which of its configuration files already existed. Later runs keep that first
record.

## `security remove`

Undoes the module from that record. It deletes the files SetupVibe created
(the SSH drop-in, after `sshd -t`, the fail2ban jail and the automatic
updates setting), turns fail2ban and UFW off when they were off before and
deletes the record. Files that existed before stay, and the packages remain
installed. Without a record it exits with `CONFIG` (3).

## `swarm token [worker|manager]` (server)

Prints the join token of a Swarm manager on stdout alone, ready for
`TOKEN=$(setupvibe server swarm token)`. `--rotate` replaces the token first.
On a machine that is not a manager it exits with `CONFIG`.
