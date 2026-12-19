# Antigravity CLI

<!-- setupvibe:catalog:start -->

**Antigravity CLI**: Google coding agent (`agy`), official manifest with SHA-512.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `manifest` | `managed` | optional | - |
| `macos` | `manifest` | `managed` | optional | - |
| `linux` | `manifest` | `managed` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `installer` | `https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/{os}_{arch}.json` | `manifest-sha512` | no |
| `debian` | `installer` | `https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/{os}_{arch}.json` | `manifest-sha512` | no |
| `mint` | `installer` | `https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/{os}_{arch}.json` | `manifest-sha512` | no |
| `zorin` | `installer` | `https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/{os}_{arch}.json` | `manifest-sha512` | no |
| `arch` | `installer` | `https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/{os}_{arch}.json` | `manifest-sha512` | no |
| `bluefin` | `installer` | `https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/{os}_{arch}.json` | `manifest-sha512` | no |
| `macos` | `installer` | `https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/{os}_{arch}.json` | `manifest-sha512` | no |
| `wsl` | `installer` | `https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/{os}_{arch}.json` | `manifest-sha512` | no |

- **Dependencies:** None.
- **Verify:** `agy --version`
- **Kits:** [AI](../../kits/ai.md)
- **Official links:** [Official website](https://antigravity.google/)

<!-- setupvibe:catalog:end -->

## What it is

Antigravity CLI (`agy`) is Google's terminal coding agent, supporting Gemini models, MCP servers, skills, interactive sessions and one-shot prompts (`-i`). It is included in SetupVibe's AI kit on `linux`, `remote` and `macos`.

## How SetupVibe installs it

- **`linux`, `remote` and `macos` editions:** uses the `installer` method with manifest verification (`manifest-sha512`). SetupVibe fetches the platform JSON manifest (`manifests/{os}_{arch}.json`), verifies the payload SHA-512 hash, installs the binary to `~/.local/bin/agy` (stripping `com.apple.quarantine` on macOS), and runs `~/.local/bin/agy install --skip-path`, without sudo.
- **Version, verify and idempotency:** follows the `managed` (`manifest`) policy. Verify runs `agy --version`. Re-running skips the item once verify succeeds.

```bash
setupvibe linux install antigravity --dry-run
```

## Where the files go

- **Binary:** `~/.local/bin/agy`.
- **User config, sessions and credentials:** `~/.gemini/antigravity-cli/` and global rules in `~/.gemini/GEMINI.md`.
- **Per-project rules and skills:** `AGENTS.md` and `.agents/skills/`.

## Practical guide

Verify the installed version:

```bash
agy --version
```

Launch an interactive session inside a project (the first run prompts you to sign in with your Google account):

```bash
agy
```

Run a single prompt directly:

```bash
agy -i "summarize this project's README"
```

List model and permission options:

```bash
agy --help
```

## Configuration

Sign-in uses your Google account on the first run of `agy`, storing preferences and session data under `~/.gemini/antigravity-cli/`. Because SetupVibe passes `--skip-path` to `agy install`, the installer does not edit your shell rc files; SetupVibe's own shell block places `~/.local/bin` on `PATH`.

## Remove

```bash
setupvibe linux remove antigravity --dry-run
```

Because it uses the `installer` method, `remove` points to the vendor steps: delete `~/.local/bin/agy` and optionally `~/.gemini/antigravity-cli/`.

## Common problems

- **`agy: command not found` right after install:** because `--skip-path` is passed, `~/.local/bin` must be on `PATH`. Run `exec $SHELL -l` or check `setupvibe linux doctor`.
- **macOS Gatekeeper warning after a manual update:** SetupVibe clears `com.apple.quarantine` during install; if it reappears, run `xattr -d com.apple.quarantine ~/.local/bin/agy`.
- **Manifest SHA-512 mismatch:** SetupVibe aborts before writing the binary if verification fails; retry later with `setupvibe linux install antigravity --force`.

## Links

- [Antigravity official website](https://antigravity.google/)
- Kit: [AI](../../kits/ai.md)
- Concepts: [Install methods](../../concepts/install-methods.md), [Shell and PATH](../../concepts/shell-and-path.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Remote](../../../../remote/docs/en/cli.md)

Back to [AI](README.md) or the [main documentation](../../README.md).
