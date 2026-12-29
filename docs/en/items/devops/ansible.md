# Ansible

<!-- setupvibe:catalog:start -->

**Ansible**: Automation and configuration management.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `14.6.0` | `exact` | optional | - |
| `macos` | `14.6.0` | `exact` | optional | - |
| `omarchy` | `14.6.0` | `exact` | optional | - |
| `linux` | `14.6.0` | `exact` | optional | - |
| `server` | `14.6.0` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `pipx:ansible@14.6.0` | - | no |
| `debian` | `mise` | `pipx:ansible@14.6.0` | - | no |
| `mint` | `mise` | `pipx:ansible@14.6.0` | - | no |
| `zorin` | `mise` | `pipx:ansible@14.6.0` | - | no |
| `arch` | `mise` | `pipx:ansible@14.6.0` | - | no |
| `omarchy` | `mise` | `pipx:ansible@14.6.0` | - | no |
| `bluefin` | `mise` | `pipx:ansible@14.6.0` | - | no |
| `macos` | `mise` | `pipx:ansible@14.6.0` | - | no |
| `wsl` | `mise` | `pipx:ansible@14.6.0` | - | no |

- **Dependencies:** [uv](../languages/uv.md)
- **Verify:** `ansible --version`
- **Kits:** [Docker and DevOps](../../kits/devops.md)
- **Official links:** [Official website](https://www.ansible.com/), [Official documentation](https://docs.ansible.com/)

<!-- setupvibe:catalog:end -->

## What it is

Ansible automates server provisioning, system configuration and application deployment over SSH without installing agents on target machines. SetupVibe includes it for managing VPS instances, Docker Swarm clusters and Linux fleets directly from the terminal.

## How SetupVibe installs it

- **`linux`, `remote`, `macos` and `server` editions:** installs `pipx:ansible@14.6.0` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo, after installing its [uv](../languages/uv.md) dependency.
- **`omarchy` edition:** installs the same version through the mise of SetupVibe, with the data in `~/.setupvibe/omarchy/mise`, without touching the mise of Omarchy. The extra step below is the same.
- **Python version:** the installation uses Python 3.14 (`UV_PYTHON=3.14`), which uv downloads when it is missing. The `ansible-core` 2.21 of this version does not start on Python 3.15. An installed Ansible that does not start is rebuilt with Python 3.14 when you install the item again.
- **Post-install step (`ansible:env`):** right after `mise`, SetupVibe injects `docker[ssh]` and `requests` into Ansible's virtual environment using `mise exec -- uv pip install --python <venv>/bin/python docker[ssh] requests` and symlinks every `ansible*` executable (`ansible`, `ansible-playbook`, `ansible-galaxy`, etc.) into `~/.local/bin/`.
- **Windows:** Ansible does not run as a native Windows control node; use the `remote` edition inside WSL.
- **Version, verify and idempotency:** pinned to `14.6.0` (`exact` policy). Verify runs `ansible --version`. Re-running skips the item once verify passes (pass `--force` to reinstall).

```bash
setupvibe linux install ansible --dry-run
```

## Where the files go

- **mise-managed virtual environment:** `~/.local/share/mise/installs/pipx-ansible/14.6.0/`; on `omarchy`, `~/.setupvibe/omarchy/mise/installs/pipx-ansible/14.6.0/`.
- **Shims and symlinks on `PATH`:** shims in `~/.local/share/mise/shims/` and `ansible*` symlinks in `~/.local/bin/`.
- **User config and collections:** `~/.ansible.cfg` (or project `ansible.cfg`) and `~/.ansible/collections/`.

## Practical guide

To create a project, register machines and keep encrypted passwords without writing the files by hand, use `setupvibe linux ansible`. The [Ansible](../../concepts/ansible.md) concept page explains the terms and has a full example.

Verify the installed version and Python interpreter:

```bash
ansible --version
```

Run a local `ping` module check:

```bash
ansible localhost -m ping
```

Run an ad-hoc command against an inventory:

```bash
ansible all -i inventory.ini -m command -a "uptime"
```

Dry-run a playbook without changing target hosts:

```bash
ansible-playbook site.yml -i inventory.ini --check
```

Install an Ansible Galaxy collection (such as `community.docker`):

```bash
ansible-galaxy collection install community.docker
```

## Configuration

The installation does not write an `ansible.cfg` file; `setupvibe linux ansible project init` creates one, inside the folder of the project. It only prepares the virtual environment with `docker[ssh]` and `requests` so Docker modules over SSH work out of the box.

## Remove

```bash
setupvibe linux remove ansible --dry-run
```

Removal runs `mise unuse --global --yes pipx:ansible`. If Ansible was already present and adopted by `init`, removal requires `--force`. Your inventories, playbooks and `~/.ansible/` directory are kept.

## Common problems

- **`ansible-playbook: command not found` right after install:** `~/.local/bin` is not yet loaded in the current shell's `PATH`. Check `echo "$PATH"` and run `exec $SHELL -l` or open a new terminal.
- **`community.docker` reports missing `requests` or `docker` Python packages:** the `ansible:env` step did not run or another `ansible` binary comes first in `PATH`. Check `which ansible` and run `setupvibe linux install ansible --force`.
- **SSH authentication failure on remote hosts:** verify connectivity first with `ssh user@host`, then rerun the playbook with `-vvv` to inspect key negotiation.

## Links

- [Ansible official website](https://www.ansible.com/) and [Official documentation](https://docs.ansible.com/)
- Kit: [Docker and DevOps](../../kits/devops.md)
- Concepts: [Ansible](../../concepts/ansible.md), [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Server](../../../../server/docs/en/cli.md)

Back to [DevOps](README.md) or the [main documentation](../../README.md).
