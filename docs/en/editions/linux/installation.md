# Installing the Linux edition

This step-by-step guide takes a desktop Linux workstation (Debian, Ubuntu, Mint, Zorin, Arch family or Universal Blue) to a ready development environment. Each step includes the command, what to check and the link to the [Linux reference](../../../../linux/docs/en/README.md).

## 1. Check requirements

Confirm your machine meets the prerequisites:

- Ubuntu 24.04+ or Debian 12+ (x64 or arm64), LMDE 6+, Linux Mint 22+, Zorin 18+, Arch family (Arch, CachyOS, EndeavourOS, Manjaro, BigLinux, Garuda) or Universal Blue (Bluefin, Aurora, Bazzite) on x64.
- Active graphical session. For headless machines, use [Remote](../remote/installation.md) or [Server](../server/installation.md).
- Regular user account with `sudo` privileges (the edition refuses `root`).

See the full requirements in the [Linux overview](../../../../linux/docs/en/README.md).

## 2. Install the binary and verify the signature

Download the Unix installer from the `v2` branch, preview with `SETUPVIBE_INSTALL_DRY_RUN=1` and install. The installer checks `SHA256SUMS` and the keyless Sigstore signature (when `cosign` is present) and writes the binary to `~/.local/bin/setupvibe`.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install.sh --edition linux
sh install.sh --edition linux
setupvibe --version
```

If the shell does not find `setupvibe` yet, run `export PATH="$HOME/.local/bin:$PATH"`. You should see `setupvibe <version>`. See also [Quick install](../../getting-started/quick-install.md).

## 3. Choose and save the edition

Save `linux` on your account so you can omit the prefix in later commands.

```bash
setupvibe edition set linux
setupvibe edition
```

You should see `linux` saved in `~/.setupvibe/edition.json`. Reference: [`edition set`](../../../../linux/docs/en/cli.md#setupvibe-edition-set).

## 4. Run `init`

Inspect the detected system family (APT, pacman or Homebrew on Universal Blue) and run `init` in dry-run before applying. `init` installs build dependencies and `mise`.

```bash
setupvibe linux system
setupvibe linux init --dry-run
setupvibe linux init
```

You should see the right distribution and family in `system` and `mise` ready after `init`. Reference: [`system`](../../../../linux/docs/en/cli.md#bin-system), [`init`](../../../../linux/docs/en/cli.md#bin-init).

## 5. Choose a profile or kit

List the 85 items and 12 available kits (`base`, `laravel`, `javascript`, `python`, `go`, `rust`, `ruby`, `ai`, `devops`, `network`, `security`, `documents`).

```bash
setupvibe linux list
setupvibe linux bundle list
setupvibe linux bundle show laravel
```

You should see the item list by category and each kit's install order. Reference: [`list`](../../../../linux/docs/en/cli.md#bin-list), [`bundle list`](../../../../linux/docs/en/cli.md#bin-bundle-list), [`bundle show`](../../../../linux/docs/en/cli.md#bin-bundle-show).

## 6. Run `auto` or `install` with `--dry-run` first

Preview the plan with `--dry-run` before applying the `essencial` profile, a kit or individual items.

```bash
setupvibe linux auto --profile essencial --dry-run
setupvibe linux auto --profile essencial
setupvibe linux install node --dry-run
setupvibe linux install node
setupvibe linux bundle install laravel --dry-run
```

In `--dry-run`, no changes are written. On a real run, SetupVibe automatically uses your distribution's install method (APT, pacman, Homebrew or `mise`). Reference: [`auto`](../../../../linux/docs/en/cli.md#bin-auto), [`install`](../../../../linux/docs/en/cli.md#bin-install), [`bundle install`](../../../../linux/docs/en/cli.md#bin-bundle-install).

### Apply the security module (optional)

To enable firewall and basic hardening with a clean rollback path, preview first:

```bash
setupvibe linux security apply --dry-run
setupvibe linux security apply
```

Reference: [`security apply`](../../../../linux/docs/en/cli.md#bin-security-apply), [`security remove`](../../../../linux/docs/en/cli.md#bin-security-remove).

## 7. Open the TUI

Launch the interactive interface to manage inventory, accounts, Doctor, logs, Tailscale and machine resources.

```bash
setupvibe linux tui
setupvibe linux tui --tab inventory
```

You should see the Home screen with module cards and the key bar (`?` for help, `q` to quit). Reference: [`tui`](../../../../linux/docs/en/cli.md#bin-tui), [screens and keys](../../../../linux/docs/en/tui.md).

## 8. Run `doctor`

Check the runtime, `mise`, shell blocks, service and Tailscale.

```bash
setupvibe linux doctor
setupvibe linux check
```

You should see every check passing or clear warnings with the command to fix each one. Reference: [`doctor`](../../../../linux/docs/en/cli.md#bin-doctor), [`check`](../../../../linux/docs/en/cli.md#bin-check).

## 9. Open a new shell and check `PATH`

Apply the shell blocks if you did not run `auto`, open a new terminal window and confirm `~/.local/bin` and `~/.local/share/mise/shims` appear in `PATH`.

```bash
setupvibe linux shell apply --dry-run
setupvibe linux shell apply
echo "$PATH"
which setupvibe mise node
```

You should see binaries resolving to SetupVibe-managed paths. Reference: [`shell apply`](../../../../linux/docs/en/cli.md#bin-shell-apply), [Shell and PATH](../../concepts/shell-and-path.md).

Back to [Linux edition](README.md) or the [main documentation](../../README.md).
