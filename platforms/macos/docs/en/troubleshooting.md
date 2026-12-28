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

## Ansible that is not installed

**Symptom.** `Ansible is not installed: the program ... was not found`.

**Cause.** Ansible was not installed, or the terminal does not have `~/.local/bin` in the `PATH` yet.

**What to do.** Run the install command that the message brings and open another terminal.

```bash
{{bin}} install ansible
{{bin}} ansible doctor
```

**Exit code.** `6`.

## Ansible key missing or wrong

**Symptom.** `has no key in the vault` or `does not open`, when you save a secret or a key. In `ansible ping`, `Attempting to decrypt but no vault secrets found`.

**Cause.** The key of the environment is not on this machine, or it is of another environment or from before a change. Nothing is changed.

**What to do.** See the state, import the current copy or save the key that the team uses. Without any copy, the secrets do not open anymore.

```bash
{{bin}} ansible key list
{{bin}} ansible key import ~/production.svkey
```

**Exit code.** `4`; in `ping`, `5`.

## Ansible machine that does not answer

**Symptom.** `ansible ping` shows `refused`, `down` or `failed` and ends with an error, with the result of every machine.

**Cause.** `refused`: the account or the SSH key was not accepted, the sudo password is missing, or the SSH identity changed or is not known. `down`: machine off, wrong address or closed port. `failed`: Python 3 is missing or the temporary folder could not be created.

**What to do.** Read the solution beside the machine. Test with `ssh`, fix the account or the address, and save the sudo password as a secret. If the identity changed, confirm with whoever takes care of the server before forgetting the old one: another one may be in its place.

```bash
{{bin}} ansible ping --limit web-01
{{bin}} ansible host set web-01 --address 10.0.0.15 --user deploy
{{bin}} ansible secret set --as become --host web-01
```

**Exit code.** `5`.

## Limits

Apple messages, `xcode-select` windows and extension approval change between macOS versions and are only confirmed on a real Mac.
