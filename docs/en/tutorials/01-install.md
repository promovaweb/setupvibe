# Tutorial: install SetupVibe 2

This tutorial takes a new machine to the first set of tools installed and
checked. Every step shows the exact command and what should appear on the
screen. The path is the same in every edition; the prefix and what each system
accepts change.

## What you will get

At the end, the machine has:

- the `setupvibe` binary with its version and checksum checked;
- the edition of the system saved as the default for your account;
- the build prerequisites and mise installed by `init`;
- the first items of the list installed, at the pinned version;
- `check` and `doctor` answering without a failure.

Average time: 10 to 25 minutes, depending on the network and the number of
items.

## Before you start

- A terminal on the machine where SetupVibe will run. On the Linux, macOS and
  Omarchy editions, your regular account, not root. Server accepts root; Remote
  accepts root only to create the working account.
- HTTPS access to `github.com` and to the project releases. On a corporate
  network, `curl` honours `HTTPS_PROXY` and `auto` accepts `--ca-file`.
- `curl` and `ca-certificates` on a minimal Debian or Ubuntu image.
- At least 10 GB free in the home folder, or 5 GB on Server. `init` checks this
  and stops before changing the machine when space is short. Memory below
  2 GB raises a warning, and the `remoto` profile adds swap.

The minimum system versions are in the [editions](../getting-started/choose-an-edition.md) table and in
the chapter [Installation and first use](../../user/01-instalacao-e-primeiro-uso.md#o-que-a-máquina-precisa)
(Portuguese).

## Step 1. Pick the edition

The edition is defined by the machine, not by taste. The prefix chooses the
item list, the refusals and the screens.

| Your machine | Edition | First command |
| --- | --- | --- |
| VPS or Debian/Ubuntu machine without a screen | `remote` | `setupvibe remote init --user dev --dry-run` |
| Debian inside WSL 2 | `remote`, inside the distro | `setupvibe remote init --dry-run` |
| Mac with macOS 12 or later | `macos` | `setupvibe macos init --dry-run` |
| Windows 11 PC, to use Windows itself | `windows` | `setupvibe windows init --dry-run` |
| Windows 11 PC, to have a Debian in WSL 2 | `wsl` | `setupvibe wsl init --dry-run` |
| Omarchy station | `omarchy` | `setupvibe omarchy init --dry-run` |
| Debian, Ubuntu, Mint or Zorin PC with a graphical session | `linux` | `setupvibe linux init --dry-run` |
| Application server or Docker Swarm node | `server` | `setupvibe server init --dry-run` |

If you are unsure, run `setupvibe` in a terminal and pick from the menu. The
TUI suggests an edition for the machine and only writes it after you confirm.
To compare the refusals of each one, read [Choose an edition](../getting-started/choose-an-edition.md).

## Step 2. Download and check the binary

On Linux and macOS, the installer reads the channel version, downloads the
release binary, checks `SHA256SUMS` and, when `cosign` is on the machine, the
Sigstore signature of the file.

Start with the preview, which changes nothing:

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install.sh --edition linux
```

The output names the version, the binary, the checksums file and the target:

```text
version=2.0.0-dev.102
binary=https://github.com/promovaweb/setupvibe/releases/download/v2.0.0-dev.102/setupvibe-linux-x64
checksums=https://github.com/promovaweb/setupvibe/releases/download/v2.0.0-dev.102/SHA256SUMS
install=/home/ana/.local/bin/setupvibe
```

With the target checked, install:

```bash
sh install.sh --edition linux
```

```text
Downloading setupvibe 2.0.0-dev.102 for linux-x64...
Signature of SHA256SUMS verified with cosign for v2.0.0-dev.102.
Installed /home/ana/.local/bin/setupvibe (2.0.0-dev.102).
```

The signature line appears only when `cosign` exists. Without it, the check
stays on SHA-256. The target is `~/.local/bin` on a regular account and
`/usr/local/bin` as root. When the folder is not on `PATH`, the installer says
so instead of editing your shell.

Check the version:

```bash
setupvibe --version
```

```text
setupvibe 2.0.0-dev.102
```

The `beta` channel serves to test a version before the stable one and uses the
same verification:

```bash
SETUPVIBE_CHANNEL=beta sh install.sh --edition linux
```

To pin a published version, use `SETUPVIBE_VERSION`, for example
`SETUPVIBE_VERSION=2.0.0-dev.46 sh install.sh --edition linux`. The installer
checks the version and refuses an invalid format before downloading.

## Step 3. Open it the first time and save the edition

In a real terminal, `setupvibe` with no arguments opens the TUI. With no saved
edition, it opens the edition choice and suggests the one for the machine.
Confirm it and SetupVibe writes the preference to `~/.setupvibe/edition.json`.

To register it from the CLI, without opening the TUI:

```bash
setupvibe edition set linux
setupvibe edition
```

```text
Saved edition: linux
```

From then on, a command without a prefix uses that edition and says so on
stderr:

```text
Using saved edition: linux.
```

For one specific run, write the prefix in the command, such as
`setupvibe server doctor`. The prefix applies to that line only. On macOS and
Windows, with no saved edition, the binary uses `macos` and `windows`; on the
other systems, commands without an edition exit with 15, `EDITION_REQUIRED`.

## Step 4. Prepare the machine with `init`

`init` installs the build dependencies and mise, writes the first record and
stops. It does not install the rest of the list. Run the plan first:

```bash
setupvibe linux init --dry-run
```

The first lines check the environment, and the plan lists every step:

```text
Requirements

✓ user: not root
✓ disk: 74.0 GB free (minimum 10 GB)
✓ memory: 20.5 GB
✓ locale: en_US.UTF-8
✓ network: github.com reachable
✓ clock: 8 s from the server

init (dry run)

1. Refresh the package index
   $ sudo apt-get -o DPkg::Lock::Timeout=600 update
2. Install build-essential, git, curl, wget, unzip, xz-utils, file, procps, ca-certificates, gnupg, libssl-dev, … with the system package manager
```

A skipped step appears with the condition that dismisses it, such as a package
that is already present. Read the plan and run it:

```bash
setupvibe linux init
```

`init` may ask for the sudo password and, on a machine with no Git identity,
asks for the name and e-mail once. A step that fails does not stop the others:
the command ends with 10, `PARTIAL`, and lists what is still pending.

## Step 5. Install the first items

See the list of your edition before choosing. The middle column is the version
this binary installs, not the one on the machine.

```bash
setupvibe linux list
setupvibe linux list --category languages
```

```text
Languages

  ● node                   24.22.3       installed
  ◐ python                 3.14.10       other (/usr/bin/python)
  ○ uv                     0.13.7        available
```

Start with the terminal environment: `zsh`, `starship` and `tmux`. The plan
shows the dependencies that come along and the order:

```bash
setupvibe linux install zsh starship tmux --dry-run
```

```bash
setupvibe linux install zsh starship tmux
```

Each item is installed and checked before it joins the selection. An item that
already passes its check is skipped and the reason appears in the output. To
reinstall a broken item, use `--force`.

A tool outside the list goes in through mise, with its version recorded in
`~/.setupvibe/external.json`:

```bash
setupvibe linux install --external terraform@1.13.4
```

## Step 6. Let `auto` do the rest

`auto` walks the whole installation without questions. It serves a machine that
must match another one or that has nobody to answer. Without `--profile`, every
item compatible with the system goes in.

```bash
setupvibe linux auto --dry-run
setupvibe linux auto --profile essencial
```

The `essencial` profile repeats the TUI default selection. The `remoto` profile
adds the working access: `tailscale`, `mosh`, `openssh-server` and, on Linux,
`linger`, `swap`, `ufw`, `fail2ban`, `unattended-upgrades` and `time-sync`.
`--only` and `--exclude` adjust the selection. The dependencies of an item come
along unless you exclude one of them.

To review it in a file, use `--plan`:

```bash
setupvibe linux auto --plan /tmp/plano.json
```

The complete result stays in `~/.setupvibe/last-run.json`, with the status of
each item. The log stays in `~/.setupvibe/logs/`.

If the system asks for a restart, `auto` exits with 20, `REBOOT_PENDING`. Reboot
and run it again, or pass `--reboot` to restart and continue by itself.

## Per system

### Debian and Ubuntu without a screen

Pick `remote` for development over SSH or `server` for an application server.
As root on Remote, name the working account:

```bash
setupvibe remote init --user dev --ssh-key ./dev.pub --dry-run
setupvibe remote init --user dev --ssh-key ./dev.pub
```

Then log in as `dev` and run `setupvibe remote doctor`. The full guide is in
[Remote](../editions/remote/README.md).

### Application server

Server runs as root. On the other editions, commands refuse root, except the
Remote `init`, which uses root to create the working account. `init` prepares
the dependencies and mise; the security module and Docker Swarm go in through
`auto` or through `security apply`.

```bash
setupvibe server init --dry-run
setupvibe server init
setupvibe server auto --dry-run
```

The installer with `--edition server` also creates the `setupvibe-server` link.
The full guide is in [Server](../editions/server/README.md).

### macOS

In Terminal, install with `--edition macos`. The steps that need sudo only run
with `--allow-elevation`; without it, the Command Line Tools open the
`xcode-select --install` graphical dialog.

```bash
sh install.sh --edition macos
setupvibe macos init --dry-run
setupvibe macos init --allow-elevation
```

The full guide is in [macOS](../editions/macos/README.md).

### Windows

In PowerShell, the installer is another one. It writes to
`%LOCALAPPDATA%\Programs\SetupVibe` and adds the folder to the user `PATH`.

```powershell
irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1 | iex
setupvibe --version
setupvibe windows init --dry-run
setupvibe windows init --allow-elevation
```

Administrator operations need `--allow-elevation` or an elevated PowerShell.
The full guide is in [Windows](../editions/windows/README.md).

### WSL

The `wsl` edition runs on the Windows host and manages the distros. The same
binary as the `windows` edition serves; the difference is the prefix.

```powershell
setupvibe wsl doctor
setupvibe wsl init --dry-run
setupvibe wsl init
setupvibe wsl distro provision Debian --user ana --ssh-key $HOME\.ssh\vps-dev.pub
```

`init` enables WSL 2 and creates or adopts Debian. `distro provision` installs
the binary inside the distro and runs `setupvibe remote init`. The full guide is
in [WSL](../editions/wsl/README.md).

### Omarchy

Omarchy is a complementary layer: it does not replace the shell, the prompt,
Tmux, Docker or the mise configuration. `init` adds the dependencies that are
missing.

```bash
sh install.sh --edition omarchy
setupvibe omarchy init --dry-run
setupvibe omarchy init
setupvibe omarchy list
```

The full guide is in [Omarchy](../editions/omarchy/README.md).

## How to check it worked

Run the item check and the machine diagnosis:

```bash
setupvibe linux check
setupvibe linux doctor
```

`check` compares each selected item with the pinned version and answers with 0
when everything matches and 10 when something fails. `doctor` checks the
runtime, the state, the prerequisites, the items and the SetupVibe 1 leftovers.
`✓` is approved, `!` is a warning and `✗` is a problem.

Finally, open a new shell. The SetupVibe block loads mise, Starship and the
aliases. Check that the tools answer in the terminal:

```bash
zsh --version
starship --version
tmux -V
```

If the new shell does not find an item, run `setupvibe linux check <item>` and
read the expected version line before reinstalling.

## Common problems

| Output | Likely cause | What to do |
| --- | --- | --- |
| `setupvibe: command not found` | `~/.local/bin` is not on `PATH` | open a new terminal or add the folder to `PATH` |
| exit code 3 with `init has not been completed` | an item command before `init` | run `setupvibe <edition> init` |
| exit code 11 `UNSUPPORTED_SYSTEM` | system, version or architecture outside the list | check the [editions](../getting-started/choose-an-edition.md) table |
| exit code 12 `ROOT` | run as root on an edition that refuses it | run as your account; Server accepts root |
| exit code 14 `DISK_SPACE` | less than 10 GB free on Linux | free space and repeat |
| exit code 15 `EDITION_REQUIRED` | command without an edition and no saved preference | write the prefix or run `setupvibe edition set` |
| exit code 20 `REBOOT_PENDING` | the system asks for a reboot | reboot and repeat the command |
| exit code 10 `PARTIAL` | one step failed and the others went on | read `~/.setupvibe/logs/` and run `doctor` |
| `checksum mismatch` in the installer | the downloaded file does not match `SHA256SUMS` | download again and check the release |

## Where to go next

- [Installation and first use](../../user/01-instalacao-e-primeiro-uso.md)
  (Portuguese): the whole path, with what changes in each file of the machine.
- [Automatic installation](../../user/02-instalacao-automatica.md)
  (Portuguese): profiles, answers file, provisioning and resume.
- [Items and pinned versions](../../user/03-itens-e-versoes.md) (Portuguese):
  version policies, packages and item cards.
- [The TUI](../../user/04-a-tui.md) (Portuguese): the modules, the keys and the
  plan on screen.
- [Windows and WSL](../../user/09-windows-e-wsl.md) (Portuguese): the native
  kit, the distros and the outgoing SSH.
- [Tutorial: update SetupVibe 2](02-update.md): the next walkthrough, when a new
  version comes out.
