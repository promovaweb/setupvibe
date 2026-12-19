# First run

Once the `setupvibe` executable is installed, follow this sequence to verify the system, save your edition, prepare the base with `init`, inspect the machine with `doctor` and install your first item or kit. The examples below use `linux` and `remote`; replace them with your machine's edition.

## 1. Check the system and save the edition

Run `system` to confirm what SetupVibe detected (operating system, version, architecture, graphical session and privileges) and save the default edition for your account:

```bash
setupvibe linux system
setupvibe edition set linux
setupvibe edition
```

The saved edition is stored in `~/.setupvibe/edition.json`. Once saved, you can omit the edition prefix on the command line.

## 2. Prepare the base with `init`

`init` checks the edition's requirements and installs the foundation (build dependencies and `mise` on Linux and macOS; working account, sudo, SSH, Tailscale, Zsh, `mise` and Starship on Remote; native kit on Windows; WSL 2 and Debian on WSL; diagnostics and add-ons on Omarchy).

Always inspect the plan with `--dry-run` before applying:

```bash
setupvibe linux init --dry-run
setupvibe linux init
```

On a fresh Debian or Ubuntu VPS with the `remote` edition, run as root with the working account and public SSH key:

```bash
setupvibe remote init --user dev --ssh-key ./dev.pub --dry-run
setupvibe remote init --user dev --ssh-key ./dev.pub
```

After `remote init`, leave the root session and log in over SSH as `dev` for the remaining steps.

## 3. Open the TUI

In an interactive terminal, run `setupvibe` without arguments (or `setupvibe <edition> tui`) to open the terminal interface:

```bash
setupvibe
```

On the TUI Home screen, move across the module grid with number keys (`1` to `8`), arrow keys or the mouse. Press `?` for help on the current screen, `E` to switch the saved edition, `L` to toggle Portuguese and English and `q` to quit.

## 4. Check the machine with `doctor`

`doctor` checks `PATH`, the managed shell block, `mise`, the service (when supported), permissions and overall environment health:

```bash
setupvibe doctor
setupvibe doctor --json
```

If `doctor` reports an issue it can repair, run `setupvibe doctor --fix --dry-run` to review the plan before applying it.

## 5. Run your first `install`

List available items with `list` (or kits with `bundle list`), preview the plan with `--dry-run`, apply and verify with `check`:

```bash
setupvibe list
setupvibe install node jq --dry-run
setupvibe install node jq
setupvibe check
```

To install a complete stack at once, use a kit:

```bash
setupvibe bundle list
setupvibe bundle show laravel
setupvibe bundle install laravel --dry-run
```

## Next steps

- Read [concepts](../concepts/README.md) to understand `mise`, kits, profiles and the managed shell.
- Open the [tutorials](../tutorials/README.md) to see complete command outputs for each step.

Back to [Getting started](README.md) or to the [documentation home](../README.md).
