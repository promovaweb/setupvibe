# Installing the Omarchy edition

This step-by-step guide adds SetupVibe to an Omarchy workstation on Arch Linux x64 while keeping the distribution's original configuration intact. Each step includes the command, what to check and the link to the [Omarchy reference](../../../../omarchy/docs/en/README.md).

## 1. Check requirements

Confirm your workstation meets the prerequisites:

- Omarchy on Arch Linux x64 (`/usr/share/omarchy` present). Plain Arch without Omarchy uses the [Linux edition](../linux/installation.md).
- Regular user account with `sudo` privileges (the edition refuses `root`).
- For Debian VMs in QEMU: firmware virtualization enabled and access to `/dev/kvm`.

See the full requirements in the [Omarchy overview](../../../../omarchy/docs/en/README.md).

## 2. Install the binary and verify the signature

Download the Unix installer from the `v2` branch, preview with dry-run and install. The script checks `SHA256SUMS` and the Sigstore signature (when `cosign` is installed) and writes the binary to `~/.local/bin/setupvibe`.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install.sh --edition omarchy
sh install.sh --edition omarchy
setupvibe --version
```

If the shell does not find `setupvibe` yet, run `export PATH="$HOME/.local/bin:$PATH"`. You should see `setupvibe <version>`. See also [Quick install](../../getting-started/quick-install.md).

## 3. Choose and save the edition

Save `omarchy` on your account so you can omit the prefix in later commands.

```bash
setupvibe edition set omarchy
setupvibe edition
```

You should see `omarchy` saved in `~/.setupvibe/edition.json`. Reference: [`edition set`](../../../../omarchy/docs/en/cli.md#setupvibe-edition-set).

## 4. Run `init`

Inspect the detected system and review the `init` plan, which prepares build dependencies and the isolated `mise` in `~/.setupvibe/omarchy/mise` without modifying Omarchy's own `mise`.

```bash
setupvibe omarchy system
setupvibe omarchy init --dry-run
setupvibe omarchy init
```

You should see Omarchy detected in `system` and the base environment ready after `init`. Reference: [`system`](../../../../omarchy/docs/en/cli.md#bin-system), [`init`](../../../../omarchy/docs/en/cli.md#bin-init).

## 5. Choose a profile or kit

List the catalog and the 9 Omarchy kits. Tools already provided by Omarchy appear as preinstalled in `list`.

```bash
setupvibe omarchy list
setupvibe omarchy bundle list
setupvibe omarchy bundle show laravel
```

On Omarchy, the `laravel` kit includes six items: `php-build-deps`, `php`, `composer`, `laravel-installer`, `node` and `pnpm`. Reference: [`list`](../../../../omarchy/docs/en/cli.md#bin-list), [`bundle list`](../../../../omarchy/docs/en/cli.md#bin-bundle-list), [`bundle show`](../../../../omarchy/docs/en/cli.md#bin-bundle-show).

## 6. Run `auto` or `install` with `--dry-run` first

Preview the plan before applying. System packages install through `omarchy pkg add` and runtimes go into the isolated `mise` at `~/.setupvibe/omarchy/mise`.

```bash
setupvibe omarchy auto --profile essencial --dry-run
setupvibe omarchy auto --profile essencial
setupvibe omarchy install php --dry-run
setupvibe omarchy install php
setupvibe omarchy bundle install laravel --dry-run
```

### How isolated `mise` and `omarchy.exposePhp` work (Omarchy-specific)

By default (`omarchy.exposePhp = true`), `php`, `composer` and `laravel` get symlinks in `~/.local/bin` (never overwriting regular files already there), alongside the `promovaweb` CLIs and `pnpm`. If you want to keep another PHP on `PATH`, turn the key off and invoke the isolated runtime on demand:

```bash
setupvibe omarchy config set omarchy.exposePhp false
setupvibe omarchy install php
MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" mise exec php -- php --version
```

### Apply the Promovaweb pack and create QEMU VMs (optional)

```bash
setupvibe omarchy pack show promovaweb
setupvibe omarchy pack install promovaweb --dry-run
setupvibe omarchy qemu doctor
setupvibe omarchy qemu init --dry-run
setupvibe omarchy qemu vm create dev --memory 4G --disk 30G --dry-run
```

Reference: [`auto`](../../../../omarchy/docs/en/cli.md#bin-auto), [`install`](../../../../omarchy/docs/en/cli.md#bin-install), [`pack install`](../../../../omarchy/docs/en/cli.md#bin-pack-install), [`qemu doctor`](../../../../omarchy/docs/en/cli.md#bin-qemu-doctor), [`qemu vm create`](../../../../omarchy/docs/en/cli.md#bin-qemu-vm-create).

## 7. Open the TUI

Open the TUI to inspect inventory, accounts, Doctor, logs, Tailscale, machine resources and the QEMU VMs screen.

```bash
setupvibe omarchy tui
setupvibe omarchy tui --tab qemu
```

You should see the Home screen with module cards and the key bar (`?` for help, `q` to quit). Reference: [`tui`](../../../../omarchy/docs/en/cli.md#bin-tui), [screens and keys](../../../../omarchy/docs/en/tui.md).

## 8. Run `doctor`

Check the isolated `mise`, `~/.local/bin` symlinks, `~/.bashrc` block, service and Tailscale.

```bash
setupvibe omarchy doctor
setupvibe omarchy check
```

You should see every check passing or targeted alerts (such as `omarchy-path-<id>`) with the command to recreate links. Reference: [`doctor`](../../../../omarchy/docs/en/cli.md#bin-doctor), [`check`](../../../../omarchy/docs/en/cli.md#bin-check).

## 9. Open a new shell and check `PATH`

Apply the SetupVibe block in `~/.bashrc` (Omarchy's Tmux and prompt remain untouched), open a new terminal and confirm `~/.local/bin` sits at the front of `PATH`.

```bash
setupvibe omarchy shell apply --dry-run
setupvibe omarchy shell apply
echo "$PATH"
which setupvibe php composer
```

You should see `~/.local/bin` first in `PATH` and binaries resolving according to `omarchy.exposePhp`. Reference: [`shell apply`](../../../../omarchy/docs/en/cli.md#bin-shell-apply), [Shell and PATH](../../concepts/shell-and-path.md).

Back to [Omarchy edition](README.md) or the [main documentation](../../README.md).
