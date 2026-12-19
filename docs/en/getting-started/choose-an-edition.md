# Choose an edition

The same executable, `setupvibe`, has seven editions, one per kind of machine. The edition is the first argument of the command line and defines the commands, the item catalog, the TUI screens and the MCP tools. Use this page to pick the edition for your machine. The grammar and the order in which the binary resolves the edition are on the [documentation home](../README.md#how-the-edition-is-chosen).

## Which edition to use

| Your machine | Edition | Why |
| --- | --- | --- |
| VPS or headless machine with Debian or Ubuntu | `remote` | Prepares the working account, SSH, Tailscale, the shell and the development stack over SSH. |
| Debian inside WSL 2 or a QEMU VM | `remote`, inside the guest | The guest is a headless Debian. The host prepares the guest and calls Remote inside it. |
| Mac with macOS 12 or later | `macos` | Prepares the session account with Command Line Tools, Git, Zsh, mise, Starship and Homebrew, and installs the Mac catalog. |
| Windows 11 PC, to use Windows itself | `windows` | Installs the native kit: PowerShell, OpenSSH Client, Git, Node.js LTS, TypeScript and Tailscale, plus the Promovaweb CLIs. |
| Windows 11 PC, to have a Debian in WSL 2 | `wsl` | Enables WSL 2, creates or adopts Debian and prepares Remote inside it. |
| Omarchy workstation | `omarchy` | Complements Omarchy without replacing the shell, prompt, Tmux or Docker, and manages the Promovaweb pack and Debian VMs in QEMU. |
| Linux PC with a graphical session: Debian, Ubuntu, LMDE, Linux Mint, Zorin, Arch family or Universal Blue | `linux` | Prepares the development machine with the full catalog, the shell, Linux accounts, SetupVibe 1 migration and the security module. |
| Application server or Docker Swarm node with Ubuntu or Debian | `server` | Includes the security module (firewall, fail2ban, key-only SSH) and Docker Swarm. |

Remote, Omarchy, Linux and Server run on Linux. What sets `linux` apart is the graphical session: without one, Debian and Ubuntu use `remote` and other Linux systems use `server`.

On Windows, `windows` and `wsl` use the same executable and live side by side on the same host. Use `windows` for Windows and `wsl` for distributions. The Linux stack inside a distribution is prepared by `remote`.

## The seven editions

### Remote

- **System:** Debian 12 or later and Ubuntu 24.04 or later, x64 and arm64, without a graphical session, including Debian guests in WSL 2 and QEMU.
- **What it does:** `init` creates or adopts the working account and sets up sudo, the SSH key, Tailscale, Zsh, mise and Starship. Then you choose the runtimes and tools of the catalog, publish services on the tailnet with `tailscale serve` and manage Linux accounts.
- **What it refuses:** systems other than Debian or Ubuntu, versions below the minimum and `init` on a machine with a graphical session, with 11 (`UNSUPPORTED_SYSTEM`). Outside `init`, it refuses root with 12 (`ROOT`). The catalog has no graphical items and no Server security module.
- **Use instead:** `server` for a production server or Swarm, `omarchy` on Omarchy, `linux` on a Linux PC with a graphical session.
- [Guide](../editions/remote/README.md) · [Reference](../../../remote/docs/en/README.md)

### macOS

- **System:** macOS 12 or later, Intel and Apple Silicon.
- **What it does:** `init` prepares the session account: Command Line Tools, Git, Zsh, mise in `~/.local/bin/mise`, Starship, the SetupVibe blocks in `.zshenv` and `.zshrc`, Homebrew and Tailscale. Operations that need sudo run only with `--allow-elevation`. Then you install the items of the Mac catalog, with the `essencial` and `remoto` profiles, and manage outgoing SSH keys.
- **What it refuses:** any system other than macOS and versions below 12, with 11. It refuses root with 12.
- **Use instead:** `remote` to prepare a Linux server from the Mac, run on the server.
- [Guide](../editions/macos/README.md) · [Reference](../../../platforms/macos/docs/en/README.md)

### Windows

- **System:** Windows 11 client x64, build 22621 or later.
- **What it does:** installs or adopts the native kit (PowerShell, OpenSSH Client, Git, Node.js LTS, TypeScript and Tailscale) and the public Promovaweb CLIs with a Windows build. It creates Ed25519 keys and authorizes a key on a server with `ssh copy-id`. The TUI has the WSL distributions screen.
- **What it refuses:** Windows Server, 32-bit Windows, Windows on ARM and builds older than 22621, with 11. `update` and `remove` are not available yet for the Windows catalog and exit with 11, naming the provider the item came from.
- **Use instead:** `wsl` to manage distributions, `remote` inside the distribution for the Linux stack.
- [Guide](../editions/windows/README.md) · [Reference](../../../platforms/windows/docs/en/README.md)

### WSL

- **System:** the same Windows host as the `windows` edition.
- **What it does:** `init` enables WSL 2 and creates or adopts the Debian distribution. `distro` lists, installs, starts, stops, exports, imports and removes distributions, and `distro provision` installs the SetupVibe binary in Debian and runs `setupvibe remote init` for the given account.
- **What it refuses:** systems other than a Windows client x64, with 11. The Linux stack commands (`auto`, `install`, `update`, `remove`, `skill`, `shell` and `user`) exit with 2 (`USAGE`) and point to `setupvibe remote <command>` inside the distribution.
- **Use instead:** `remote`, inside the distribution, to install runtimes and tools.
- [Guide](../editions/wsl/README.md) · [Reference](../../../platforms/wsl/docs/en/README.md)

### Omarchy

- **System:** Omarchy on Arch Linux x64, recognized by `/usr/share/omarchy`.
- **What it does:** adds missing items through `omarchy pkg add` and mise in an isolated SetupVibe folder (`~/.setupvibe/omarchy/mise`), writes its own block to `~/.bashrc`, manages the Promovaweb visual pack (`pack`) and creates Debian VMs in QEMU with KVM (`qemu`), with Remote prepared inside the VM.
- **What it refuses:** Arch without the Omarchy marker and CPUs other than x64, with 11. It refuses root with 12. It does not replace the shell, the prompt, Tmux, Docker or the mise configuration that belong to Omarchy.
- **Use instead:** `remote` inside a Debian VM created with `qemu`.
- [Guide](../editions/omarchy/README.md) · [Reference](../../../omarchy/docs/en/README.md)

### Linux

- **System:** Linux with a graphical session: Ubuntu 24.04+ and Debian 12+, x64 and arm64; LMDE 6+, Linux Mint 22+, Zorin 18+, the Arch family (Arch, CachyOS, EndeavourOS, Manjaro, BigLinux, Garuda, with pacman) and the Universal Blue images (Bluefin, Aurora, Bazzite, with Homebrew), x64.
- **What it does:** `init` installs the build dependencies and mise. Then you install the full development catalog, graphical items included, with profiles such as `essencial` and `remoto`, apply the shell, manage Linux accounts, migrate a SetupVibe 1 machine and apply the security module.
- **What it refuses:** macOS and Windows, with 11, naming `macos` or `windows`; Omarchy, with 11, naming `omarchy`; WSL, with 11, naming `remote` inside the distribution; other Linux systems and versions outside the list above, with 11. It refuses root with 12.
- **Use instead:** `remote` on a headless machine with Debian or Ubuntu, `server` on an application server.
- [Guide](../editions/linux/README.md) · [Reference](../../../linux/docs/en/README.md)

### Server

- **System:** Ubuntu 24.04+ and Debian 12+, x64 and arm64.
- **What it does:** prepares an application server, with the security module (`security apply`) and Docker Swarm (`auto --manager`, `auto --join`, `swarm token`). It can start as root and continue in the working account created by `auto --user`.
- **What it refuses:** systems other than Ubuntu 24.04+ or Debian 12+, with 11. It is the only edition where every command accepts root; in the others, outside Windows, root exits with 12, except for `remote init`.
- **Use instead:** `remote` for a development machine reached over SSH.
- [Guide](../editions/server/README.md) · [Reference](../../../server/docs/en/README.md)

## Switch editions

`setupvibe edition` shows the edition saved for your account. `edition set` shows on stderr what changes before saving and refuses an edition that does not fit the system, with 11. Switching migrates nothing: installed items and system settings stay as they are.

```bash
setupvibe edition          # show the saved edition
setupvibe edition --json   # data.edition
setupvibe edition set linux
```

If you come from SetupVibe 1, the path is in the `migration.md` topic of each edition's reference.

Back to [Getting started](README.md) or to the [documentation home](../README.md).
