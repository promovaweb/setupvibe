# SetupVibe 2 concepts

This folder explains how SetupVibe 2 installs tools, structures catalogs, manages the shell, stores settings, exposes the web service and MCP server, manages Proxmox servers, takes care of Ansible projects, the Tailscale credential and the machines administered over SSH.

## Pages in this folder

| Page | What it explains |
| --- | --- |
| [mise](mise.md) | How SetupVibe uses mise to install and pin runtimes and CLIs, Omarchy isolation, `mise.lock` and the items installed through it. |
| [Kits](kits.md) | What the 13 ready-made kits are, how they differ from profiles and categories, the `bundle` commands and TUI/web usage. |
| [Profiles and inventory](profiles-and-inventory.md) | How per-edition inventories, categories, version policies and profiles (`essencial`, `remoto`) work. |
| [Channels and versions](channels-and-versions.md) | How `version.json`, the `stable` and `beta` channels, update notices and `upgrade` work. |
| [Install methods](install-methods.md) | Every method declared in the inventory schema (`native`, `mise`, `brew`, `winget`, `installer`, `archive`, `git`, `composer`, `gem`, `stack`, `config`, `preinstalled`, `unsupported`), idempotency, dry-run and removal. |
| [Shell and PATH](shell-and-path.md) | Managed blocks in `.zshrc` and `.bashrc`, `.local` files, backups, `PATH` order, Starship, tmux and aliases. |
| [Configuration](configuration.md) | Layout of `~/.setupvibe/`, `settings.json` keys, encrypted credentials vault and `SETUPVIBE_*` environment variables. |
| [Web service and MCP](web-service-and-mcp.md) | How the HTTP service, SQLite collector, authentication, web UI, API and MCP (stdio and HTTP) work. |
| [Proxmox](proxmox.md) | How to connect Proxmox VE servers over the API or on the node itself, create the token with the minimum permission, keep the secret, download and send images, create templates from cloud images, use your own cloud-init files, create, change and control VMs and LXC containers, change disks, CD media, boot order, cloud-init and network cards, create bridges, VLANs and bonds on a node, connect storages, see the disks of the nodes and create pools over them, take care of the services, the updates, the logs and the power of a node, see the history of use and tell when a storage fills, manage users, roles, tokens and permissions, take care of the firewall, make, schedule and restore backups, migrate between nodes and open the console of a machine or the shell of a node. |
| [Docker Swarm](docker-swarm.md) | Manager and worker, majority and an odd number of managers, draining a node before shutting it down, labels, overlay network, secret and config, how to replace a secret in use, how to add a new machine to the cluster and the local Docker log history. |
| [Ansible](ansible.md) | The terms of Ansible, where machines, variables, secrets and keys are kept, what goes to Git, an example from a new project to the first connection, the copy and the change of the key and the common problems. |
| [Tailscale credential](tailscale-credential.md) | Which credential to create (OAuth client with the `all` scope or API token), what each permission enables, where it is stored, the two ways to put a machine in the tailnet and how to revoke it. |
| [Machines](machines.md) | The list of machines administered over SSH: adding, importing from five sources, confirming the fingerprint, keys, state, Tailscale on several and what the module does not do. |

Back to the [documentation home](../README.md).
