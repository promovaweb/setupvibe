# ansible-lint

<!-- setupvibe:catalog:start -->

**ansible-lint**: Checker of Ansible playbooks and roles.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `26.11.1` | `exact` | optional | - |
| `macos` | `26.11.1` | `exact` | optional | - |
| `omarchy` | `26.11.1` | `exact` | optional | - |
| `linux` | `26.11.1` | `exact` | optional | - |
| `server` | `26.11.1` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `pipx:ansible-lint@26.11.1` | - | no |
| `debian` | `mise` | `pipx:ansible-lint@26.11.1` | - | no |
| `mint` | `mise` | `pipx:ansible-lint@26.11.1` | - | no |
| `zorin` | `mise` | `pipx:ansible-lint@26.11.1` | - | no |
| `arch` | `mise` | `pipx:ansible-lint@26.11.1` | - | no |
| `omarchy` | `mise` | `pipx:ansible-lint@26.11.1` | - | no |
| `bluefin` | `mise` | `pipx:ansible-lint@26.11.1` | - | no |
| `macos` | `mise` | `pipx:ansible-lint@26.11.1` | - | no |
| `wsl` | `mise` | `pipx:ansible-lint@26.11.1` | - | no |

- **Dependencies:** [uv](../languages/uv.md)
- **Verify:** (`remote`, `macos`, `linux`, `server`) `ansible-lint --version`; (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'pipx:ansible-lint@{version}' -- ansible-lint --version`
- **Kits:** None.
- **Official links:** [Official website](https://github.com/ansible/ansible-lint), [Official documentation](https://docs.ansible.com/projects/lint/)

<!-- setupvibe:catalog:end -->

## What it is

ansible-lint reads the playbooks, roles and variables of an [Ansible](ansible.md) project and shows what is wrong before any server is changed. It finds syntax errors, modules that do not exist and habits that tend to cause trouble, always with the file, the line and the rule. It corrects part of the findings itself.

## How SetupVibe installs it

- **`linux`, `remote`, `macos` and `server` editions:** installs `pipx:ansible-lint@26.11.1` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo, after its [uv](../languages/uv.md) dependency.
- **`omarchy` edition:** installs the same version through the mise of SetupVibe, with the data in `~/.setupvibe/omarchy/mise`, without touching the mise of Omarchy.
- **Separate environment:** ansible-lint brings an `ansible-core` of its own and stays out of the environment of the `ansible` item. Updating or removing one does not change the other.
- **Windows:** ansible-lint does not run on Windows; use the `remote` edition inside WSL.
- **Version, verify and idempotency:** pinned to `26.11.1` (`exact` policy). Verify runs `ansible-lint --version`. Re-running skips the item once verify passes (pass `--force` to reinstall).

```bash
setupvibe linux install ansible-lint --dry-run
```

## Where the files go

- **mise-managed environment:** `~/.local/share/mise/installs/pipx-ansible-lint/26.11.1/`; on `omarchy`, `~/.setupvibe/omarchy/mise/installs/pipx-ansible-lint/26.11.1/`.
- **Shim on `PATH`:** `~/.local/share/mise/shims/ansible-lint`. On `omarchy`, a link at `~/.local/bin/ansible-lint`.
- **Project configuration:** `.ansible-lint`, in the folder of the project, when you create one.

## Practical guide

Install the item before checking a project:

```bash
setupvibe linux install ansible-lint
```

Check the whole project, from its folder, with only the basic rules and without the internet:

```bash
ansible-lint --offline --profile basic
```

Check a single file:

```bash
ansible-lint --offline site.yml
```

See every rule and which ones have an automatic correction (`autofix`):

```bash
ansible-lint -L
```

Correct what is automatic. This command changes the files right away, so save your work in Git first:

```bash
ansible-lint --offline --profile basic --fix
```

The same commands work on `omarchy`.

## Configuration

SetupVibe writes no configuration for ansible-lint. To keep the profile and the ignored rules with the project, create a `.ansible-lint` in its folder:

```yaml
profile: basic
skip_list:
  - yaml[line-length]
```

Profiles go from `min`, the simplest, to `production`, the strictest.

## Remove

```bash
setupvibe linux remove ansible-lint --dry-run
```

Removal runs `mise unuse --global --yes pipx:ansible-lint`. Ansible, your projects and the `.ansible-lint` files are kept.

## Common problems

- **`couldn't resolve module/action`:** the collection of the module is missing, or ansible-lint does not see it, since its environment is separate. List the collections with `ansible-galaxy collection list` and install the missing one with `ansible-galaxy collection install` followed by its name.
- **Old project with hundreds of findings:** start with `--profile basic`, correct it in parts and raise the profile later.
- **`Invalid configuration file`:** the message says which field of `.ansible-lint` was refused. Check its name and value in the [official documentation](https://docs.ansible.com/projects/lint/configuring/).

## Links

- [ansible-lint official website](https://github.com/ansible/ansible-lint) and [Official documentation](https://docs.ansible.com/projects/lint/)
- Concepts: [Ansible](../../concepts/ansible.md), [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Server](../../../../server/docs/en/cli.md)

Back to [DevOps](README.md) or the [main documentation](../../README.md).
