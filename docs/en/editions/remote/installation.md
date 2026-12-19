# Installing the Remote edition

This step-by-step guide takes a clean headless Debian or Ubuntu VPS or VM to an SSH-ready development environment. Each step includes the command, what to check and the link to the [Remote reference](../../../../remote/docs/en/README.md).

## 1. Check requirements

Confirm the machine meets the prerequisites before downloading the binary:

- Debian 12+ or Ubuntu 24.04+, x64 or arm64, without a graphical session (VPS, Debian guest in WSL 2 or QEMU VM).
- SSH or provider console access as `root` (to create the work account) or as the regular account with sudo.
- `curl` and `ca-certificates` installed. On minimal images, install both via APT.

```bash
apt-get update && apt-get install -y curl ca-certificates
```

You should see both packages installed without certificate or network errors. See the full requirements in the [Remote overview](../../../../remote/docs/en/README.md).

## 2. Install the binary and verify the signature

Download the Unix installer from the `v2` branch, preview with dry-run to inspect the URL, target path and checksums, then install. The installer checks `SHA256SUMS` and, when `cosign` is present, verifies the keyless Sigstore signature (`SHA256SUMS.sigstore.json`).

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install.sh --edition remote
sh install.sh --edition remote
setupvibe --version
```

As root, the binary goes to `/usr/local/bin/setupvibe`; as a regular user, to `~/.local/bin/setupvibe`. You should see `setupvibe <version>` from `--version`. See also [Quick install](../../getting-started/quick-install.md).

## 3. Choose and save the edition

Save `remote` on the work account (if you started as root, run this after signing in to the account created in step 4). Once saved in `~/.setupvibe/edition.json`, you can omit the `remote` prefix.

```bash
setupvibe edition set remote
setupvibe edition
```

You should see `remote` saved as the default edition. Reference: [`edition set`](../../../../remote/docs/en/cli.md#edition-set).

## 4. Run `init` and create the SSH work account

Check the detected system and run `remote init`. As root, pass `--user` to create the work account with sudo and `--ssh-key` to authorize your SSH public key. For non-interactive runs, provide the password via `--password-stdin` or pass `--nopasswd`.

```bash
setupvibe remote system
setupvibe remote init --user dev --ssh-key ./dev.pub --dry-run
setupvibe remote init --user dev --ssh-key ./dev.pub
```

You should see the plan in `--dry-run`, and on apply, the account created with your key in `~/.ssh/authorized_keys`, build dependencies and `mise` installed. After `init`, sign in via SSH as `dev` for the remaining steps. Reference: [`system`](../../../../remote/docs/en/cli.md#system), [`init`](../../../../remote/docs/en/cli.md#init).

## 5. Choose a profile or kit

List the available items and kits to decide whether to start with the `essencial` profile (full remote development base) or assemble kits such as `base`, `laravel`, `javascript`, `python` or `ai`.

```bash
setupvibe remote list
setupvibe remote bundle list
setupvibe remote bundle show laravel
```

You should see the item table by category and the exact install order for each kit. Reference: [`list`](../../../../remote/docs/en/cli.md#list), [`bundle list`](../../../../remote/docs/en/cli.md#bundle-list), [`bundle show`](../../../../remote/docs/en/cli.md#bundle-show).

## 6. Run `auto` or `install` with `--dry-run` first

Always review the plan with `--dry-run` before writing changes. You can apply the `essencial` profile, a kit with `bundle install` or individual items with `install`.

```bash
setupvibe remote auto --profile essencial --dry-run
setupvibe remote auto --profile essencial
setupvibe remote install node php --dry-run
setupvibe remote install node php
setupvibe remote bundle install laravel --dry-run
```

With `--dry-run`, SetupVibe prints every step without modifying the system. A real run installs the tools, applies shell blocks and verifies versions. Reference: [`auto`](../../../../remote/docs/en/cli.md#auto), [`install`](../../../../remote/docs/en/cli.md#install), [`bundle install`](../../../../remote/docs/en/cli.md#bundle-install).

### Connect to Tailscale (Remote-specific)

On a VPS, join your tailnet from an interactive SSH session so you can reach local ports securely without exposing services to the public internet:

```bash
setupvibe remote tailscale status
setupvibe remote tailscale login
setupvibe remote tailscale serve add --port 3000 --path /app --dry-run
```

You should see the tailnet status and, after approving the node, the assigned Tailscale IP. Reference: [`tailscale status`](../../../../remote/docs/en/cli.md#tailscale-status), [`tailscale login`](../../../../remote/docs/en/cli.md#tailscale-login), [`tailscale serve add`](../../../../remote/docs/en/cli.md#tailscale-serve-add).

## 7. Open the TUI

Launch the interactive terminal interface to inspect inventory, accounts, Tailscale, Doctor, logs and machine resources.

```bash
setupvibe remote tui
setupvibe remote tui --tab inventory
```

You should see the Home screen with the module cards and bottom key bar (`?` opens help and `q` quits). Reference: [`tui`](../../../../remote/docs/en/cli.md#tui), [screens and keys](../../../../remote/docs/en/tui.md).

## 8. Run `doctor`

Verify the runtime, installed tools, shell blocks, `mise` and Tailscale status.

```bash
setupvibe remote doctor
setupvibe remote check
```

You should see every check passing or clear warnings with the command to fix each item. On a real machine, `doctor` also checks tailnet connectivity. Reference: [`doctor`](../../../../remote/docs/en/cli.md#doctor), [`check`](../../../../remote/docs/en/cli.md#check).

## 9. Open a new shell and check `PATH`

Apply the shell blocks if you did not run `auto`, open a new SSH session (or run `exec $SHELL -l`) and confirm `~/.local/bin` and the `mise` shims appear in `PATH`.

```bash
setupvibe remote shell apply --dry-run
setupvibe remote shell apply
echo "$PATH"
which setupvibe mise node
```

You should see `~/.local/bin` and `~/.local/share/mise/shims` in `PATH` and binaries resolving to SetupVibe-managed paths. Reference: [`shell apply`](../../../../remote/docs/en/cli.md#shell-apply), [Shell and PATH](../../concepts/shell-and-path.md).

Back to [Remote edition](README.md) or the [main documentation](../../README.md).
