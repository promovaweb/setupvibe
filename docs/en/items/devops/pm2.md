# PM2

<!-- setupvibe:catalog:start -->

**PM2**: Node.js process manager, with optional autostart.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `7.1.2` | `exact` | optional | - |
| `macos` | `7.1.2` | `exact` | optional | - |
| `linux` | `7.1.2` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:pm2@7.1.2` | - | no |
| `debian` | `mise` | `npm:pm2@7.1.2` | - | no |
| `mint` | `mise` | `npm:pm2@7.1.2` | - | no |
| `zorin` | `mise` | `npm:pm2@7.1.2` | - | no |
| `arch` | `mise` | `npm:pm2@7.1.2` | - | no |
| `bluefin` | `mise` | `npm:pm2@7.1.2` | - | no |
| `macos` | `mise` | `npm:pm2@7.1.2` | - | no |
| `wsl` | `mise` | `npm:pm2@7.1.2` | - | no |

- **Dependencies:** [Node.js](../languages/node.md)
- **Verify:** `pm2 --version` (expected output: `7.1.2`)
- **Kits:** [Node and JavaScript](../../kits/javascript.md)
- **Official links:** [Official website](https://pm2.keymetrics.io/), [Official documentation](https://pm2.keymetrics.io/docs/usage/quick-start/)

<!-- setupvibe:catalog:end -->

## What it is

PM2 is a process manager for Node.js applications that keeps services running in the background, restarts crashed processes, aggregates logs and restores apps after a reboot. In SetupVibe, it is part of the JavaScript kit and a dependency of [Agentlytics](../ai/agentlytics.md).

## How SetupVibe installs it

- **`linux`, `remote` and `macos` editions:** installs `npm:pm2@7.1.2` via [mise](../../concepts/mise.md) using `mise use --global --yes npm:pm2@7.1.2`, without sudo, after ensuring [Node.js](../languages/node.md) is installed.
- **Optional autostart on Linux:** when running `auto` with PM2 autostart enabled, SetupVibe runs the `pm2-autostart` step, saving the current list (`mise exec -- pm2 save --force`) and registering the `systemd` unit for your user with sudo (`pm2 startup systemd -u <user> --hp <home>`).
- **Version, verify and idempotency:** pinned to `7.1.2` (`exact`). Verify checks `pm2 --version` for `7.1.2`. Re-running skips the item once verify succeeds.

```bash
setupvibe linux install pm2 --dry-run
```

## Where the files go

- **mise installation:** `~/.local/share/mise/installs/npm-pm2/7.1.2/` and shim at `~/.local/share/mise/shims/pm2`.
- **State, logs and process dump:** `~/.pm2/` (including `~/.pm2/dump.pm2` and `~/.pm2/logs/`).
- **systemd unit (when enabled):** `pm2-<user>.service` in `/etc/systemd/system/`.

## Practical guide

Start an application in the background with a name:

```bash
pm2 start app.js --name my-api
```

List active processes and stream logs:

```bash
pm2 list
pm2 logs my-api
```

Monitor live CPU and memory usage:

```bash
pm2 monit
```

Restart or delete a managed process:

```bash
pm2 restart my-api
pm2 delete my-api
```

Save the current process list for boot recovery:

```bash
pm2 save
```

## Configuration

PM2 stores its state under `~/.pm2/`. SetupVibe only creates the `systemd` startup unit when you enable PM2 autostart during `auto`; otherwise it leaves PM2 configuration untouched.

## Remove

```bash
setupvibe linux remove pm2 --dry-run
```

Removal runs `mise unuse --global --yes npm:pm2` and keeps `~/.pm2/`. If [Agentlytics](../ai/agentlytics.md) is selected, SetupVibe requires `--force` to remove PM2.

## Common problems

- **Processes disappear after a reboot:** the process list was not saved or the startup service was not registered. Check `systemctl status "pm2-$USER"`, run `pm2 save`, and run `pm2 startup` if needed.
- **PM2 version does not match the catalog:** another global npm copy appears earlier in `PATH`. Check `which -a pm2` and run `setupvibe linux doctor`.
- **PM2 daemon out of sync after a Node update:** run `pm2 update` to reload the in-memory daemon with the active runtime.

## Links

- [PM2 official website](https://pm2.keymetrics.io/) and [Official quick start](https://pm2.keymetrics.io/docs/usage/quick-start/)
- Kit: [Node and JavaScript](../../kits/javascript.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Remote](../../../../remote/docs/en/cli.md)

Back to [DevOps](README.md) or the [main documentation](../../README.md).
