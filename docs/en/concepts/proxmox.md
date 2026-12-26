# Proxmox

The Proxmox module connects SetupVibe to one or more Proxmox VE servers. It shows the nodes, VMs, LXC containers and storage, controls the power of each machine, takes snapshots, makes, schedules and restores backups, clones, migrates and removes, from the CLI, the TUI, the web interface, the API and MCP.

The module exists in the `remote`, `omarchy`, `linux` and `server` editions. The `macos`, `windows` and `wsl` editions do not register the `proxmox` group.

## What the module does

| Subject | What you see or do | Command |
| --- | --- | --- |
| Connections | add, list, test and remove servers | `proxmox connection` |
| Nodes | state, CPU, memory, disk and uptime | `proxmox nodes` |
| VMs and containers | list with filters and the full data of one machine | `proxmox guests` and `proxmox guest show` |
| Storage | use and state on each node | `proxmox storage` |
| Power | start, shut down, reboot, suspend, resume and force stop | `proxmox guest start`, `shutdown`, `reboot`, `suspend`, `resume` and `stop` |
| Snapshots | list, create, go back to a snapshot and delete | `proxmox snapshot list`, `create`, `rollback` and `remove` |
| Backups | list, make, change notes and protection, restore and delete | `proxmox backup list`, `create`, `update`, `restore` and `remove` |
| Backup jobs | list, create, change, turn on, turn off and delete | `proxmox backup job list`, `show`, `create`, `update` and `remove` |
| Machines without backup | show the ones outside every job | `proxmox backup uncovered` |
| Clone | copy a machine or a template to a new machine | `proxmox guest clone` |
| Migration | move a machine to another node of the cluster | `proxmox guest migrate` |
| Removal | delete a stopped machine, with its disks | `proxmox guest remove` |

Suspend and resume apply only to VMs. A VM or container template appears in the list and has no power action, but it can be cloned and removed.

Every action shows a plan with `--dry-run`, asks for confirmation and follows the task in Proxmox to its end. The result carries the UPID, the identifier of the task. Changing a job or the notes and the protection of a backup ends at once, without a task. A force stop cuts the power at once, so it requires the number of the machine in `--confirm`. The actions that delete data follow the same rule: going back to a snapshot and deleting a snapshot require its name, deleting a backup or taking its protection off requires its volume, deleting a job requires its ID, and removing a machine or restoring over it requires its number. `--yes` does not replace this confirmation.

## Snapshots

A snapshot keeps the state of the machine at one moment. Take one before an upgrade and, if something goes wrong, go back to it:

```bash
setupvibe linux proxmox snapshot create 100 antes-upgrade --yes
setupvibe linux proxmox snapshot list 100
setupvibe linux proxmox snapshot rollback 100 antes-upgrade --confirm antes-upgrade
```

Going back discards everything that changed after the snapshot. With `--vmstate`, the snapshot of a running VM also keeps the memory, and the VM comes back running. Without the memory, the machine is left stopped afterwards. A container does not keep memory.

The storage must support snapshots, such as LVM-thin, ZFS and `qcow2` disks. The snapshot stays on the same storage as the machine: if the disk fails, both are lost. It does not replace a [backup](#backups). Delete the ones you no longer need, because they take up space as the machine changes.

## Backups

A backup is a complete copy of the machine, kept on a storage you choose. It brings the machine back even after it is deleted. Keep it away from the disk of the machine, such as on NFS or on a Proxmox Backup Server.

```bash
setupvibe linux proxmox backup create 100 --storage local --dry-run
setupvibe linux proxmox backup create 100 --storage local --notes 'antes do upgrade' --yes
setupvibe linux proxmox backup list --vmid 100
```

`--mode` chooses what happens to the machine during the copy:

| Mode | What happens | When to use it |
| --- | --- | --- |
| `snapshot` | the machine keeps working | almost always; it is the default |
| `suspend` | the machine freezes for a while | the data cannot change midway through the copy |
| `stop` | the machine stays off during the copy | you want the safest copy and accept being offline |

A new backup does not delete the older ones. If the storage has a backup limit that was already reached, Proxmox refuses the new one: delete an old one or raise the limit. With `--protected`, nobody deletes the backup until the [protection is taken off](#notes-and-protection).

Each backup has a volume, such as `local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst`. It identifies the backup when you restore and delete:

```bash
setupvibe linux proxmox backup remove local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --dry-run
setupvibe linux proxmox backup remove local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --confirm local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst
```

## Backup jobs

A job makes the backups by itself, at the time you choose. It stays in Proxmox and runs even with SetupVibe closed.

```bash
setupvibe linux proxmox backup job create --schedule 'mon..fri 02:00' --storage pbs --vmid 100,200 --keep-daily 7 --keep-weekly 4 --dry-run
setupvibe linux proxmox backup job create --schedule 'mon..fri 02:00' --storage pbs --vmid 100,200 --keep-daily 7 --keep-weekly 4 --yes
setupvibe linux proxmox backup job list
setupvibe linux proxmox backup job show backup-1a2b3c4d-5e6f
```

The schedule follows the clock of the server and uses the calendar format of Proxmox, with the days in English:

| Schedule | When it runs |
| --- | --- |
| `daily` | every day at midnight |
| `02:00` | every day at 2 am |
| `mon..fri 02:00` | Monday to Friday, at 2 am |
| `sat 03:00` | every Saturday at 3 am |

Choose the machines in one of these ways:

| Option | What is backed up |
| --- | --- |
| `--vmid 100,200` | only the named machines |
| `--all` | all of them, also the ones created later; `--exclude` leaves some out |
| `--pool producao` | the ones that are in the Proxmox pool |

With `--node`, the job runs only on that node, and the machines of the others get no backup from it.

To change the schedule, turn the job off for a while or delete it:

```bash
setupvibe linux proxmox backup job update backup-1a2b3c4d-5e6f --schedule 'sat 03:00' --yes
setupvibe linux proxmox backup job update backup-1a2b3c4d-5e6f --disable --yes
setupvibe linux proxmox backup job remove backup-1a2b3c4d-5e6f --confirm backup-1a2b3c4d-5e6f
```

While off, the job is kept and does not run. Deleting a job keeps the backups already made.

### Retention

The retention says how many backups of each machine to keep. At each run, Proxmox deletes the ones beyond it, except the protected ones.

| Option | What stays |
| --- | --- |
| no `--keep-*` | what the retention of the storage says |
| `--keep-last 3` | the 3 newest backups |
| `--keep-daily 7` | the newest of each of the 7 most recent days that have one |
| `--keep-weekly 4` | the newest of each of the 4 most recent weeks that have one |
| `--keep-all` | all of them; the space in use only grows |

There are also `--keep-hourly`, `--keep-monthly` and `--keep-yearly`, and the rules can be added together. When you change a job, each `--keep-*` changes only that rule. `--clear retention` takes all of them out and goes back to the retention of the storage.

### Notes and protection

Protect the backup that the retention must not delete, such as the one from before a disk swap:

```bash
setupvibe linux proxmox backup update local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --notes 'antes da troca de disco' --protected true --yes
setupvibe linux proxmox backup update local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --protected false --confirm local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst
```

Taking the protection off asks for the volume again, because the next run of a job may already delete the backup.

### Machines without a scheduled backup

```bash
setupvibe linux proxmox backup uncovered
```

The list brings the machines that are in no job. Proxmox also counts the jobs that are off: a machine that is only in one of them does not show here and still gets no backup. Check the state with `proxmox backup job list`.

## Restore

| Form | What happens | What it asks for |
| --- | --- | --- |
| New machine | gets the next free ID, or the one in `--vmid`, and new MAC addresses; the original does not change | confirmation |
| Over a machine, with `--force` | the stopped machine that has the ID loses its present disks and goes back to what was in the backup | the number of the machine in `--confirm` |

```bash
setupvibe linux proxmox backup restore local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --dry-run
setupvibe linux proxmox backup restore local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --storage local-lvm --yes
setupvibe linux proxmox backup restore local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --vmid 100 --force --confirm 100
```

The new machine carries the kept configuration, a fixed IP included. Check the network before running both. When you restore a container, give `--storage`: without it, Proxmox uses the default storage, which often does not take container disks.

SetupVibe waits 1800 seconds for the backup and for the restore. After that, the task goes on in Proxmox: follow it by its UPID instead of repeating the request.

## Clone

| Type | Source | What happens to the disks |
| --- | --- | --- |
| Full | any machine | they are copied whole, and the new machine does not depend on the original |
| Linked | only a template | the new machine uses the disks of the template and keeps only the differences |

A template uses the linked clone by default, and the other machines use the full one. Without `--newid`, the new machine gets the next free ID. In a cluster, `--target` chooses the node.

```bash
setupvibe linux proxmox guest clone 100 --name web-02 --dry-run
setupvibe linux proxmox guest clone 100 --name web-02 --yes
```

SetupVibe waits 600 seconds for the copy. After that, the clone goes on in Proxmox: follow the task by its UPID instead of repeating the request. The copy carries the same configuration as the original, so check the IP address before running both.

## Migration

Migration moves the machine to another node of the same cluster:

| Machine | How it moves |
| --- | --- |
| Running VM | stays on during the move |
| Running container | stops on the present node and starts again on the new one |
| Stopped | moves while off and stays off |

```bash
setupvibe linux proxmox guest migrate 100 --target pve2 --dry-run
setupvibe linux proxmox guest migrate 100 --target pve2 --yes
```

A disk on shared storage does not have to be copied. If the VM has disks that only exist on the present node, the plan lists them, and `--with-local-disks` accepts the copy. `--target-storage` chooses where they go on the new node. A VM with a local CD image is refused until you take the image out.

Under the high availability of Proxmox, the task only asks for the move. The result says when the machine is still on the source node.

## Removal

Removal deletes the machine, its disks and its snapshots, and it cannot be undone. Only a stopped machine can be removed. See the plan first, because it lists the disks:

```bash
setupvibe linux proxmox guest remove 100 --dry-run
setupvibe linux proxmox guest remove 100 --confirm 100
```

With `--purge`, the machine also leaves backup jobs and replication, and its disks that no configuration cites are deleted.

## Over the API or on the node itself

| Mode | When to use it | What it needs |
| --- | --- | --- |
| API | Proxmox is on another machine, on the network or the tailnet | an `https` address, the ID and the secret of a token |
| Local | SetupVibe runs on the Proxmox node itself | the `pvesh` program, as root or with a sudo rule |

In API mode, the default port is 8006. In local mode, a regular user needs this rule in `/etc/sudoers.d/`, because SetupVibe calls `pvesh` with `sudo -n`, without asking for a password:

```text
<user> ALL=(root) NOPASSWD: /usr/bin/pvesh
```

The web service uses the account that runs it. For local mode to work on the web and in MCP over HTTP, that account must be root or have the rule.

## Create the token with the minimum permission

An API token with its own permissions limits what SetupVibe can reach. Grant only the privileges of what you will use:

| Privilege | What it is for |
| --- | --- |
| `VM.Audit` | read the VMs, the containers and their configuration |
| `VM.PowerMgmt` | start, shut down, reboot, suspend, resume and stop |
| `Datastore.Audit` | read the storage and its use |
| `Sys.Audit` | read the state and the resources of the nodes |
| `VM.Snapshot` | create and delete snapshots and go back to them |
| `VM.Snapshot.Rollback` | go back to a snapshot, for a token without `VM.Snapshot` |
| `VM.Clone` | clone a machine or a template |
| `VM.Backup` | make, list, restore and delete backups, and change notes and protection |
| `VM.Migrate` | migrate a machine to another node |
| `VM.Allocate` | create the new machine of the clone or of the restore and remove machines |
| `VM.Config.Disk` | migrate a VM with `--target-storage` |
| `Datastore.AllocateSpace` | write disks and backups to the storage, and also list and delete backups and change notes and protection |
| `Sys.Modify` | create, change and delete backup jobs |
| `Datastore.Allocate` | create and change jobs on their storage |
| `Pool.Audit` | see the machines of a job by pool |
| `SDN.Use` | clone or restore a machine with a network card, from Proxmox VE 8 on |

In the Proxmox shell, create a role with the privileges of the daily actions, create the token and give it the role:

```bash
pveum role add SetupVibe --privs "VM.Audit VM.PowerMgmt VM.Snapshot VM.Snapshot.Rollback VM.Clone VM.Allocate VM.Backup VM.Migrate VM.Config.Disk Datastore.Audit Datastore.AllocateSpace Sys.Audit SDN.Use"
pveum user token add root@pam setupvibe
pveum acl modify / --tokens 'root@pam!setupvibe' --roles SetupVibe
```

The second command shows the secret only once. Copy it right away. To only read, keep just `VM.Audit`, `Datastore.Audit` and `Sys.Audit`. To read and control the power, add `VM.PowerMgmt`. On Proxmox VE 7, take `SDN.Use` out of the command, because the privilege does not exist there.

To read the jobs, `Sys.Audit` is enough. To create, change and delete them, add the missing privileges to the role:

```bash
pveum role modify SetupVibe --append 1 --privs "Sys.Modify Datastore.Allocate Pool.Audit"
```

Grant these privileges only if you will use the jobs. Given on `/`, `Sys.Modify` allows changing the configuration of the nodes, and `Datastore.Allocate`, the one of the storage.

A token without `VM.Backup` or without `Datastore.AllocateSpace` gets an empty list of backups, because Proxmox hides what the token cannot see and returns no error. If the backups exist and do not show, check these two privileges.

In the Proxmox interface, the path is **Datacenter**, **Permissions**, **API Tokens**, **Add**. The built-in roles `PVEAuditor` and `PVEVMUser`, suggested on the SetupVibe screens, also work, but `PVEVMUser` allows more than power control and does not cover snapshots, clone, restore, migration or removal. For those actions, use `PVEVMAdmin`. Backups, clone and migration with `--target-storage` also need `PVEDatastoreUser`. Clone and restore need `PVESDNUser` as well, from Proxmox VE 8 on. To read the jobs, `PVEAuditor` is enough. To change them, the only built-in role with `Sys.Modify` is `Administrator`, which allows everything: prefer your own role.

## Add the server

The secret comes from an environment variable, from standard input or from the credential `proxmox.<name>` already in the vault. It is never accepted as an argument, so it does not stay in the shell history.

```bash
read -rs PVE_TOKEN && export PVE_TOKEN
setupvibe linux proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN
unset PVE_TOKEN
setupvibe linux proxmox connection test casa
```

Use single quotes around the token ID: without them, an interactive shell tries to interpret the `!`.

On the node itself, the name of the connection is enough:

```bash
setupvibe server proxmox connection add pve1 --local
```

## Where the secret is kept

- The token secret stays in the encrypted vault, `~/.setupvibe/credentials.json`, under the name `proxmox.<name>`.
- The address, the token ID and the date of the last test stay in `~/.setupvibe/service.db`, without the secret.
- The CLI, the TUI, the web, the API and MCP never return the secret.
- `proxmox connection remove` deletes the connection and the secret. Proxmox and its machines stay untouched, and the token still exists there until you delete it.

Adding a server with its secret through the API requires a web session. The API key reads the data and requests actions, but does not save a token. In MCP, the secret never goes through the call.

## TLS certificate

Proxmox creates its own certificate, which SetupVibe refuses by default. There are two ways out:

- **Install a valid certificate** in Proxmox, the recommended path.
- **Accept it unverified**, with `--insecure` when adding the server. The connection keeps this choice and shows a permanent warning.

Without the check, someone on the path can pose as the server and receive the token. Use `--insecure` only on a network you trust.

## Daily use

```bash
setupvibe linux proxmox nodes
setupvibe linux proxmox guests --status running
setupvibe linux proxmox guest show 100
setupvibe linux proxmox guest shutdown 100 --dry-run
setupvibe linux proxmox guest shutdown 100 --yes
```

With a single connection, `--connection` is optional. With several, the lists bring them all together, and a failing connection does not hide the others.

In the TUI, open the module with `tui --tab proxmox`. On the web, the address is `/proxmox`.

## What comes later

Creating machines from scratch, editing the configuration, creating storage, building clusters, the console and networks are left for future versions. Until then, use the Proxmox interface for these tasks.

## Where to go next

- See every command and option in the [commands index](../commands/README.md#proxmox).
- Read about the vault in [Configuration](configuration.md).
- See the service and MCP in [Web service and MCP](web-service-and-mcp.md).

Back to [Concepts](README.md) or to the [documentation home](../README.md).
