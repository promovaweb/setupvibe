# Channels and versions

SetupVibe 2 publishes releases from the `v2` branch and keeps `version.json` at the repository root as the single source of the latest and minimum version for each channel. The installers (`install.sh`, `install-server.sh`, `install.ps1`), the startup update notice and the `upgrade` command all read this file.

## The two channels in `version.json`

| Channel | Purpose | Selection example |
| --- | --- | --- |
| `stable` | Default channel for the installers and `upgrade`. | `SETUPVIBE_CHANNEL=stable` |
| `beta` | Development pre-releases (`2.0.0-dev.N`) to test new features ahead of stabilization. | `SETUPVIBE_CHANNEL=beta` |

Each channel in `version.json` declares three fields:

- `version`: latest version published in that channel (for example `2.0.0-dev.101`).
- `minimum`: minimum supported version before the binary warns that an upgrade is needed.
- `changelog`: link to `CHANGELOG.md` on the `v2` branch.

## Picking a version on install and `upgrade`

During installation, pick a channel with `SETUPVIBE_CHANNEL` or pin an exact tag with `SETUPVIBE_VERSION` (without the leading `v`, for example `2.0.0-dev.101`). When `SETUPVIBE_VERSION` is set, it overrides the channel.

Once installed, use `upgrade` to check or switch versions:

```bash
setupvibe linux upgrade --check
setupvibe linux upgrade --dry-run
setupvibe linux upgrade --channel beta --dry-run
setupvibe linux upgrade --version 2.0.0-dev.101 --dry-run
```

Before replacing the executable, `upgrade` downloads `SHA256SUMS` from the release, verifies the SHA-256 digest and, when `cosign` is installed, verifies the keyless Sigstore bundle (`SHA256SUMS.sigstore.json`) issued by `.github/workflows/v2.yml`.

## Automatic update notice

When you run commands in a terminal, SetupVibe checks a local version-check cache under `~/.setupvibe/` to notify you when a newer release exists on the active channel, without blocking the current command. In environments behind a proxy or corporate CA, downloads honor `SETUPVIBE_CA_FILE`, `SETUPVIBE_CACHE_DIR` and standard HTTP/HTTPS proxy variables.

## Inventory version policies

The `setupvibe` binary version is independent from each installed item's version. Every inventory item declares its own `versionPolicy` (`exact`, `series`, `minimum`, `commit`, `repository`, `distro`, `managed` or `system`), explained in [Profiles and inventory](profiles-and-inventory.md).

## Where to go next

- See all options and exit codes of `upgrade` in the [commands index](../commands/README.md#upgrade).
- See how to install a pinned version in [Quick install](../getting-started/quick-install.md).

Back to [Concepts](README.md) or to the [documentation home](../README.md).
