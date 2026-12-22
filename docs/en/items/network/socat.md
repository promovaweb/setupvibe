# socat

<!-- setupvibe:catalog:start -->

**socat**: Multipurpose bidirectional relay for TCP, UDP, Unix sockets, files and pipes.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | optional | - |
| `macos` | `distro` | `distro` | optional | - |
| `omarchy` | `distro` | `distro` | optional | - |
| `linux` | `distro` | `distro` | optional | - |
| `server` | `distro` | `distro` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `socat` | - | yes |
| `debian` | `native` | `socat` | - | yes |
| `mint` | `native` | `socat` | - | yes |
| `zorin` | `native` | `socat` | - | yes |
| `arch` | `native` | `socat` | - | yes |
| `omarchy` | `native` | `socat` | - | no |
| `bluefin` | `brew` | `socat` | - | no |
| `macos` | `brew` | `socat` | - | no |
| `wsl` | `native` | `socat` | - | yes |

- **Dependencies:** None.
- **Verify:** `socat -V` (expected output: `socat version`)
- **Kits:** [Network](../../kits/network.md)
- **Official links:** [Official website](https://repo.or.cz/socat.git), [Official documentation](https://www.dest-unreach.org/socat/doc/socat.html)

<!-- setupvibe:catalog:end -->

## What it is

`socat` is a multipurpose bidirectional relay connecting two independent data streams such as TCP/UDP ports, Unix domain sockets, files and pipes. It belongs to the SetupVibe `network` kit for network debugging and socket forwarding.

## How SetupVibe installs it

SetupVibe installs the official system package:

- **Debian, Ubuntu, Mint, Zorin, WSL and Server:** `socat` via `apt-get` (uses `sudo`).
- **Arch Linux:** `socat` via `pacman` (uses `sudo`).
- **Omarchy:** `socat` via `omarchy pkg add`.
- **macOS and Bluefin:** `socat` formula via Homebrew.
- **Windows:** `unsupported` (use WSL on Windows).
- **Verification:** runs `socat -V` and expects `socat version`.
- **Idempotency:** a second run confirms the package is already present.

```bash
setupvibe linux install socat --dry-run
```

## Where the files go

- **Debian, Ubuntu, Arch and Omarchy:** `/usr/bin/socat`.
- **macOS and Bluefin:** Homebrew `bin/` directory.

## Practical guide

Check version and compiled features:

```bash
socat -V
```

Forward a local TCP port to a Unix socket:

```bash
socat TCP-LISTEN:2375,bind=127.0.0.1,reuseaddr,fork UNIX-CONNECT:/var/run/docker.sock
```

Open an interactive TCP connection from stdio:

```bash
socat - TCP:example.com:80
```

## Configuration

SetupVibe writes no configuration files and creates no background services for `socat`.

## Remove

Preview and remove the item:

```bash
setupvibe linux remove socat --dry-run
setupvibe linux remove socat
```

Removal uses the system package manager only when SetupVibe installed the package.

## Common problems

- **`Address already in use`:** another process already binds that port. Add `,reuseaddr` or choose a free port.
- **Permission denied on a Unix socket:** verify socket permissions or your user group membership.

## Links

- [socat source repository](https://repo.or.cz/socat.git)
- [Official socat manual](https://www.dest-unreach.org/socat/doc/socat.html)
- [Network kit](../../kits/network.md)
- [Concept: install methods](../../concepts/install-methods.md)
- [Back to Network category](README.md) and [SetupVibe documentation](../../README.md)
