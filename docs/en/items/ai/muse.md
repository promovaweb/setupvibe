# Muse Code

<!-- setupvibe:catalog:start -->

**Muse Code**: Meta coding agent installed via the official launcher (`~/.local/bin/muse`); sign in with a Meta account on first run.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `launcher-4` | `managed` | optional | - |
| `macos` | `launcher-4` | `managed` | optional | - |
| `omarchy` | `launcher-4` | `managed` | optional | - |
| `linux` | `launcher-4` | `managed` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `installer` | `https://api.meta.ai/muse-launcher.sh` | `none-official` | no |
| `debian` | `installer` | `https://api.meta.ai/muse-launcher.sh` | `none-official` | no |
| `mint` | `installer` | `https://api.meta.ai/muse-launcher.sh` | `none-official` | no |
| `zorin` | `installer` | `https://api.meta.ai/muse-launcher.sh` | `none-official` | no |
| `arch` | `installer` | `https://api.meta.ai/muse-launcher.sh` | `none-official` | no |
| `omarchy` | `installer` | `https://api.meta.ai/muse-launcher.sh` | `none-official` | no |
| `bluefin` | `installer` | `https://api.meta.ai/muse-launcher.sh` | `none-official` | no |
| `macos` | `installer` | `https://api.meta.ai/muse-launcher.sh` | `none-official` | no |
| `wsl` | `installer` | `https://api.meta.ai/muse-launcher.sh` | `none-official` | no |

- **Dependencies:** None.
- **Verify:** `test -x "$HOME/.local/bin/muse" && grep -q 'muse-code/launcher-' "$HOME/.local/bin/muse" && echo 'muse launcher ready'` (expected output: `muse launcher ready`)
- **Kits:** [AI](../../kits/ai.md)
- **Official links:** [Official website](https://api.meta.ai/muse-launcher.sh)

<!-- setupvibe:catalog:end -->

## What it is

Muse Code (`muse`) is Meta's terminal coding agent. SetupVibe includes it in the `ai` kit for working on repositories from the terminal.

## How SetupVibe installs it

SetupVibe downloads the official launcher `https://api.meta.ai/muse-launcher.sh` to `~/.local/bin/muse` and marks it executable (`0755`) on `linux`, `remote`, `macos` and `omarchy`, without `sudo`. Because Meta does not publish a separate checksum file for the launcher, the entry uses `checksum: none-official` (like Claude Code).

- **No login during install:** SetupVibe never runs the launcher or asks for credentials during `install`. Signing in with your Meta account (device code flow at `auth.meta.com`) and downloading the active binary happen only when you run `muse` for the first time.
- **Windows:** `unsupported` because the official launcher requires `bash` on Linux or macOS.
- **Verification:** confirms `~/.local/bin/muse` is executable and carries the `muse-code/launcher-` header.
- **Idempotency:** a second run refreshes the launcher in place without touching your saved auth file.

```bash
setupvibe linux install muse --dry-run
```

## Where the files go

- **Launcher script:** `~/.local/bin/muse` (across every supported Unix edition, including Omarchy).
- **Meta account credentials (after first sign-in):** `~/.config/muse/auth.json` (or `$XDG_CONFIG_HOME/muse/auth.json`).
- **Active binaries managed by the launcher:** next to the launcher inside `~/.local/bin/`.

## Practical guide

Launch Muse Code for the first time to sign in with your Meta account and fetch the binary:

```bash
muse
```

Check that the launcher is present and executable without triggering sign-in:

```bash
ls -la ~/.local/bin/muse
```

Check status through SetupVibe:

```bash
setupvibe linux check
```

## Configuration

SetupVibe stores no Meta credentials or Muse Code config files. Optional launcher environment variables such as `MUSE_CHANNEL` and `MUSE_NO_AUTO_UPDATE` can be set in `.zshrc.local`.

## Remove

Preview and remove the item:

```bash
setupvibe linux remove muse --dry-run
setupvibe linux remove muse
```

Removal deletes the launcher while leaving `~/.config/muse/auth.json` untouched unless you delete it yourself.

## Common problems

- **`muse` prompts for Meta login on first run:** this is expected; finish the device-code flow at `auth.meta.com` so the launcher can download the active binary.
- **`muse: command not found`:** confirm `~/.local/bin` is on `PATH` with `echo "$PATH"` and open a fresh shell.

## Links

- [Official Muse Code launcher](https://api.meta.ai/muse-launcher.sh)
- [AI kit](../../kits/ai.md)
- [Concept: install methods](../../concepts/install-methods.md)
- [Back to AI category](README.md) and [SetupVibe documentation](../../README.md)
