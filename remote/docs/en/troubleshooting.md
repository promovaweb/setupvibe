# Common problems on Remote

Each section brings the symptom, the likely cause and the command that fixes it.
`doctor` shows the same diagnosis in text and in `--json`, and the last run log
is in `~/.setupvibe/logs/`.

| Symptom | Section |
| --- | --- |
| `ROOT` when running `init` as root | [Root without a working account](#root-without-a-working-account) |
| Password or sudo refused without a terminal | [Password and sudo](#password-and-sudo) |
| The second SSH session does not get in | [SSH access](#ssh-access) |
| Tailscale pending, no QR or no network | [Tailscale](#tailscale) |
| `doctor` reports a base tool | [Incomplete Remote base](#incomplete-remote-base) |
| APT held by another run | [APT busy](#apt-busy) |
| `conflicting APT sources (Signed-By)` | [Conflicting APT sources](#conflicting-apt-sources) |
| Little disk space | [Disk](#disk) |
| Network, clock or locale out of the expected range | [Network, clock and locale](#network-clock-and-locale) |
| Tailscale pending inside the WSL or QEMU Debian | [Guest without systemd](#guest-without-systemd) |
| Invalid `settings.json` | [Invalid preferences](#invalid-preferences) |
| Part of the items failed | [Partial failure](#partial-failure) |
| The TUI does not open | [No terminal](#no-terminal) |
| Command without an edition | [Missing edition](#missing-edition) |
| Shell changes do not appear | [PATH and shell block](#path-and-shell-block) |
| Setup code or PIN refused on the service | [Service access](#service-access) |
| `refused the API token`, `is not trusted` or `cannot run pvesh as root` in `proxmox` | [Proxmox server refused](#proxmox-server-refused) |
| `snapshot feature is not available`, `The clone did not finish`, `shut it down before removing it`, `job errors`, `invalid calendar event`, `exists on more than one node`, `The restore did not finish`, `has local disks`, `has one node only`, `There is no ISO`, `does not take`, `is already in use`, `No bridge`, `The creation did not finish`, `The catalog of node ... is empty`, `The download did not finish`, `already exists on node`, `is the boot disk of`, `it does not show as an unused disk`, `container that is on`, `failed on 1 of 2 nodes`, `the image was not regenerated`, `the size of the network goes from`, `refuse a console opened with an API token`, `has no text console`, `needs an interactive terminal`, `only opens the consoles of`, `There is no address`, `you need ifupdown2`, `changed since the plan`, `Pass --allow-management`, `is not removed: node`, `address by DHCP`, `cannot be read through this connection`, `is already in`, `already has the gateway`, `inactive`, `This connection is local`, `Invalid --fingerprint`, `these machines have disks in it`, `of a storage after it is created`, `does not take the change of a password`, `does not keep the password in Proxmox`, `pvesh only takes the password as an argument`, `A new token has a secret`, `pass --allow-self`, `of this connection: it is not removed`, `comes with Proxmox`, `it is in use on`, `These may not be all`, `may become unreachable`, `pass --allow-lockout`, `changed since they were read`, `detected modified configuration`, `needs --proto`, `has no ports`, `already define in macro`, `is in use:`, `could not be read, and may use it`, `pass --force`, `a node has no policy of its own` or `this tool never runs it` in `proxmox` | [Proxmox action refused](#proxmox-action-refused) |

## Root without a working account

**Symptom.** `init` returns `ROOT` (12). **Cause.** You are root and did not
name the account that will work. **Command.** Pass `--user` with a regular
login. The account may exist or be created by the command.

```bash
{{bin}} init --user dev --ssh-key ./dev.pub --dry-run
```

## Password and sudo

**Symptom.** `init` asks for a password, or returns `SUDO_PASSWORD` (13) in a
run without a terminal. **Cause.** A new account with authenticated sudo needs a
password; `--nopasswd` only applies to a new key-only account. An existing
account keeps the policy it already had. **Command.** On a terminal, the
password is asked without echo. In automation, send one stdin line and check
sudo in a new session.

```bash
{{bin}} init --user dev --ssh-key ./dev.pub --password-stdin
{{bin}} user nopasswd dev
```

## SSH access

**Symptom.** The current session works and the second connection as the working user does not get in. **Cause.** The key was not installed, the login shell is not valid or the SSH service is not listening. `init` preserves `sshd_config` and only starts a server it installed itself. **Command.** Open the second session before closing the first, check the service and test the configuration file. On another server, use the shortcut.

```bash
{{bin}} ssh copy-id dev@203.0.113.10 --port 2222
sudo sshd -t
```

## Tailscale

**Symptom.** `doctor` shows `daemon-pending`, `login-pending` or
`approval-pending`. **Cause.** The daemon did not start, the device is not
authorized yet or the tailnet requires administrative approval. These are
different states. **Command.** Check the state, run the network check and open
the login in a session with a terminal; the QR appears only on the connected
terminal. With systemd, the superuser starts the daemon with
`sudo systemctl enable --now tailscaled`; on WSL or QEMU without systemd, start
`tailscaled` through the environment supervisor and repeat `init`.

```bash
{{bin}} tailscale status
{{bin}} tailscale netcheck
{{bin}} tailscale login
```

## Incomplete Remote base

**Symptom.** `doctor` returns `remote-base` with `fail` and lists Git, Zsh,
mise, Starship or Tailscale. **Cause.** The base was installed on another PATH
or a tool was removed after `init`; `doctor` looks on the PATH of an SSH session
without a login shell, including `~/.local/bin` and the mise shims. **Command.**
Run `init` again as root or as the user; it preserves what is already installed.

```bash
{{bin}} doctor --fix
{{bin}} init --user dev --ssh-key ./dev.pub
```

## APT busy

**Symptom.** `init` or `install` fails to obtain the APT lock. **Cause.** An
automatic update or another run is using APT. **Command.** Wait for the run to
finish and repeat. `init` already waits for the APT lock for a limited time; do
not remove the lock by force.

```bash
sudo systemctl status unattended-upgrades
{{bin}} init --user dev --ssh-key ./dev.pub
```

## Conflicting APT sources

**Symptom.** `doctor` fails with
`conflicting APT sources (Signed-By): /etc/apt/sources.list.d/setupvibe-docker.list vs /etc/apt/sources.list.d/docker.list`.
**Cause.** The same repository is active in two files with different keys: a
`setupvibe-*.list` written by an earlier version and the file you keep. APT
rejects the signature when both entries point at the same URL and the same
suite. **Command.** `doctor --fix` removes only the SetupVibe file and runs
`apt-get update`; your file stays in place. The current install reuses an active
source that already covers the URL and the suite, without writing a new copy.

```bash
{{bin}} doctor --fix --dry-run
{{bin}} doctor --fix
apt-cache policy docker-ce   # check the source that stays active
```

**Exit code.** 3 (`CONFIG`) in `doctor` while the conflict exists; 0 after the
repair, when there is no other `fail` finding.

## Disk

**Symptom.** `DISK_SPACE` (14). **Cause.** Less free space than the plan needs
for runtimes, caches and tools. **Command.** Free space, clean the old cache and
run again.

```bash
df -h "$HOME"
du -sh ~/.cache ~/.setupvibe/tmp 2>/dev/null
{{bin}} install node --cache-dir /srv/setupvibe-cache
```

## Network, clock and locale

**Symptom.** `NETWORK_OR_API` (5) or a warning that the locale is not UTF-8.
**Cause.** Proxy, CA, DNS, clock or locale out of the expected range.
**Command.** Point the proxy and the CA, check the time and generate the locale.

```bash
date -u
curl -I https://github.com
{{bin}} install git --ca-file /etc/ssl/certs/corp.pem
{{bin}} doctor --json
```

## Guest without systemd

**Symptom.** `doctor` says the client did not obtain the daemon state in the WSL
or QEMU Debian. **Cause.** The guest does not use systemd as PID 1, so the
`tailscaled` service does not start by itself. **Command.** Start the daemon
through the environment supervisor and repeat `init`; the `NeedsLogin` state
means the client already talks to the daemon. On WSL, confirm systemd inside the
distribution and the WSL version on the host.

```bash
{{bin}} tailscale status
{{bin}} init --user dev --ssh-key ./dev.pub
```

## Invalid preferences

**Symptom.** `CONFIG` (3) when reading a preference or a state file. **Cause.**
`settings.json` with an unknown key, an unreadable file or a schema version
newer than the binary. **Command.** Read the given path, check the schema and
fix it through the CLI.

```bash
{{bin}} config path
{{bin}} config schema
{{bin}} config list
```

## Partial failure

**Symptom.** `PARTIAL` (10) in `init`, `auto` or an `install`. **Cause.** One
step failed and the previous ones stayed applied. **Command.** Read the run log,
fix the cause and repeat; `init` is idempotent and skips what is already
installed.

```bash
{{bin}} doctor --json
ls -t ~/.setupvibe/logs | head
{{bin}} init --user dev --ssh-key ./dev.pub
```

## No terminal

**Symptom.** `NO_TTY` (8) when opening the TUI. **Cause.** stdin or stdout is
not a terminal, as in a pipe or a provisioning task. **Command.** Open an SSH
session with an interactive terminal for the TUI, or use the CLI with `--json`.

```bash
ssh -t dev@203.0.113.10 'setupvibe remote tui'
{{bin}} doctor --json
```

## Missing edition

**Symptom.** `EDITION_REQUIRED` (15). **Cause.** The command did not carry the
edition prefix and the user has no saved edition. **Command.** Pass `remote` in
the command or save the choice.

```bash
setupvibe edition set remote
{{bin}} system
```

## PATH and shell block

**Symptom.** A newly installed tool does not appear in an SSH session without a
login shell; inside the systemd unit, the message is
`! ~/.local/bin is not in the service unit's PATH`. **Cause.** The shell block
was not applied, or the PATH was written to a file the session does not read.
Inside the service, the PATH comes from the unit's `Environment=PATH=`, and a
unit written by an earlier version has neither `~/.local/bin` nor the mise
shims. **Command.** Reapply the block and open a new session; inside the
service, rewrite the unit so the new PATH applies.

```bash
{{bin}} shell apply
exec $SHELL -l
{{bin}} check
{{bin}} service install --yes
{{bin}} service status
```

## Service access

**Symptom.** The service asks for a setup code (API: 409 `setup_required`), or
the sign-in fails and reaches HTTP 429 (5 failures in 15 min) and HTTP 423
`login_locked` (20 wrong PINs in one hour). **Cause.** The service starts
without an account, and the entry locks after repeated attempts. **Command.**
Without an account, the code is on the terminal; with one, reset the PIN as the
service user (sessions end, the entry unlocks, the rest stays):

```bash
{{bin}} service status --json | jq -r .data.setupCode
{{bin}} service reset-pin
```

## npm package blocked by mise (aube)

**Symptom.** `refusing to add ...`, `trust downgrade for ...`, `aube install failed: ...` or `missing` in `mise ls`. **Cause.** `aube` requires `allow_low_downloads=true` and `trust_policy_excludes=<package>@<version>`; `@promovaweb/*` items pass these options across `install`, `update`, `check` and `remove`, and the log, TUI and web panel show the cause and guidance. **Command.** Reinstall through SetupVibe:

```bash
{{bin}} install specsfy --force && {{bin}} check specsfy
```

## Proxmox server refused

**Symptom.** `refused the API token`, `lacks permission`, `is not trusted` or `This user cannot run pvesh as root`; exits with 5, 7 or 4. **Cause.** A deleted or changed token, a missing privilege, the certificate Proxmox creates by itself, or local mode without root and without a sudo rule. **Command.** See the cause with `{{bin}} proxmox connection test casa` and check in Proxmox that the token has `VM.Audit`, `VM.PowerMgmt`, `Datastore.Audit` and `Sys.Audit`. Snapshots, clone, removal, backups and migration also need `VM.Snapshot`, `VM.Clone`, `VM.Allocate`, `VM.Backup`, `VM.Migrate`, `Datastore.AllocateSpace` and, for the clone and the restore from Proxmox VE 8 on, `SDN.Use`. Creating machines, changing the configuration and adding, growing or removing disks also need `VM.Config.Disk`, `VM.Config.CPU`, `VM.Config.Memory`, `VM.Config.Network`, `VM.Config.HWType` and `VM.Config.Options`. Network cards need `VM.Config.Network` and, from Proxmox VE 8 on, `SDN.Use`. Opening the console of a machine needs `VM.Console` on it, and opening the shell of a node, `Sys.Console` on the node. Changing, applying or discarding the network of a node needs `Sys.Modify` on `/nodes/<node>`. Creating, changing and removing storages need `Datastore.Allocate` on `/storage`, and `VM.Audit` shows the machines that use them. Changing users and tokens needs `User.Modify` on `/access/groups`, creating or removing a user also needs `Realm.AllocateUser` on `/access/realm/<realm>`, changing groups, `Group.Allocate` on `/access/groups`, changing roles, `Sys.Modify` on `/access`, and giving or taking a permission, `Permissions.Modify` on the path. Reading the firewall of the datacenter needs `Sys.Audit` on `/`, and changing it, `Sys.Modify` on `/`; on a node, the same ones on `/nodes/<node>`, with `Sys.Syslog` for the log; on a machine, `VM.Audit` to read, `VM.Config.Network` to change and `VM.Console` for the log. Changing the CD media needs `VM.Config.CDROM`. Changing the cloud-init and making its image again need `VM.Config.Cloudinit`, and adding or removing the drive also needs `VM.Config.CDROM`. Changing the boot order and moving disks need `VM.Config.Disk`, and moving also needs `Datastore.AllocateSpace` on the target. Downloading images needs `Datastore.AllocateTemplate` and, by address, also `Sys.AccessNetwork` on the node; deleting images needs `Datastore.Allocate`. Creating, changing and deleting backup jobs need `Sys.Modify` on `/`; creating and changing also need `Datastore.Allocate` on the storage. Running a job needs `VM.Backup` and `Datastore.AllocateSpace` and, when it has its own retention, also `Datastore.Allocate`. Without `VM.Backup` and `Datastore.AllocateSpace`, the list of backups comes empty, with no error. If the secret changed, or to accept the certificate on a trusted network with `--insecure`, run `{{bin}} proxmox connection remove casa --confirm casa` and add the server again. In local mode, allow `pvesh` in sudoers with `<user> ALL=(root) NOPASSWD: /usr/bin/pvesh`.

## Proxmox action refused

**Snapshot refused.** `snapshot feature is not available`, with exit code 5: a disk is on storage that does not support snapshots. See which one with `{{bin}} proxmox guest show 100` and take the disk to LVM-thin, ZFS or `qcow2` with `{{bin}} proxmox guest disk move 100 --disk scsi0 --storage ssd`. **Clone that exceeds the time.** `The clone did not finish in 600 s`, with exit code 5: the task goes on in Proxmox. Do not repeat the clone; follow the task by its UPID, check with `{{bin}} proxmox guests` and use `--timeout 3600` for the next large disk. **Removal refused.** `shut it down before removing it`, with exit code 2: only a stopped machine can be removed. Run `{{bin}} proxmox guest shutdown 100 --yes`, see the plan with `{{bin}} proxmox guest remove 100 --dry-run` and remove it with `--confirm 100`. **Backup refused.** `The Proxmox task failed: job errors`, with exit code 5: the reason is in the log of the task in Proxmox, most often lack of space or the backup limit of the storage. See the space with `{{bin}} proxmox storage`, choose an old backup with `{{bin}} proxmox backup list --vmid 100` and delete it with `proxmox backup remove`. **Same volume on two nodes.** `exists on more than one node`, with exit code 2: two local storages have a backup with the same name; restore or delete it in Proxmox, on the right node. **Backup or restore that exceeds the time.** `The restore did not finish in 1800 s`, with exit code 5: the task goes on in Proxmox. Do not repeat the request, so you do not create another machine, and use `--timeout 7200` for the next large disk. **Job schedule refused.** `invalid calendar event`, with exit code 5: use the format of Proxmox, with the days in English, as in `{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --schedule 'mon..fri 02:00' --dry-run`. **Job that does not run.** It is off, it is tied to a node that does not have the machines, or the task failed. See it with `{{bin}} proxmox backup job show backup-1a2b3c4d-5e6f`, turn it on with `--enable` or take the node out with `--clear node` in `proxmox backup job update`; if all of that is right, read the log of the task in Proxmox. **Backup deleted or kept by the retention.** At each run, Proxmox deletes the backups beyond the retention, except the protected ones. Raise the quantity with `{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --keep-daily 14 --dry-run` and protect what has to stay with `--protected true` in `proxmox backup update`; `--protected false`, with the volume in `--confirm`, releases a protected one. **Machine without backup outside the list.** Proxmox also counts the jobs that are off, so a machine that is only in one of them does not show in `{{bin}} proxmox backup uncovered`. Check the state with `{{bin}} proxmox backup job list`. **Migration refused.** It exits with code 2. With `has local disks`, see the plan with `{{bin}} proxmox guest migrate 100 --target pve2 --dry-run` and accept the copy with `--with-local-disks`. With `has the local CD`, take the image out with `{{bin}} proxmox guest media 100 --eject`. With `has one node only`, the server has no other node to receive the machine. **ISO or template that does not show.** `There is no ISO` or `There is no template`, with exit code 6: see what the node reaches with `{{bin}} proxmox image list --node pve1` and download the missing one with `proxmox image download`. **Storage that does not take the disk.** `does not take`, with exit code 2: a VM needs `images` in the content and a container, `rootdir`; see the `CONTENT` column in `{{bin}} proxmox storage`. **ID in use.** `is already in use`, with exit code 2: choose another number or leave `--vmid` out. **Unknown bridge.** `No bridge`, with exit code 6: use one of those in `{{bin}} proxmox bridges --node pve1`. If the list comes empty from Proxmox VE 8 on, check the `SDN.Use` privilege. **Creation that fails or exceeds the time.** `The Proxmox task failed` or `The creation did not finish in 600 s`, with exit code 5: read the task in Proxmox by its UPID and check with `{{bin}} proxmox guests` before repeating, so you do not create two machines. **Container without a public key.** There is no password: on the node, enter with `pct enter 200` and write your public key, or pass `--ssh-public-key` next time. **Cores or memory that do not change.** On a running machine, they may only take effect after `{{bin}} proxmox guest reboot 100 --yes`. **Grown disk without new space.** In a VM, also grow the partition and the file system, inside it. **Empty template catalog.** `The catalog of node pve1 is empty`, with exit code 0, or `is not in the catalog`, with exit code 6: run `pveam update` on the node, as root, and check with `{{bin}} proxmox image catalog --node pve1`. **Download that fails or exceeds the time.** `The Proxmox task failed` or `The download did not finish in 1800 s`, with exit code 5: the node is the one that downloads, and it may have no internet, an address that no longer exists or a different checksum. Read the task in Proxmox by its UPID, see whether the image already arrived and use `--timeout 7200` for a large file. **Image that already exists.** `already exists on node`, with exit code 2: use the one that is there, or delete it with `proxmox image remove` and download it again. **Storage that does not take the image.** `does not take` in `proxmox image download`, with exit code 2: the content needs `iso` or `vztmpl`. **Image in use.** The plan of `{{bin}} proxmox image remove local:iso/debian-13.iso --dry-run` names the VMs that have the ISO in the CD drive. Take the ISO out of them with `{{bin}} proxmox guest media 100 --eject` before deleting, or they may not start. **Disk that cannot be removed.** `is the boot disk of`, `is a CD drive` or `is the main disk`, with exit code 2: first change the order with `{{bin}} proxmox guest boot 100 --order scsi1`; the `rootfs` only leaves with the container. `protection mode enabled`, with exit code 5, asks you to turn off the protection of the machine in Proxmox. **Volume kept as an unused disk.** Without `--destroy`, the volume still takes up space. See it with `{{bin}} proxmox guest show 100 --json | jq '.data.guest.unusedDisks'` and delete it with `{{bin}} proxmox guest disk remove 100 --disk unused0 --confirm 100`. **Disk or card that only applies after a restart.** On a running machine, the change may stay pending until `proxmox guest reboot`. `it does not show as an unused disk`, with exit code 5, means that the volume was not deleted: restart and remove the unused disk. **Machine without network after changing the card.** Go back to the old values with `{{bin}} proxmox guest nic set 100 --nic net0 --bridge vmbr0 --vlan none --yes` or go in through the Proxmox console. **ISO that is on another node.** `There is no ISO` in `proxmox guest media`, with exit code 6: the VM uses only the ISOs of its own node. See which ones with `{{bin}} proxmox image list --kind iso --node pve1` and download the missing one there. **VM that goes back to the installer.** The ISO is still in the drive, and the CD comes before the disk. Take it out with `{{bin}} proxmox guest media 100 --eject --yes` or put the disk first with `{{bin}} proxmox guest boot 100 --order scsi0,ide2 --yes`. **Boot order that does not apply yet.** On a running VM, it applies at the next start: shut it down with `proxmox guest shutdown` and start it again. **Disk that does not change storage.** With exit code 2, the container is running, or the target is the present one or does not take that disk; see the `CONTENT` column in `{{bin}} proxmox storage`. With exit code 5, Proxmox refused it: a disk with snapshots does not take `--delete-source`, and a protected container has to leave the protection, in Proxmox. **Old volume of a moved disk.** Without `--delete-source`, it is kept as an unused disk on the source: delete it with `{{bin}} proxmox guest disk remove 100 --disk unused0 --confirm 100`. **Job that failed on one node.** `failed on 1 of 2 nodes`, with the code of the first failure: the other nodes finished. Fix the cause and run only on the one that failed, with `{{bin}} proxmox backup job run backup-1a2b3c4d-5e6f --node pve2 --yes`. **Job that exceeds the time.** `The backup did not finish in 14400 s`, with exit code 5: the task goes on in Proxmox. Follow it by its UPID, without repeating, and use `--timeout 28800` next time. **VM that does not take the public key.** See `Drive`, `User` and `Pending` in `{{bin}} proxmox guest cloudinit 100`: without a drive, make one with `{{bin}} proxmox guest cloudinit drive 100 --storage local-lvm --yes`; with something pending, run `{{bin}} proxmox guest cloudinit regenerate 100 --yes`. Restart the VM, which needs cloud-init installed. **Cloud-init change that did not arrive.** The VM only reads the image when it starts: make it again with `{{bin}} proxmox guest cloudinit regenerate 100 --yes` and use `{{bin}} proxmox guest reboot 100 --yes`. **Cloud-init image that was not made again.** `The configuration was saved, but the image was not regenerated`: the fields are saved. Fix the cause and run `{{bin}} proxmox guest cloudinit regenerate 100 --yes`. **VM without a network address.** The card has no configuration: use `{{bin}} proxmox guest cloudinit set 100 --ip net0=dhcp --yes`, check with `{{bin}} proxmox guest cloudinit dump 100 --type network` and restart. **Cloud-init address refused.** `the size of the network goes from 8 to 32`, with exit code 2: write the size of the network, `/8` or higher, as in `{{bin}} proxmox guest cloudinit set 100 --ip net0=192.168.1.20/24,gw=192.168.1.1 --dry-run`, without a gateway together with `dhcp` or `auto`. **Cloud-init drive that does not show or does not leave.** On a running VM, a drive in `ide` or `sata` only enters or leaves when it stops: use `proxmox guest shutdown` and start it again. **Generated configuration different from the VM.** If `Custom` is filled in, the VM uses its own `cicustom` files, which are not in the `dump` and are changed in Proxmox. **Console session refused.** `Older versions of Proxmox VE refuse a console opened with an API token`, with exit code 5: the session by token needs `pve-manager` 9.0.13 and `libpve-access-control` 9.0.4 or newer. Update the node, use `{{bin}} proxmox guest console 200 --link` or run SetupVibe on the node itself, with a local connection. **VM without a text console.** `has no text console`, with exit code 2: run `qm set 100 --serial0 socket` on the node, put `console=ttyS0` in the kernel parameters of the VM, stop it and start it. **Black console or no prompt.** Press `Enter`. If nothing shows, the system does not write to the serial port: use `{{bin}} proxmox guest console 100 --link`. **Console that does not accept the login.** The container has no password: open `{{bin}} proxmox node console pve1` and run `pct enter 200` and `passwd` there. In the shell of the node, with a token, enter with a user and password of the node. **Console without a terminal.** `The console needs an interactive terminal`, with exit code 2: run it in a terminal, without a pipe, or use `--link`; over SSH, use `ssh -t`. **Machine on another node.** `only opens the consoles of`, with exit code 2: a local connection only reaches its own node. Run it on the node of the machine or add a connection by token. **Console without an address.** `There is no address`: the local connection did not learn the IP of the node. Open the Proxmox interface at the address you already use. **Network change that did not take effect.** `proxmox network create`, `set` or `remove` ends with `✓`, but the network of the node stays as before. The change was only saved. It stays pending until it is applied or until the node restarts. Read the difference and apply it, or discard everything with `revert`: `{{bin}} proxmox network apply --node pve1 --dry-run` and `{{bin}} proxmox network apply --node pve1`. Exit code: none; saving exits with `0`. **Node without ifupdown2.** `proxmox network apply` ends with `you need ifupdown2 to reload network configuration`. The node does not have the package that reloads the network without a restart. The changes stay saved. On the node, as root, install the package and apply again: `apt install ifupdown2` and `{{bin}} proxmox network apply --node pve1`. Without the package, the changes take effect when the node restarts. Check the difference before you restart it. Exit code: `5`. **Pending changes that differ from the plan.** `apply` or `revert` ends with `changed since the plan, so nothing was sent` or `are no longer the ones shown`. Someone saved or discarded a network change on the node after the plan, through SetupVibe or Proxmox. Read the plan again and use the new `pendingDigest` in `--expect`: `{{bin}} proxmox network apply --node pve1 --dry-run --json`. On the web, use **Read again**. Exit code: `2`. **Change that touches the management.** The change ends with `Pass --allow-management to go on`, or the removal with `is not removed: node pve1 is reached through it`. The change touches the interface the node is reached through, or that interface was not identified. A mistake there may take the node off the network. Read the plan and keep the console of the node itself at hand. Then accept the change: `{{bin}} proxmox network apply --node pve1 --dry-run` and `{{bin}} proxmox network apply --node pve1 --allow-management`. SetupVibe never removes the management, not even with this option. Exit code: `2`. **Interface on DHCP.** `proxmox network set` ends with `gets its IPv4 address by DHCP, and any change through the API of Proxmox turns that off`. The API of Proxmox does not save DHCP or an automatic address: any change turns them off. Give a fixed address in the same change, or change `/etc/network/interfaces` on the node: `{{bin}} proxmox network set vmbr1 --node pve1 --address 10.0.1.1/24 --dry-run`. A physical card on DHCP is only changed in the file of the node. Exit code: `2`. **Unknown pending changes on a local connection.** The list warns `what is pending cannot be read through this connection`, and `apply` and `revert` refuse. The connection is local, and the node is another one of the cluster. `pvesh` does not give the difference, and SetupVibe only reads the files of the node it runs on. Run SetupVibe on that node or use a connection through the API: `{{bin}} proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN` and `{{bin}} proxmox network list --connection casa --node pve2`. Exit code: `2` in `apply` and `revert`; the reading exits with `0`. **Bridge that does not show in the network.** `proxmox network list` shows the cards, but not the bridges, and gives no error. From Proxmox VE 8 on, a bridge only shows to those with `SDN.Use` or `SDN.Audit` on it. In Proxmox, give the token the `PVEAuditor` role on `/sdn/zones/localnetwork` and read again: `pveum acl modify /sdn/zones/localnetwork --tokens 'root@pam!setupvibe' --roles PVEAuditor` and `{{bin}} proxmox network list --node pve1 --type bridge`. A role given on this path replaces, on it, the one that comes from `/`. If the token also creates machines, use `PVESDNUser`, which has `SDN.Use` and `SDN.Audit`. Exit code: none; the reading exits with `0`. **Port or gateway already in use.** The change ends with `eno2 is already in vmbr1` or `vmbr0 already has the gateway`. An interface is in one bridge or bond only, and the node has one IPv4 gateway and one IPv6. See what uses the port and choose another, or take out what is in use first. On an internal network, leave the gateway out: `{{bin}} proxmox network show eno2 --node pve1` and `{{bin}} proxmox network create --node pve1 --type bridge --name vmbr2 --address 10.0.2.1/24 --dry-run`. Exit code: `2`. **Token that cannot change the network.** The list shows, but the change ends with a missing permission. `create`, `set`, `remove`, `apply` and `revert` need `Sys.Modify` on the node. The `PVEAuditor` role only reads. In Proxmox, create a role just for this and give it to the token on the node. Repeat `Sys.Audit`, because the role given on the path replaces the one of `/`: `pveum role add SetupVibeRede --privs "Sys.Audit Sys.Modify"` and `pveum acl modify /nodes/pve1 --tokens 'root@pam!setupvibe' --roles SetupVibeRede`. If the token already has another role on the node, add `Sys.Modify` to it. Exit code: `7`. **Inactive storage.** `proxmox storage show` carries `inactive` on one or more nodes. The node does not reach the server, or the volume group, the thin pool or the pool does not exist on it. A storage created for every node is inactive on the ones without the disk. See on which nodes it fails. If only some have the disk, limit the storage to them: `{{bin}} proxmox storage show thin1` and `{{bin}} proxmox storage set thin1 --nodes pve1 --dry-run`. For an NFS, a CIFS or a Proxmox Backup Server, check on the node that the server answers and that it allows the address of the node. On the node, `pvesm status` shows the error. Exit code: none; the reading exits with `0`. **Storage password out of place.** The change ends with `needs the password of its user`, `--mount-options does not take a password` or `Too many arguments`. No option takes the password as its value, because it would stay in the shell history. `--password-stdin` takes no text after it, and `--password-env` takes the name of the variable. Read the password into a variable and send it through standard input: `read -rs PBS_PASSWORD` and `printf '%s' "$PBS_PASSWORD" | {{bin}} proxmox storage set pbs --password-stdin --yes`. If the password was typed in the command, change it on the server and delete the line from the history. Exit code: `2`. **Password refused on a local connection.** Creating a `pbs`, a `cifs` with a user or replacing the password ends with `This connection is local, and pvesh only takes the password as an argument`. `pvesh` takes the password as an argument, and other users of the node can read the arguments of a process. Add a connection through the API and repeat over it: `{{bin}} proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN` and `printf '%s' "$PBS_PASSWORD" | {{bin}} proxmox storage set pbs --connection casa --password-stdin --yes`. A `cifs` without a user has no password and works on the local connection. Exit code: `2`. **Proxmox Backup Server refused by MCP.** The `proxmox_storage_action` tool refuses a `pbs`, or a `cifs` with `username`, with `The password of a storage never goes through this tool`. The agent would see the password. So no tool takes it. Create the storage yourself, in the CLI, the TUI or the web. After that, the agent can read it and change the other fields: `printf '%s' "$PBS_PASSWORD" | {{bin}} proxmox storage create pbs --type pbs --server 10.0.0.9 --datastore main --username backup@pbs --fingerprint "$PBS_FINGERPRINT" --password-stdin --yes`. Do not write the password in the conversation with the agent. Exit code: `2`. **Invalid fingerprint.** Creating or changing a `pbs` ends with `Invalid --fingerprint`. The fingerprint is the SHA-256 of the certificate, with 32 hexadecimal pairs separated by colons. A SHA-1 or a cut text does not work. Run `proxmox-backup-manager cert info` on the Proxmox Backup Server, copy the value of `Fingerprint (sha256)` and save it: `read -r PBS_FINGERPRINT` and `{{bin}} proxmox storage set pbs --fingerprint "$PBS_FINGERPRINT" --dry-run`. If the certificate changed, the old fingerprint leaves the storage inactive. Save the new one in the same way. Exit code: `2`. **Storage field that does not change.** `proxmox storage set` ends with `Proxmox does not change --server of a storage after it is created`, or with another option in its place. The type, folder, server, export, share, datastore, volume group, thin pool and pool are fixed. Remove the definition, which leaves the data where it is, and create another with the new value: `{{bin}} proxmox storage remove nas --dry-run`, `{{bin}} proxmox storage remove nas --yes` and `{{bin}} proxmox storage create nas --type nfs --server 10.0.0.6 --export /volume1/pve --content backup --yes`. If there are disks of machines in it, the removal is refused. Create the new one under another name and move the disks first. Exit code: `2`. **Storage with disks of machines.** `proxmox storage remove` ends with `is not removed: these machines have disks in it`, or `set` asks for `--force`. Without the storage, these machines do not start. Detached disks count too. See what uses it, move each disk and remove the definition: `{{bin}} proxmox storage show nas`, `{{bin}} proxmox guest disk move 100 --disk scsi0 --storage local-lvm --yes` and `{{bin}} proxmox storage remove nas --dry-run`. If the message says that a configuration could not be read, wait for its node to come back. To only turn the storage off, use `--force` after reading the warning. Exit code: `2`. **Content the storage does not take.** The change ends with a message such as `A storage of the type lvmthin does not take backup`. `lvm`, `lvmthin` and `zfspool` only keep disks (`images` and `rootdir`), and `pbs`, only backups. For backups, ISOs and templates, use a type of files, such as `dir` or `nfs`: `{{bin}} proxmox storage list --content backup` and `{{bin}} proxmox storage create dados --type dir --path /mnt/dados --content backup,iso,vztmpl --dry-run`. Exit code: `2`. **Token that cannot change the storages.** The list shows, but the change ends with a missing permission. Or storages are missing from the list. Reading needs `Datastore.Audit`. Creating, changing and removing need `Datastore.Allocate` on `/storage`: a role given only on `/storage/<name>` is not enough. The backup jobs need `Sys.Audit`, and the machines, `VM.Audit`. In Proxmox, give the token the `PVEDatastoreAdmin` role on `/storage` and read again: `pveum acl modify /storage --tokens 'root@pam!setupvibe' --roles PVEDatastoreAdmin` and `{{bin}} proxmox storage list`. Proxmox hides with no error what the token may not see. Without `VM.Audit`, SetupVibe does not know which machines have a disk in the storage. Exit code: `7`; the incomplete list exits with `0`. **Proxmox user password that does not change.** `proxmox access user set` with `--password-stdin` ends with `Proxmox does not take the change of a password from an API token`. Proxmox only takes the change of a password from someone who signed in with user and password. SetupVibe refuses before sending. Change it in the Proxmox interface or, on the node, as root: `pveum passwd ana@pve`. Exit code: `2`. **Proxmox user that is not created with a password.** `proxmox access user create` refuses the password, or says that `--password-stdin` takes no value. The password is not the value of any option and has 8 to 64 characters. Only the realm `pve` keeps a password in Proxmox. On a local connection, `pvesh` would take it as an argument, which other users of the node can read. Send the password through standard input, from a variable. On a local connection, create the user without a password and set it on the node: `printf '%s' "$ANA_PASSWORD" | {{bin}} proxmox access user create ana@pve --password-stdin --yes`, then `{{bin}} proxmox access user create ana@pve --yes`, then `pveum passwd ana@pve`. In the realm `pam`, the password is the one of the user of the system, which must exist on each node. Exit code: `2`. **Token the agent does not create.** `proxmox_access_action` or `POST /api/v1/operations` refuses to create a token. The answer has the secret. The agent would read it, and operations are stored. Create the token yourself, in the CLI, the TUI or the web. In the API, use the route `POST /api/v1/proxmox/:connection/access/tokens`, with the web session: `{{bin}} proxmox access token create ana@pve painel --yes`. Exit code: `2` in the tool; `400 invalid_argument` in the API. **Lost token secret.** The token exists, but nobody kept the secret, or the creation timed out. Proxmox shows the secret only once, and SetupVibe only saves it with `--save-connection`. Remove the token and create another. Its permissions go with it, so write them down first and give them again: `{{bin}} proxmox access acl list --subject 'ana@pve!painel'`, then `{{bin}} proxmox access token remove ana@pve painel --yes`, then `{{bin}} proxmox access token create ana@pve painel --yes`. Exit code: none; the timeout exits with `5`. **New token that can do nothing.** The token gets in, but the lists are empty or everything ends with a missing permission. With separate privileges, the token can only do what was given to it and what its user can do too. Give the role to the user and to the token, on the same path, and check what is in effect: `{{bin}} proxmox access acl grant --path /vms --role Operador --user ana@pve --yes`, then `{{bin}} proxmox access acl grant --path /vms --role Operador --token 'ana@pve!painel' --yes`, then `{{bin}} proxmox access permissions --subject 'ana@pve!painel' --path /vms`. Exit code: `7` where a permission is missing; the empty lists exit with `0`. **Change to the access of the connection itself.** The change ends with `SetupVibe may lose its access to this server. To go on, pass --allow-self`, or says that the user or the token is the one of the connection. SetupVibe gets into the server with this user, token, group or role, or cannot see whether it does. Read the plan. If another connection with administrator access works, go on with `--allow-self`: `{{bin}} proxmox access permissions`, then `{{bin}} proxmox access group remove ops --dry-run`, then `{{bin}} proxmox access group remove ops --allow-self`. Removing or turning off the user or the token of the connection is refused even with `--allow-self`. Use another connection. If the access is lost, give the permission again in the Proxmox interface. Exit code: `2`. **Proxmox role that does not change.** `proxmox access role set` or `remove` ends with `comes with Proxmox: it is neither changed nor removed`. `Administrator`, `NoAccess` and the roles that start with `PVE` belong to Proxmox itself. See its privileges and create a role of your own, with another name: `{{bin}} proxmox access role show PVEVMUser`, then `{{bin}} proxmox access role create Operador --privs VM.Audit,VM.PowerMgmt --dry-run`. Exit code: `2`. **Role in use.** `proxmox access role remove` ends with `is not removed: it is in use on`, or says that the token does not see every permission. Someone has the role on a path. Proxmox would drop that permission without a word. See where it is used, take each permission and remove it: `{{bin}} proxmox access role show Operador`, then `{{bin}} proxmox access acl revoke --path /vms/100 --role Operador --user ana@pve --yes`, then `{{bin}} proxmox access role remove Operador --yes`. If the token does not see everything, give it `Sys.Audit` on `/access`, as the role `PVEAuditor` does. Exit code: `2`. **Access list that is not complete.** The list warns `These may not be all: Proxmox only lists what this token can see`. Proxmox hides with no error what the token may not see. Give the token `Sys.Audit` on `/access`, in the Proxmox interface or on the node, and read again: `pveum acl modify /access --tokens 'root@pam!setupvibe' --roles PVEAuditor`, then `{{bin}} proxmox access user list`. A role given on `/access` applies there in the place of what comes from `/`. If the token also changes the access, give it on `/access` a role with every privilege it needs. Exit code: `0`. **root@pam that a token does not change.** Changing `root@pam`, or creating, changing or removing one of its tokens, ends with a missing permission, even with a token of `root@pam` itself. Proxmox keeps these changes for someone signed in as `root@pam`. A token does not count as its user. Do it on the node, as root, or use tokens of another user for the other tools: `pveum user token list root@pam`, then `{{bin}} proxmox access token create ana@pve painel --dry-run`. Exit code: `7`. **Token that cannot change the access.** The list shows, but creating, changing or removing ends with a missing permission, with the name of the privilege. Users and tokens need `User.Modify` on `/access/groups`, and creating or removing a user also needs `Realm.AllocateUser` on `/access/realm/<realm>`. Groups need `Group.Allocate` on `/access/groups`; roles, `Sys.Modify` on `/access`; permissions, `Permissions.Modify` on the path. A token with every privilege of its user also needs `Realm.AllocateUser` on the realm and `Permissions.Modify` on `/`. See what the connection can do and add what is missing, in the Proxmox interface or on the node: `{{bin}} proxmox access permissions --path /access/groups`, then `pveum role add SetupVibeAcesso --privs "Sys.Audit Sys.Modify User.Modify Group.Allocate Realm.AllocateUser"`, then `pveum acl modify /access --tokens 'root@pam!setupvibe' --roles SetupVibeAcesso`. Whoever has `Permissions.Modify` on `/` can give any permission, also to itself. Prefer to give it only on the paths you will open. Exit code: `7`. **Firewall that does not turn on without a management rule.** Turning the firewall on, or changing a rule, an alias or an IP set, ends with `SetupVibe and the web interface of Proxmox may become unreachable`. No rule surely accepts port 8006 from SetupVibe. Proxmox accepts it by itself from the IP set `management` and from the local network of the node, but who comes from another network, such as Tailscale, needs a rule. Create the rule, check the line `Port 8006` and only then turn it on: `{{bin}} proxmox firewall rule add --direction in --action ACCEPT --proto tcp --dport 8006 --source 10.0.0.0/24 --yes`, then `{{bin}} proxmox firewall show`, then `{{bin}} proxmox firewall options set --enable --yes`. When the message says that the address SetupVibe connects from is not known, check yourself that the source of the rule has that address and go on with `--allow-lockout`. Keep the console of the node at hand. Exit code: `2`. **Firewall rule that is not in effect.** The rule is in the list, but the port stays open or closed. The firewall of the datacenter, of the node or of the machine is off; the card of the machine does not have the option `firewall`; the rule is `off`; or another rule, further up, matches first. Read the warnings with `!`, check the order and the state of the rules and turn on what is missing: `{{bin}} proxmox firewall show --guest 100`, then `{{bin}} proxmox firewall rule list --guest 100`, then `{{bin}} proxmox guest nic set 100 --nic net0 --firewall true --yes`, then `{{bin}} proxmox firewall options set --guest 100 --enable --yes`. The firewall of the datacenter turns every level on. Before turning it on, cover the management. Exit code: none: `show` exits with `0`. **List of rules that changed.** `rule set`, `move` or `remove` ends with `changed since they were read, so nothing was sent`. The position is what identifies a rule. Somebody changed the list after you read it, and the number may be of another rule. The `digest` identifies the list, and `--expect` says which one you read. Read again, find the present position and repeat with the new `digest`: `{{bin}} proxmox firewall rule list --json`, then `{{bin}} proxmox firewall rule remove 3 --expect <digest> --yes`. Exit code: `2`. **Port or macro the rule does not take.** The rule ends with `--dport needs --proto`, `which has no ports` or `already define in macro`. A port only exists in a protocol such as `tcp` or `udp`. A macro already has its protocol and ports, and Proxmox refuses another value for them. Use the protocol with the port, or only the macro. To replace the macro of a rule, take it out in the same command: `{{bin}} proxmox firewall rule add --direction in --action ACCEPT --proto tcp --dport 443 --dry-run`, then `{{bin}} proxmox firewall rule add --direction in --action ACCEPT --macro HTTPS --dry-run`, then `{{bin}} proxmox firewall rule set 2 --macro= --proto tcp --dport 8443 --dry-run`. A range takes a colon, `8000:8100`, and a rule takes up to 15 ports. Exit code: `2`, when SetupVibe refuses; `5`, when Proxmox does. **Group, alias or IP set in use.** `group remove`, `alias remove` or `ipset remove` ends with `is in use`, or says that a place could not be read. A rule or an IP set still names it, or a node that is down may name it. See the places, change or remove each rule and try again: `{{bin}} proxmox firewall group list`, then `{{bin}} proxmox firewall rule list --guest 100`, then `{{bin}} proxmox firewall rule remove 0 --guest 100 --yes`, then `{{bin}} proxmox firewall group remove web --yes`. If a node was not read, wait for it to come back. No option forces this removal. Exit code: `2`. **IP set with entries.** `ipset remove` ends with `has 2 entries. To remove it with them, pass --force`. The IP set still has addresses, and Proxmox only removes an empty one without a confirmation. Check the addresses and remove it with `--force`: `{{bin}} proxmox firewall ipset show gerencia`, then `{{bin}} proxmox firewall ipset remove gerencia --force --yes`. Exit code: `2`. **Node without policies of its own.** `options set` with `--node` and `--policy-in` or `--policy-out` ends with `a node has no policy of its own`. Proxmox uses the policies of the datacenter on a node. Change the policy in the datacenter, or create a rule on the node: `{{bin}} proxmox firewall options set --policy-in DROP --dry-run`, then `{{bin}} proxmox firewall rule add --node pve1 --direction in --action DROP --source 203.0.113.0/24 --dry-run`. Exit code: `2`. **Firewall change refused by the MCP.** The agent shows the plan, but the tool does not run the change. The change may close port 8006. An agent that loses the access cannot open it again, so the tool does not have the field that allows it. Ask the agent for the management rule first, or make the change yourself: `{{bin}} proxmox firewall show`, then `{{bin}} proxmox firewall options set --enable --dry-run`. Exit code: `2`. **I lost the access after changing the firewall.** SetupVibe and the web interface of Proxmox stopped answering right after the change. The firewall is on and no rule accepts your address on port 8006. Get into the console of the node, with its own keyboard and screen or through the remote access of the provider, and stop the firewall as root: `pve-firewall stop`. This takes the rules out of the node until the service starts again. Before that, open `/etc/pve/firewall/cluster.fw` and put `enable: 0` in the section `[OPTIONS]`, which turns the firewall off in the whole cluster. Run `pve-firewall start`, create the management rule and turn it on again with `proxmox firewall options set --enable`. Exit code: `5` in the commands that cannot reach the server. **Token that does not reach the firewall.** Reading or changing the firewall ends with a missing permission, with the name of the privilege. The datacenter, the groups, the aliases and the IP sets need `Sys.Audit` on `/` to read and `Sys.Modify` on `/` to change. A node needs the same ones on `/nodes/<node>`, and its log, `Sys.Syslog`. A machine needs `VM.Audit` to read, `VM.Config.Network` to change and `VM.Console` for the log, on `/vms/<vmid>`. See what the connection can do and add what is missing to the role of the token, on the node: `{{bin}} proxmox access permissions --path /`, then `pveum role modify SetupVibe --append 1 --privs "Sys.Modify Sys.Syslog VM.Console"`. This example uses the role `SetupVibe` of the concept page. `Sys.Modify` on `/` also allows changing the network of the nodes and the backup jobs. Exit code: `7`.
