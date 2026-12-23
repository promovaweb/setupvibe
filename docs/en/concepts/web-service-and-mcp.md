# Web service and MCP

In addition to the CLI and TUI, the same `setupvibe` executable runs as a background HTTP service (with a web interface, HTTP API and MCP over HTTP) and as a local MCP server over stdio.

## Web service and HTTP API

Service mode is available on Linux editions with systemd: `remote`, `linux`, `omarchy` and `server`. The `macos`, `windows` and `wsl` editions do not register the `service` group.

- **Run in the foreground:** `setupvibe <edition> service run` (or the global option `--service`) listens on `service.host:service.port`, `0.0.0.0:7373` by default, and answers `GET /healthz`.
- **Install with systemd:** `setupvibe <edition> service install` writes `/etc/systemd/system/setupvibe.service` with `~/.local/bin` and the `mise` shims on `PATH`, then enables and starts the unit.
- **Metrics and history:** the collector records system metrics every minute (plus directory sizes from `service.directories` every 10 minutes and Docker metrics when enabled) in `~/.setupvibe/service.db`, keeping 7 days of history.
- **Authentication and permissions:** on first launch, the terminal prints a one-time setup code to choose a 6-digit PIN in the web interface. Passwords use `argon2id`, sessions use an `HttpOnly` + `SameSite=Strict` cookie, and the HTTP API, Docker socket access and HTTP MCP endpoint stay off until you turn them on in the panel. The service does not terminate TLS: publish it over Tailscale (`tailscale panel on` or `tailscale serve`) or behind a reverse proxy.
- **TUI and web parity:** everything the edition's TUI shows or runs (inventory, kits, plan, confirmation, progress, Docker, Tailscale, users, logs and doctor) exists in the web UI using the same command engine.

## Docker Swarm logs and service actions

With Docker access enabled in `service settings --docker on`, the web service, TUI and CLI provide live log streaming and Swarm service actions:

- **Live logs:** `GET /api/v1/docker/logs` returns trailing lines (`tail` up to 5000, `since`, `timestamps`) and `GET /api/v1/docker/logs/stream` streams new lines over SSE (`line` and `end` events), including task and node for Swarm services. On the web, `/docker/logs/:kind/:ref` opens from the **Logs** action on containers and services; in the TUI, `l` opens the live logs panel (`p` pauses, `/` filters, `Esc` goes back).
- **Swarm service actions:** `docker service scale <ref> <replicas>`, `docker service restart <ref>` and `docker service remove <ref>` run through the CLI, the TUI (`s`, `r` and `x` on the Services tab) and the web (**Scale**, **Restart** and **Remove** through `POST /api/v1/operations`), always with a plan and confirmation. Global services cannot be scaled and services belonging to a stack are not removed alone.
- **Docker Swarm stacks:** `docker stacks` and `docker stack show|export|save|deploy|remove` manage stacks with versioned files in `~/.setupvibe/stacks/<name>/stack.yml` (up to 10 versions in `versions/`, `0700`/`0600` permissions; the `portainer` stack uses `~/.setupvibe/portainer/stack.yml`). `docker stack export` reconstructs Compose YAML for stacks created outside SetupVibe for review, and `docker stack save` validates with `docker stack config` (512 KiB limit, Docker CLI 25+). Over HTTP, `GET /api/v1/docker/stacks`, `GET /api/v1/docker/stacks/:name`, `GET /api/v1/docker/stacks/:name/export` and `PUT /api/v1/docker/stacks/:name/file` handle reads, export and saving; deploy and removal go through `POST /api/v1/operations`. On the web, the **Stacks** collection opens `/docker/stacks/:name`, `/docker/stacks/new` and `/docker/stacks/:name/edit` (**Validate**, **Save**, **Save and deploy**, and removal with typed stack name); in the TUI, `Enter`, `l`, `n`, `e`, `g`, `d` and `x` operate the collection.
- **23 Docker tools in MCP:** over stdio and HTTP (when Docker access is on), MCP exposes the 6 reads, `docker_logs` (up to 1000 lines, no stream), the 10 container, service, image, volume and network actions, and the 6 stack tools (`docker_stacks`, `docker_stack_show`, `docker_stack_export`, `docker_stack_save`, `docker_stack_deploy` and `docker_stack_remove`), with action tools defaulting to `dry_run: true` and requiring `confirm: true` to execute (`docker_stack_save` writes on `dry_run: false` after validation). Over HTTP, no Docker tool appears when Docker access is off.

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
