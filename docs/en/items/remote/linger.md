# User lingering

<!-- setupvibe:catalog:start -->

**User lingering**: Keeps user services, tmux, Herdr and agents running after logout.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `system` | `system` | optional | `remoto` |
| `linux` | `system` | `system` | optional | `remoto` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `config` | `loginctl enable-linger` | - | - |
| `debian` | `config` | `loginctl enable-linger` | - | - |
| `mint` | `config` | `loginctl enable-linger` | - | - |
| `zorin` | `config` | `loginctl enable-linger` | - | - |
| `arch` | `config` | `loginctl enable-linger` | - | - |
| `bluefin` | `config` | `loginctl enable-linger` | - | - |

- **Dependencies:** None.
- **Verify:** `loginctl show-user $USER --property=Linger`
- **Kits:** None.
- **Official links:** [Official website](https://www.freedesktop.org/software/systemd/man/loginctl.html)

<!-- setupvibe:catalog:end -->

## What it is

User lingering (`loginctl enable-linger`) tells `systemd` to keep your user manager and background processes (such as `tmux`, [Herdr](../ai/herdr.md), coding agents and the SetupVibe web service) running after you close your SSH session. It is part of the `remoto` profile on `remote` and `linux`.

## How SetupVibe installs it

- **Ubuntu, Debian, Mint, Zorin, Arch and Bluefin (`remote`, `linux`):** uses the `config` method (`loginctl enable-linger`). During `auto`, SetupVibe runs `sudo loginctl enable-linger <user>` for the working user.
- **macOS, Windows and WSL:** does not apply (only available on Linux systems running `systemd-logind`).
- **Version, verify and idempotency:** follows the `system` policy. Verify checks `loginctl show-user $USER --property=Linger`. Re-running is idempotent and does not restart active user services.

```bash
setupvibe remote install linger --dry-run
```

## Where the files go

- **State marker written by `systemd-logind`:** empty marker file at `/var/lib/systemd/linger/<user>`.

## Practical guide

Check whether lingering is enabled for your user (expected output `Linger=yes`):

```bash
loginctl show-user "$USER" --property=Linger
```

Enable lingering manually for a user:

```bash
sudo loginctl enable-linger "$USER"
```

List active user services kept alive by `systemd --user`:

```bash
systemctl --user list-units --type=service --state=running
```

## Configuration

The only system change SetupVibe makes is running `loginctl enable-linger <user>`, which creates `/var/lib/systemd/linger/<user>`. It takes effect on subsequent logouts, keeping `systemd --user` and background processes alive.

## Remove

```bash
setupvibe remote remove linger --dry-run
```

Because this item uses the `config` method, `remove` does not change system state automatically. To disable lingering manually:

```bash
sudo loginctl disable-linger "$USER"
```

## Common problems

- **`Failed to connect to bus` or `System has not been booted with systemd`:** the host (for example a container without `systemd`) does not run `systemd-logind`. Check `ps -p 1 -o comm=`.
- **`tmux` session still ended on SSH logout:** verify `loginctl show-user "$USER" --property=Linger` returns `Linger=yes`, then reconnect and test again.

## Links

- [Official `loginctl` manual](https://www.freedesktop.org/software/systemd/man/loginctl.html)
- Concepts: [Install methods](../../concepts/install-methods.md), [Web service and MCP](../../concepts/web-service-and-mcp.md)
- CLI reference: [Remote](../../../../remote/docs/en/cli.md), [Linux](../../../../linux/docs/en/cli.md)

Back to [Remote access](README.md) or the [main documentation](../../README.md).
