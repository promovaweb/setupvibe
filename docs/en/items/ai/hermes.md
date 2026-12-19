# Hermes Agent

<!-- setupvibe:catalog:start -->

**Hermes Agent**: Nous Research agent. Its installer edits .bashrc and .profile.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `latest` | `managed` | optional | - |
| `macos` | `latest` | `managed` | optional | - |
| `linux` | `latest` | `managed` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `installer` | `https://hermes-agent.nousresearch.com/install.sh` | `none-official` | no |
| `debian` | `installer` | `https://hermes-agent.nousresearch.com/install.sh` | `none-official` | no |
| `mint` | `installer` | `https://hermes-agent.nousresearch.com/install.sh` | `none-official` | no |
| `zorin` | `installer` | `https://hermes-agent.nousresearch.com/install.sh` | `none-official` | no |
| `arch` | `installer` | `https://hermes-agent.nousresearch.com/install.sh` | `none-official` | no |
| `bluefin` | `installer` | `https://hermes-agent.nousresearch.com/install.sh` | `none-official` | no |
| `macos` | `installer` | `https://hermes-agent.nousresearch.com/install.sh` | `none-official` | no |
| `wsl` | `installer` | `https://hermes-agent.nousresearch.com/install.sh` | `none-official` | no |

- **Dependencies:** None.
- **Verify:** `hermes --version`
- **Kits:** [AI](../../kits/ai.md)
- **Official links:** [Official website](https://github.com/NousResearch/hermes-agent)

<!-- setupvibe:catalog:end -->

## What it is

Hermes Agent (`hermes`) is Nous Research's terminal agent supporting multiple models, interactive chat, Git worktree execution and one-shot prompts. It is included in SetupVibe's AI kit on `linux`, `remote` and `macos`.

## How SetupVibe installs it

- **`linux`, `remote` and `macos` editions:** downloads the official script `https://hermes-agent.nousresearch.com/install.sh` to `~/.setupvibe/tmp/hermes-installer` and runs it with `bash`, without sudo.
- **Shell files note:** Hermes's own official installer modifies `~/.bashrc` and `~/.profile` to add its binary directory to `PATH`.
- **Version, verify and idempotency:** follows the `managed` (`latest`) policy. Verify runs `hermes --version`. Re-running skips the item once verify passes.

```bash
setupvibe linux install hermes --dry-run
```

## Where the files go

- **Binary:** installed by the official script to `~/.local/bin/hermes` (or the path chosen by Nous Research's installer).
- **User configuration and state:** `~/.hermes/`.
- **Shell files modified by the upstream installer:** `~/.bashrc` and `~/.profile`.

## Practical guide

Verify the installed version:

```bash
hermes --version
```

Select a model and configure your provider:

```bash
hermes model
```

Start an interactive chat session:

```bash
hermes chat
```

Run a one-shot prompt:

```bash
hermes -z "list the configuration files"
```

## Configuration

Provider authentication and model selection are configured inside `hermes` (`hermes model` or provider environment variables) and stored under `~/.hermes/`. SetupVibe does not write credentials there; check `~/.bashrc` and `~/.profile` if you track your dotfiles in Git.

## Remove

```bash
setupvibe linux remove hermes --dry-run
```

Because it uses the `installer` method, `remove` points to the vendor steps: delete the `hermes` binary, remove `~/.hermes/` if desired, and clean up the lines added to `~/.bashrc` and `~/.profile`.

## Common problems

- **`hermes: command not found`:** reload your shell with `exec $SHELL -l` so the updated `PATH` applies.
- **Unexpected edits in `~/.bashrc` or `~/.profile`:** the upstream Hermes installer appends its `PATH` export there; inspect the end of both files if you manage dotfiles manually.

## Links

- [Hermes Agent official repository](https://github.com/NousResearch/hermes-agent)
- Kit: [AI](../../kits/ai.md)
- Concepts: [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Remote](../../../../remote/docs/en/cli.md)

Back to [AI](README.md) or the [main documentation](../../README.md).
