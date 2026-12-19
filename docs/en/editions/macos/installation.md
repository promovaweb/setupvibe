# Installing the macOS edition

This step-by-step guide prepares a clean Mac (Intel or Apple Silicon) for development under the current session account. Each step includes the command, what to check and the link to the [macOS reference](../../../../platforms/macos/docs/en/README.md).

## 1. Check requirements

Confirm your Mac meets the prerequisites:

- macOS 12 or later, Intel or Apple Silicon.
- A regular session account with administrator permission for steps that require `sudo` (the edition refuses `root`).
- HTTPS access to GitHub and Homebrew.

See the full requirements in the [macOS overview](../../../../platforms/macos/docs/en/README.md).

## 2. Install the binary and verify the signature

In Terminal, download the Unix installer from the `v2` branch, run dry-run first and then install. The script checks `SHA256SUMS`, verifies the keyless Sigstore signature when `cosign` is installed, writes the binary to `~/.local/bin/setupvibe` and clears the macOS quarantine attribute.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install.sh --edition macos
sh install.sh --edition macos
setupvibe --version
```

If your shell does not find `setupvibe` yet, run `export PATH="$HOME/.local/bin:$PATH"`. You should see `setupvibe <version>`. See also [Quick install](../../getting-started/quick-install.md).

## 3. Choose and save the edition

On macOS, commands without an edition prefix default to `macos` when no edition is saved. Save the preference anyway so the TUI opens directly in this edition.

```bash
setupvibe edition set macos
setupvibe edition
```

You should see `macos` saved in `~/.setupvibe/edition.json`. Reference: [`edition set`](../../../../platforms/macos/docs/en/cli.md#setupvibe-edition-set).

## 4. Run `init` (Command Line Tools and Homebrew)

Inspect the detected system and review the `init` plan. `init` adopts what already exists on the account and installs Command Line Tools, Git, Zsh, `mise` in `~/.local/bin/mise`, Starship, blocks in `.zshenv` and `.zshrc`, Homebrew and Tailscale. Steps requiring `sudo` only run with `--allow-elevation`; without it, Command Line Tools open the graphical `xcode-select --install` dialog.

```bash
setupvibe macos system
setupvibe macos init --dry-run
setupvibe macos init --allow-elevation
```

Review every step in `--dry-run`. On a real machine, if the Command Line Tools dialog appears, finish it and run `setupvibe macos init --allow-elevation` again. Reference: [`system`](../../../../platforms/macos/docs/en/cli.md#bin-system), [`init`](../../../../platforms/macos/docs/en/cli.md#bin-init).

## 5. Choose a profile or kit

List the catalog and the 12 available kits to decide between the `essencial` profile and targeted kits (`base`, `laravel`, `javascript`, `python`, `go`, `rust`, `ruby`, `ai`).

```bash
setupvibe macos list --category languages
setupvibe macos bundle list
setupvibe macos bundle show python
```

You should see the items per category and the install order for each kit. Reference: [`list`](../../../../platforms/macos/docs/en/cli.md#bin-list), [`bundle list`](../../../../platforms/macos/docs/en/cli.md#bin-bundle-list), [`bundle show`](../../../../platforms/macos/docs/en/cli.md#bin-bundle-show).

## 6. Run `auto` or `install` with `--dry-run` first

Preview the plan with `--dry-run` before applying the `essencial` profile, a kit or individual items.

```bash
setupvibe macos auto --profile essencial --dry-run
setupvibe macos auto --profile essencial
setupvibe macos install go rust --dry-run
setupvibe macos install go rust
setupvibe macos bundle install python --dry-run
```

In `--dry-run`, nothing is written to disk. On a real run, packages install through Homebrew or `mise` according to the edition catalog. Reference: [`auto`](../../../../platforms/macos/docs/en/cli.md#bin-auto), [`install`](../../../../platforms/macos/docs/en/cli.md#bin-install), [`bundle install`](../../../../platforms/macos/docs/en/cli.md#bin-bundle-install).

### Prepare SSH keys for remote servers (optional)

To connect to servers configured with the Remote edition, create and authorize an Ed25519 key:

```bash
setupvibe macos ssh key create --name vps-dev
setupvibe macos ssh copy-id dev@vps --key ~/.ssh/vps-dev.pub
setupvibe macos ssh test dev@vps --key ~/.ssh/vps-dev.pub
```

Reference: [`ssh key create`](../../../../platforms/macos/docs/en/cli.md#bin-ssh-key-create), [`ssh copy-id`](../../../../platforms/macos/docs/en/cli.md#bin-ssh-copy-id), [`ssh test`](../../../../platforms/macos/docs/en/cli.md#bin-ssh-test).

## 7. Open the TUI

Launch the interactive interface to manage inventory, Doctor, logs, Tailscale and Mac resources.

```bash
setupvibe macos tui
setupvibe macos tui --tab inventory
```

You should see the Home screen with module cards and the key bar (`?` for help, `q` to quit). Reference: [`tui`](../../../../platforms/macos/docs/en/cli.md#bin-tui), [screens and keys](../../../../platforms/macos/docs/en/tui.md).

## 8. Run `doctor`

Verify binaries, Homebrew, `mise`, shell blocks and Tailscale status.

```bash
setupvibe macos doctor
setupvibe macos check
```

You should see the diagnostics summary. When automatic fixes are available, run `setupvibe macos doctor --fix --allow-elevation`. Reference: [`doctor`](../../../../platforms/macos/docs/en/cli.md#bin-doctor), [`check`](../../../../platforms/macos/docs/en/cli.md#bin-check).

## 9. Open a new shell and check `PATH`

Apply the shell blocks if you did not run `auto`, open a new Terminal window and confirm `~/.local/bin`, Homebrew (`/opt/homebrew/bin` on Apple Silicon or `/usr/local/bin` on Intel) and the `mise` shims are in `PATH`.

```bash
setupvibe macos shell apply --dry-run
setupvibe macos shell apply
echo "$PATH"
which setupvibe brew mise
```

You should see all three binaries resolving to the expected paths. Reference: [`shell apply`](../../../../platforms/macos/docs/en/cli.md#bin-shell-apply), [Shell and PATH](../../concepts/shell-and-path.md).

Back to [macOS edition](README.md) or the [main documentation](../../README.md).
