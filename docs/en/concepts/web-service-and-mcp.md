# Web service and MCP

In addition to the CLI and TUI, the same `setupvibe` executable runs as a background HTTP service (with a web interface, HTTP API and MCP over HTTP) and as a local MCP server over stdio.

## Web service and HTTP API

Service mode is available on Linux editions with systemd: `remote`, `linux`, `omarchy` and `server`. The `macos`, `windows` and `wsl` editions do not register the `service` group.

- **Run in the foreground:** `setupvibe <edition> service run` (or the global option `--service`) listens on `service.host:service.port`, `0.0.0.0:7373` by default, and answers `GET /healthz`.
- **Install with systemd:** `setupvibe <edition> service install` writes `/etc/systemd/system/setupvibe.service` with `~/.local/bin` and the `mise` shims on `PATH`, then enables and starts the unit.
- **Metrics and history:** the collector records system metrics every minute (plus directory sizes from `service.directories` every 10 minutes and Docker metrics when enabled) in `~/.setupvibe/service.db`, keeping 7 days of history.
- **Authentication and permissions:** on first launch, the terminal prints a one-time setup code to choose a 6-digit PIN in the web interface. Passwords use `argon2id`, sessions use an `HttpOnly` + `SameSite=Strict` cookie, and the HTTP API, Docker socket access and HTTP MCP endpoint stay off until you turn them on in the panel. The service does not terminate TLS: publish it over Tailscale (`tailscale panel on` or `tailscale serve`) or behind a reverse proxy.
- **TUI and web parity:** everything the edition's TUI shows or runs (inventory, kits, plan, confirmation, progress, Docker, [Proxmox](proxmox.md), Tailscale, users, logs and doctor) exists in the web UI using the same command engine.
- **Tailscale credential and Machines:** the web has the Credential and Network views of Tailscale and the Machines module (`/machines`, with List, Keys and History at `/machines/runs`), with the `GET /api/v1/tailscale/credential`, `GET /api/v1/tailscale/network`, `GET /api/v1/machines`, `GET /api/v1/machines/runs` and `GET /api/v1/machines/:name/runs` routes, and changes through `POST /api/v1/operations` (`update`, `reboot`, `remote-init` and `ansible-inventory`). The credential comes in only through `POST /api/v1/tailscale/credential`, with a signed-in session, never with the API key. The API refuses `machines ssh`, `machines run` and `sudo_secret` on `machines` operations. No route takes a password. See [Tailscale credential](tailscale-credential.md) and [Machines](machines.md).

## Docker Swarm logs and service actions

With Docker access enabled in `service settings --docker on`, the web service, TUI and CLI provide live log streaming and Swarm service actions:

- **Live logs:** `GET /api/v1/docker/logs` returns trailing lines (`tail` up to 5000, `since`, `timestamps`) and `GET /api/v1/docker/logs/stream` streams new lines over SSE (`line` and `end` events), including task and node for Swarm services. On the web, `/docker/logs/:kind/:ref` opens from the **Logs** action on containers and services; in the TUI, `l` opens the live logs panel (`p` pauses, `/` filters, `Esc` goes back).
- **Swarm service actions:** `docker service scale <ref> <replicas>`, `docker service restart <ref>` and `docker service remove <ref>` run through the CLI, the TUI (`s`, `r` and `x` on the Services tab) and the web (**Scale**, **Restart** and **Remove** through `POST /api/v1/operations`), always with a plan and confirmation. Global services cannot be scaled and services belonging to a stack are not removed alone.
- **Docker Swarm stacks:** `docker stacks` and `docker stack show|candidates|adopt|release|graph|save|deploy|remove` manage stacks through their source file registered in `managed_stacks` in `service.db` (no YAML reconstruction from running services). `docker stack candidates` scans `docker.stackSearchPaths` and ranks matches by similarity to running services; `docker stack adopt` binds the source file and `docker stack release` unbinds without touching the file or Swarm. Edits write in place with a `--base-sha256` lock, validation via `docker stack config` in the source directory (resolving relative paths, 512 KiB limit, Docker CLI 25+) and up to 10 previous versions in `~/.setupvibe/stacks/<name>/versions/` (`0700`/`0600`). Unmanaged stacks stay read-only, and removing an adopted stack never deletes its source file. Over HTTP, `GET /api/v1/docker/stacks`, `GET /api/v1/docker/stacks/candidates`, `GET /api/v1/docker/stacks/:name`, `GET /api/v1/docker/stacks/:name/graph`, `GET /api/v1/docker/stacks/:name/source` and `PUT /api/v1/docker/stacks/:name/file` (with `baseSha256` and `409` on conflict) handle reads, map and saving; `adopt stack`, `release stack`, deploy and removal go through `POST /api/v1/operations`. On the web, the **Stacks** collection opens **Select server stacks** (`/docker/stacks/fontes`), detail with **Services**, **Map** and **Source file** tabs (`/docker/stacks/:name`), **Stack map** (`/docker/stacks/:name/mapa`), `/docker/stacks/new` and `/docker/stacks/:name/edit`; in the TUI, `f`, `Enter`, `m`, `l`, `n`, `e`, `d` and `x` operate the collection.
- **Swarm: nodes, joining machines, secrets and configs:** `docker nodes`, `docker node show|availability|promote|demote|label|remove`, `docker swarm join|rotate`, `docker secrets`, `docker secret show|create|remove`, `docker configs`, `docker config show|create|remove`, `docker network show|create` and `docker volume show|create` run through the CLI, the TUI (Nodes, Secrets and Configs collections) and the web (`/docker/nodes`, `/docker/swarm/join`, `/docker/secrets` and `/docker/configs`). The join token only shows in the terminal, with `docker swarm join <role> --reveal`, and the value of a secret never comes back. Creating secrets and configs through the API uses `POST /api/v1/docker/secrets` and `POST /api/v1/docker/configs`, session only; the other changes go through `POST /api/v1/operations`. The terms and precautions are in [Docker Swarm](docker-swarm.md).
- **Local log history:** `docker logs history sources|show|enable|disable|read|export|clear` keeps the logs of a container or a service in `~/.setupvibe/docker-logs/`, 1 to 90 days per source (7 by default), with the global cap `service.docker_logs_max_mb` (500 MB). Saving starts when you turn it on, the day is in UTC, turning off keeps the files and clearing is final. In the API, `GET /api/v1/docker/logs/history` and the source routes read, filter and download; in the web, `/docker/logs/history`; in the TUI, the `H` key in the Docker module.
- **31 Docker tools in MCP:** over stdio and HTTP (when Docker access is on), MCP exposes the 6 reads, `docker_logs` (up to 1000 lines, no stream), the 10 container, service, image, volume and network actions, the 9 stack tools, the 2 Swarm tools (`docker_swarm` and `docker_swarm_action`) and the 3 log history tools (`docker_log_history_sources`, `docker_log_history_read` and `docker_log_history_enable`). The stack tools are `docker_stacks`, `docker_stack_show`, `docker_stack_candidates`, `docker_stack_adopt`, `docker_stack_release`, `docker_stack_graph`, `docker_stack_save`, `docker_stack_deploy` and `docker_stack_remove`, with action tools defaulting to `dry_run: true` and requiring `confirm: true` to execute (`docker_stack_save` writes on `dry_run: false` after validation and `base_sha256` check). Over HTTP, no Docker tool appears when Docker access is off.

```bash
setupvibe remote service run --port 7373
setupvibe remote service install --dry-run
setupvibe remote service status
setupvibe remote service url
```

## MCP server (stdio and HTTP)

The MCP server exposes tools, resources and prompts so AI coding agents (Claude Code, Codex, OpenCode and compatible clients) can inspect the machine, read embedded documentation and run operations with plans and checks.

- **MCP over stdio (all editions):** run `setupvibe mcp` (using the saved edition) or `setupvibe <edition> mcp`. To register the server automatically in Claude Code, Codex or OpenCode, run `setupvibe <edition> mcp install --dry-run` and then without `--dry-run`.
- **MCP over HTTP (editions with service):** once the API and an API key are enabled on the service, the same HTTP server exposes the MCP endpoint over the network, letting an agent reach a remote VPS or server. You can also run stdio over SSH without a TTY (`ssh -T dev@vps /usr/local/bin/setupvibe remote mcp`).
- **Tailscale and Machines in MCP:** on Remote, Server, Linux and Omarchy, `tailscale_network` reads the tailnet without the credential, `tailscale_network_action` only approves a machine, `machines` reads the list and the action history (`view: runs`) without opening SSH and `machines_action` reads the state now, installs Tailscale or updates packages (`update`) with a plan by default. Terminal, free command, reboot, `remote init` and inventory stay out, and no tool takes a password or a key.

```json
{
  "mcpServers": {
    "setupvibe": {
      "command": "/usr/local/bin/setupvibe",
      "args": ["remote", "mcp"]
    }
  }
}
```

## Where to go next

- Inspect every tool, resource and prompt in your edition's `mcp.md`, such as [remote/docs/en/mcp.md](../../../remote/docs/en/mcp.md) or [linux/docs/en/mcp.md](../../../linux/docs/en/mcp.md).
- See the `service` and `mcp` command groups in the [commands index](../commands/README.md#service).

Back to [Concepts](README.md) or to the [documentation home](../README.md).
