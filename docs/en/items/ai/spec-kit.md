# Spec Kit

<!-- setupvibe:catalog:start -->

**Spec Kit**: GitHub Spec Kit (`specify`), from the official repository.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `1.4.0` | `exact` | optional | - |
| `macos` | `1.4.0` | `exact` | optional | - |
| `linux` | `1.4.0` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `pipx:git+https://github.com/github/spec-kit.git@v1.4.0` | - | no |
| `debian` | `mise` | `pipx:git+https://github.com/github/spec-kit.git@v1.4.0` | - | no |
| `mint` | `mise` | `pipx:git+https://github.com/github/spec-kit.git@v1.4.0` | - | no |
| `zorin` | `mise` | `pipx:git+https://github.com/github/spec-kit.git@v1.4.0` | - | no |
| `arch` | `mise` | `pipx:git+https://github.com/github/spec-kit.git@v1.4.0` | - | no |
| `bluefin` | `mise` | `pipx:git+https://github.com/github/spec-kit.git@v1.4.0` | - | no |
| `macos` | `mise` | `pipx:git+https://github.com/github/spec-kit.git@v1.4.0` | - | no |
| `wsl` | `mise` | `pipx:git+https://github.com/github/spec-kit.git@v1.4.0` | - | no |

- **Dependencies:** [uv](../languages/uv.md)
- **Verify:** `specify --version`
- **Kits:** [AI](../../kits/ai.md)
- **Official links:** [Official website](https://github.com/github/spec-kit)

<!-- setupvibe:catalog:end -->

## What it is

Spec Kit (`specify`, by GitHub) scaffolds spec-driven workflows for coding agents, generating templates, checklists and agent integrations for Claude Code, Codex, Copilot, Gemini and others. It is included in SetupVibe's AI kit on `linux`, `remote` and `macos`.

## How SetupVibe installs it

- **`linux`, `remote` and `macos` editions:** installs `pipx:git+https://github.com/github/spec-kit.git@v1.4.0` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo, after its [uv](../languages/uv.md) dependency.
- **Version, verify and idempotency:** pinned to tag `v1.4.0` (`exact`). Verify checks `specify --version`. Re-running skips the item once verify succeeds.

```bash
setupvibe linux install spec-kit --dry-run
```

## Where the files go

- **mise-managed virtual environment:** `~/.local/share/mise/installs/pipx-git-https-github-com-github-spec-kit-git/` and shim at `~/.local/share/mise/shims/specify`.
- **Per-project files:** `.specify/` created at the repository root by `specify init`.

## Practical guide

Verify the version and check available tools and agents:

```bash
specify --version
specify check
```

Create a new project configured for a specific agent:

```bash
specify init my-project --ai claude
```

Initialize Spec Kit in the current directory without creating a subfolder:

```bash
specify init --here --ai codex
```

## Configuration

Spec Kit requires no separate login; it creates `.specify/` and agent templates inside each project. SetupVibe writes no extra configuration files for it.

## Remove

```bash
setupvibe linux remove spec-kit --dry-run
```

Removal runs `mise unuse --global --yes pipx:git+https://github.com/github/spec-kit.git` while keeping `.specify/` inside your repositories.

## Common problems

- **`specify: command not found`:** reload `mise` shims with `exec $SHELL -l` and check `setupvibe linux doctor`.
- **Clone error during install:** the `pipx:git+...` backend requires HTTPS access to GitHub and a working `uv` install; check `uv --version` and retry with `setupvibe linux install spec-kit --force`.

## Links

- [Spec Kit official repository](https://github.com/github/spec-kit)
- Kit: [AI](../../kits/ai.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Remote](../../../../remote/docs/en/cli.md)

Back to [AI](README.md) or the [main documentation](../../README.md).
