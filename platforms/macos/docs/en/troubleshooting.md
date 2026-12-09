# Troubleshooting

`{{bin}} doctor` is the first command for any failure: it probes each native kit unit and shows the action that fixes each pending one. What follows are the most common situations on a Mac, with symptom, cause, command and exit code.

```bash
{{bin}} doctor                 # probes the kit without changing anything
{{bin}} doctor --fix --dry-run # repair plan
{{bin}} report --output report.md
```

## Root refused

**Symptom.** `The macos edition does not run as root` and exit code `ROOT` (12).

**Cause.** The command ran with `sudo` or in a root session. The edition works in the home of the session account.

**What to do.** Run without `sudo`. Steps that need privilege ask for sudo by themselves when you pass `--allow-elevation`.

```bash
{{bin}} init --allow-elevation
```

## Unsupported system

**Symptom.** `The macOS edition requires a Mac running macOS` or the version found below 12, with exit code `UNSUPPORTED_SYSTEM` (11).

**Cause.** macOS older than 12, or the binary running outside a Mac.

**What to do.** Check the version with `sw_vers` and update macOS. On Linux, use the Linux or Remote editions.

## Command Line Tools pending

**Symptom.** The `· build-deps` line in `init` or `doctor`, with the `xcode-select --install` action.

**Cause.** Apple's compiler and Git are not installed.

**What to do.** In a terminal, run `init` without `--non-interactive` and finish Apple's window, or let SetupVibe use `softwareupdate`:

```bash
{{bin}} init --allow-elevation
xcode-select -p
```

Without `--allow-elevation` and without a terminal, the unit stays pending and the command exits with `PARTIAL` (10).

## Elevation needed

**Symptom.** `run init again with --allow-elevation` and exit code `SUDO_PASSWORD` (13).

**Cause.** Homebrew, the Tailscale cask or the Command Line Tools through `softwareupdate` need sudo, and the option was not passed, or sudo asked for a password with no terminal.

**What to do.** Run in a terminal with `--allow-elevation` and type the password when sudo asks. For automation, create a passwordless sudo rule for your account first. Without a terminal, the sudo message suggests `user nopasswd`, a command that does not exist on macOS.

## Homebrew or Tailscale missing

**Symptom.** `· homebrew` or `· tailscale` with the install action.

**Cause.** Homebrew is not in `/opt/homebrew` (Apple Silicon) or `/usr/local` (Intel), or the Tailscale cask was not installed.

**What to do.** `{{bin}} init --allow-elevation`. The Homebrew installer is checked by SHA-256 before it runs; a failed download leaves the unit pending with `PARTIAL` (10).

## Tailscale session stopped

**Symptom.** `· tailscale-session` with a state other than `Running`.

**Cause.** The app is installed, but it was not opened, the system permissions were not approved or the account did not join the tailnet.

**What to do.** Open Tailscale, approve the network extension in System Settings and join the tailnet. Then:

```bash
{{bin}} doctor
```

This unit has no automatic repair.

## Zsh profile without the blocks

**Symptom.** `· zsh-profile` naming `.zshenv` or `.zshrc`.

**Cause.** The SetupVibe blocks were deleted, or `ZDOTDIR` points to another folder.

**What to do.** `{{bin}} doctor --fix` writes the blocks again, honoring `ZDOTDIR`. Your lines live in `~/.zshrc.local`.

## Passwordless sudo in auto

**Symptom.** `sudo asks for a password. auto needs passwordless sudo` and exit code `SUDO_PASSWORD` (13).

**Cause.** Outside `--dry-run`, `auto` runs `sudo -n true` before it starts.

**What to do.** Run `init --allow-elevation` in a terminal and use `install` for the items, or create a passwordless sudo rule before `auto`.

## Another run in progress

**Symptom.** `Another SetupVibe run is in progress` and exit code `LOCKED` (30).

**What to do.** Wait for the other run, or check the PID in `~/.setupvibe/run.lock`.

## Proxy and CA

**Symptom.** Downloads fail on a corporate network.

**What to do.** Pass the CA and the cache, or write them in the `network` block of `config.json`:

```bash
{{bin}} install node --ca-file /Library/Certificates/corp.pem --cache-dir /Users/Shared/setupvibe-cache
```

## Partial failure

**Symptom.** `N of M steps failed` and exit code `PARTIAL` (10).

**What to do.** Read the log named in the message or open the Logs module in the TUI; then run the command again, which skips what already passed.

```bash
{{bin}} check --json
```

## Binary blocked by Gatekeeper

**Symptom.** macOS says `setupvibe` cannot be opened.

**Cause.** The binary was downloaded without `install.sh`, which removes the quarantine attribute.

**What to do.** Reinstall through `install.sh` or run `xattr -d com.apple.quarantine ~/.local/bin/setupvibe`.

## TUI Doctor different from the CLI

**Symptom.** The Doctor screen shows findings different from `{{bin}} doctor`.

**Cause.** The screen and the `health` tool use the shared findings, the same as the Linux edition; the CLI uses the native units.

**What to do.** For the macOS kit, trust the CLI.

## npm package blocked by mise trust policy (aube)

**Symptom.** Installing an `npm:` item fails with `refusing to add ...`, `trust downgrade for ...` or `aube install failed: ...`, or `mise ls` marks an item as `missing`.

**Cause.** mise's `aube` installer requires `allow_low_downloads=true` and `trust_policy_excludes=<package>@<version>` for packages with few weekly downloads or without recent provenance attestation. The `@promovaweb/*` items already pass these backend options identically across `install`, `update`, `check` and `remove`, and the run log and TUI show the real cause and guidance.

**What to do.** Reinstall the item with `{{bin}} install specsfy --force` and verify with `{{bin}} check specsfy`.

## Limits

Apple messages, `xcode-select` windows and extension approval change between macOS versions and are only confirmed on a real Mac.
