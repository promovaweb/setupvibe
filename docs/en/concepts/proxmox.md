# Proxmox

The Proxmox module connects SetupVibe to one or more Proxmox VE servers. It shows the nodes, VMs, LXC containers and storage, downloads and sends ISOs, templates and disk images, creates templates, VMs and containers, changes the resources, the disks, the CD media, the boot order, the cloud-init and the network cards, takes care of the bridges, VLANs and bonds of the nodes, defines storages, shows the disks of the nodes and creates pools over them, takes care of the services, the updates and the power of each node, shows the use over time and tells when a storage fills, takes care of users, roles, tokens and permissions, takes care of the firewall, builds clusters and takes care of the high availability, controls the power of each machine, takes snapshots, makes, schedules and restores backups, clones, migrates, removes and takes you to the console, from the CLI, the TUI, the web interface, the API and MCP.

The module exists in the `remote`, `omarchy`, `linux` and `server` editions. The `macos`, `windows` and `wsl` editions do not register the `proxmox` group.

## What the module does

| Subject | What you see or do | Command |
| --- | --- | --- |
| Connections | add, list, edit, test and remove servers | `proxmox connection` |
| Nodes | state, CPU, memory, disk and uptime | `proxmox nodes` |
| Administration of the node | show the state, the certificates, the logs and the tasks, control the services, read the list of packages again, show how to update, change the DNS and the time zone, restart and shut down | `proxmox node show`, `service`, `update`, `dns`, `time`, `certificate`, `log`, `task` and `power` |
| History of use | show the use of a node, a guest or a storage by hour, day, week, month or year, find who uses the most and tell when a storage fills | `proxmox metrics node`, `guest`, `storage`, `top` and `forecast` |
| VMs and containers | list with filters and the full data of one machine | `proxmox guests` and `proxmox guest show` |
| Storage | use and state on each node | `proxmox storage` |
| Definition of the storages | list, create, change, turn on, turn off and remove | `proxmox storage list`, `show`, `create`, `set` and `remove` |
| Access | list, create, change and remove users, groups, roles and API tokens, give and take permissions and show what is in effect | `proxmox access user`, `group`, `role`, `token`, `acl` and `permissions` |
| Firewall | show the state, list, create, change, move and remove rules, take care of groups, aliases and IP sets, turn it on and off and read the log | `proxmox firewall show`, `rule`, `group`, `alias`, `ipset`, `options`, `macros` and `log` |
| Cluster | show the quorum, the votes and the nodes, change the options of the datacenter, create a cluster, show how to join one and remove a node | `proxmox cluster status`, `options`, `create`, `join-info`, `join` and `node remove` |
| Physical disks | show use, health, wear and SMART, write a GPT and wipe a disk | `proxmox disk list`, `show`, `init` and `wipe` |
| Pools | show, create and remove LVM groups, LVM-thin pools, ZFS pools and directories | `proxmox disk pool list`, `show`, `create` and `remove` |
| High availability | show the state, add, change, migrate, relocate and take out machines, and take care of the groups of nodes | `proxmox ha status`, `resource` and `group` |
| Images | list, download, send and delete ISOs, container templates and disk images, and show where each one fits | `proxmox image list`, `targets`, `catalog`, `download`, `upload` and `remove` |
| VM templates | create a template from a disk image | `proxmox image template` |
| Cloud-init files | list, show, save and remove your own files | `proxmox snippet list`, `show`, `write` and `remove` |
| Bridges | list the networks of each node | `proxmox bridges` |
| Network of the node | list, create, change and remove bridges, VLANs and bonds, and apply or discard what is pending | `proxmox network list`, `show`, `create`, `set`, `remove`, `apply` and `revert` |
| Creation | create a VM or container | `proxmox vm create` and `proxmox ct create` |
| Resources | change cores, memory, swap, name, description and automatic start | `proxmox guest set` |
| Disks | grow, add, move to another storage and remove | `proxmox guest resize`, `proxmox guest disk add`, `move` and `remove` |
| Media and boot order | put an ISO in the CD drive of a VM or take it out, and change where it starts from | `proxmox guest media` and `proxmox guest boot` |
| Cloud-init | change the user, the keys, the addresses and the DNS of a VM, choose its own files, take care of the drive and show the generated configuration | `proxmox guest cloudinit`, `set`, `drive`, `regenerate` and `dump` |
| Network cards | add, change and remove | `proxmox guest nic add`, `set` and `remove` |
| Power | start, shut down, reboot, suspend, resume and force stop | `proxmox guest start`, `shutdown`, `reboot`, `suspend`, `resume` and `stop` |
| Console | enter the text console of a machine or the shell of a node, or show their address | `proxmox guest console` and `proxmox node console` |
| Snapshots | list, create, go back to a snapshot and delete | `proxmox snapshot list`, `create`, `rollback` and `remove` |
| Backups | list, make, change notes and protection, restore and delete | `proxmox backup list`, `create`, `update`, `restore` and `remove` |
| Backup jobs | list, create, change, turn on, turn off, run now and delete | `proxmox backup job list`, `show`, `create`, `update`, `run` and `remove` |
| Machines without backup | show the ones outside every job | `proxmox backup uncovered` |
| Clone | copy a machine or a template to a new machine | `proxmox guest clone` |
| Migration | move a machine to another node of the cluster | `proxmox guest migrate` |
| Removal | delete a stopped machine, with its disks | `proxmox guest remove` |

Suspending, resuming, changing the media, changing the boot order and using cloud-init apply only to VMs. A VM or container template appears in the list and has no power action and its disks do not change, but it can be cloned, edited and removed.

The console changes no configuration, so it has no plan. Every action shows a plan with `--dry-run`, asks for confirmation and follows the task in Proxmox to its end. The result carries the UPID, the identifier of the task. Changing a job, the definition of a storage, the notes and the protection of a backup, the resources or the network cards of a machine ends at once, without a task. So does a change of the network of a node, but it stays pending until it is applied. The power of a node has no task either: the result only tells that the request was sent. A force stop cuts the power at once, so it requires the number of the machine in `--confirm`. The actions that delete data follow the same rule: going back to a snapshot and deleting a snapshot require its name, deleting a backup or taking its protection off requires its volume, deleting a job requires its ID, deleting an image requires its volume, and removing a machine or restoring over it requires its number. `--yes` does not replace this confirmation.

## Images

An ISO installs the system of a VM, and a container is made from a template. A disk image becomes a VM template. The node downloads the three straight from the internet, without passing through your computer, or you send the file you already have.

| Source | What it brings | What to give |
| --- | --- | --- |
| Proxmox catalog | container templates | `--template`, with a name from `proxmox image catalog` |
| Address | ISOs, templates and disk images | `--url`, with an `http` or `https` link |
| Your computer | ISOs, templates and disk images | the path of the file, in `proxmox image upload` |

The catalog is a list kept on each node. If it comes empty or old, run `pveam update` in the terminal of the node, as root. To download a template:

```bash
setupvibe linux proxmox image catalog --node pve1 --section system
setupvibe linux proxmox image download --node pve1 --storage local --template debian-13-standard_13.0-1_amd64.tar.zst --yes
```

To download an ISO, copy the direct link of the file from the site of the system. Check the plan first:

```bash
setupvibe linux proxmox image download --node pve1 --storage local --url https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.1.0-amd64-netinst.iso --dry-run
setupvibe linux proxmox image download --node pve1 --storage local --url https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.1.0-amd64-netinst.iso --yes
```

The storage needs `iso`, `vztmpl` or, for a disk image, `import` in the `CONTENT` column. `proxmox image targets` shows what each one takes and the free space. When the site publishes the checksum of the file, pass `--checksum` and `--checksum-algorithm`: Proxmox refuses a different file. Do not use an address with a user or a password, because it would stay in the log of the task. SetupVibe refuses these addresses.

SetupVibe waits 1800 seconds for the download. After that, it goes on in Proxmox: follow the task by its UPID instead of repeating the request.

Deleting an image does not affect the machines already created from it. The plan shows the VMs that still have the ISO in the CD drive: [take the ISO out](#change-the-cd-media) of them first, or they may not start.

```bash
setupvibe linux proxmox image remove local:iso/debian-13.1.0-amd64-netinst.iso --dry-run
setupvibe linux proxmox image remove local:iso/debian-13.1.0-amd64-netinst.iso --confirm local:iso/debian-13.1.0-amd64-netinst.iso
```

### Send a file from your computer

`proxmox image upload` takes an ISO, a template or a disk image from your computer to the storage. The file is read in pieces, so its size does not fill the memory. The progress shows as a percentage, and Ctrl+C cancels.

```bash
setupvibe linux proxmox image upload ~/Downloads/debian-13.iso --node pve1 --storage local --dry-run
setupvibe linux proxmox image upload ~/Downloads/debian-13.iso --node pve1 --storage local --yes
```

The extension tells the kind:

| Kind | Extensions | Content of the storage |
| --- | --- | --- |
| ISO | `.iso` and `.img` | `iso` |
| Container template | `.tar.gz`, `.tar.xz` and `.tar.zst` | `vztmpl` |
| Disk image | `.qcow2`, `.raw` and `.vmdk` | `import` |

An `.img` can be an ISO or a disk. To say that it is a disk, pass `--kind disk`: SetupVibe reads the start of the file and keeps it with the extension of its real format.

Proxmox replaces a file with the same name without a warning. That is why the plan checks whether it already exists and whether the file fits in the free space, and only `--overwrite` replaces it. With `--checksum` and `--checksum-algorithm`, a different file is refused.

Through the API, Proxmox first keeps the file in `/var/tmp` of the node, which also needs space. On a local connection, the file is copied on the node itself, without showing the progress and without a way to cancel in the TUI.

### Disk images and templates

A disk image is a ready-made disk, with the system already installed. A cloud image is a disk image that comes with cloud-init, such as the ones of Debian and Ubuntu. The `import` content of the storage is the folder where Proxmox keeps these images. A template is a machine that does not start and exists to be cloned.

`proxmox image template` turns the image into a template, in up to three steps:

1. It creates the VM, with the disk imported from the image, the cloud-init drive, the serial console and a network card.
2. It grows the disk, when you pass `--disk-size`.
3. It converts the VM into a template.

If a step fails after the creation, the VM stays in Proxmox. The message has what to run to finish and the `proxmox guest remove` that deletes it. Do not repeat `image template`, because it would make another VM. The template has its own disk: deleting the image later does not affect it.

A template does not go back to being a VM. To keep an ordinary VM, use `--no-template`. To create machines, [clone the template](#clone). OVA and OVF files are not accepted.

### From the download to the first machine

This example goes from a Debian cloud image to a machine ready to enter over SSH. The node is `pve1`, the template gets the ID `9000` and the machine, `110`.

**Step 1.** See whether `local` takes `import` and `snippets`. If one is missing, turn the content on with the whole list, because it replaces the present one:

```bash
setupvibe linux proxmox image targets --node pve1
setupvibe linux proxmox storage set local --content iso,vztmpl,backup,import,snippets --dry-run
setupvibe linux proxmox storage set local --content iso,vztmpl,backup,import,snippets --yes
```

**Step 2.** Have the node download the image. If it is already on your computer, send the file with `image upload`, the second line:

```bash
setupvibe linux proxmox image download --node pve1 --storage local --url https://cloud.debian.org/images/cloud/trixie/latest/debian-13-genericcloud-amd64.qcow2 --yes
setupvibe linux proxmox image upload ~/Downloads/debian-13-genericcloud-amd64.qcow2 --node pve1 --storage local --yes
```

**Step 3.** Create the template, with a 20 GiB disk:

```bash
setupvibe linux proxmox image template local:import/debian-13-genericcloud-amd64.qcow2 --name debian-13 --storage local-lvm --vmid 9000 --disk-size 20 --dry-run
setupvibe linux proxmox image template local:import/debian-13-genericcloud-amd64.qcow2 --name debian-13 --storage local-lvm --vmid 9000 --disk-size 20 --yes
```

**Step 4.** Write `base-user.yaml`. It creates the `deploy` user, with your public key, and installs the QEMU guest agent:

```yaml
#cloud-config
users:
  - name: deploy
    groups: sudo
    shell: /bin/bash
    sudo: "ALL=(ALL) NOPASSWD:ALL"
    ssh_authorized_keys:
      - <content of your id_ed25519.pub>
package_update: true
packages:
  - qemu-guest-agent
runcmd:
  - systemctl enable --now qemu-guest-agent
```

**Step 5.** Save the file on the node. This step needs a local connection, so run SetupVibe on `pve1`:

```bash
setupvibe linux proxmox snippet write base-user.yaml --storage local --from ./base-user.yaml --yes
```

With a connection by token, copy the file over SSH to the folder of the storage and go on from your computer:

```bash
scp base-user.yaml root@pve1:/var/lib/vz/snippets/base-user.yaml
```

**Step 6.** Clone the template, point the cloud-init to the file and start the machine:

```bash
setupvibe linux proxmox guest clone 9000 --newid 110 --name web --yes
setupvibe linux proxmox guest cloudinit set 110 --custom-user local:snippets/base-user.yaml --ip net0=192.168.1.20/24,gw=192.168.1.1 --yes
setupvibe linux proxmox guest cloudinit 110
setupvibe linux proxmox guest start 110 --yes
```

The address comes from the `--ip` option, because only the `user` part was replaced. After the first start, enter with `ssh deploy@192.168.1.20`. For the next machine, repeat only step 6, with another ID and another address.

## Create a VM

The creation needs five pieces of information: the node, the name, the storage, the disk size and, to install a system, an ISO that is already in Proxmox. If it is not there yet, [download the image](#images). See what the server offers:

```bash
setupvibe linux proxmox storage --node pve1
setupvibe linux proxmox image list --kind iso --node pve1
setupvibe linux proxmox bridges --node pve1
```

The storage needs `images` in the `CONTENT` column. Check the plan and create it:

```bash
setupvibe linux proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --iso local:iso/debian-13.iso --dry-run
setupvibe linux proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --iso local:iso/debian-13.iso --yes
```

Without other options, the VM has 2 cores, 2048 MiB of memory, the `vmbr0` bridge, the next free ID and is left stopped. Start it with `proxmox guest start` and install the system in the [graphical console](#open-the-graphical-console-of-a-vm). For Windows 11, use `--ostype win11 --bios ovmf`.

Without `--iso`, the VM is created without installation media, and the plan says so. If no ISO shows, download one with `proxmox image download`.

## Create a container

A container is made from a template, with its system ready. The storage needs `rootdir` in the `CONTENT` column.

```bash
setupvibe linux proxmox image list --kind template --node pve1
setupvibe linux proxmox ct create --node pve1 --hostname db --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 8 --ssh-public-key "$(cat ~/.ssh/id_ed25519.pub)" --dry-run
setupvibe linux proxmox ct create --node pve1 --hostname db --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 8 --ssh-public-key "$(cat ~/.ssh/id_ed25519.pub)" --start --yes
```

Without other options, the container has 1 core, 512 MiB of memory, 512 MiB of swap and an address from DHCP. For a fixed address, use `--ip 192.168.1.50/24 --gateway 192.168.1.1`. If no template shows, download one from the [catalog](#images).

SetupVibe sets no password in any screen or command. The way in is the public key of root or the console of the node, with `pct enter <vmid>`, as in [Enter a container without an SSH key](#enter-a-container-without-an-ssh-key). Use only the public key, the one in the `.pub` file.

The container is unprivileged: its root has no power over the node. `--privileged` changes that and is only for programs that require it. To run Docker inside the container, use `--nesting`.

SetupVibe waits 600 seconds for the creation. After that, it goes on in Proxmox: follow the task by its UPID instead of repeating the request.

## Resources and disk

`guest set` sends only what changed, and the plan shows the present and the new value:

```bash
setupvibe linux proxmox guest set 100 --cores 4 --memory 4096 --dry-run
setupvibe linux proxmox guest set 100 --cores 4 --memory 4096 --yes
setupvibe linux proxmox guest set 200 --swap 0 --onboot true --yes
```

On a running machine, new cores and memory may only take effect after a restart. On a VM with more than one socket, `--cores` is per socket. Swap exists only in containers.

To grow a disk, see its name in `guest show` and give how much to add or the final size:

```bash
setupvibe linux proxmox guest show 100
setupvibe linux proxmox guest resize 100 --disk scsi0 --size +10G --dry-run
setupvibe linux proxmox guest resize 100 --disk scsi0 --size +10G --yes
```

A disk does not shrink afterwards. In a container, the file system grows along. In a VM, also grow the partition and the file system, inside it.

## Add and remove disks

In a VM, the new disk arrives empty, and you create the partition and the file system inside it. In a container, give in `--path` the folder where it shows, ready to use:

```bash
setupvibe linux proxmox guest disk add 100 --storage local-lvm --size 50 --dry-run
setupvibe linux proxmox guest disk add 100 --storage local-lvm --size 50 --yes
setupvibe linux proxmox guest disk add 200 --storage local-lvm --size 8 --path /data --yes
```

The disk goes to the first free position, such as `scsi1` or `mp0`. On a running machine, it may show only after a restart, and the plan says so.

There are two ways to remove:

| Form | What happens to the data | What it asks for |
| --- | --- | --- |
| Without `--destroy` | the volume is kept as an unused disk, for example `unused0`, and still takes up space | confirmation |
| With `--destroy`, or on an unused disk | the volume is deleted, with no way back | the number of the machine in `--confirm` |

```bash
setupvibe linux proxmox guest disk remove 100 --disk scsi1 --yes
setupvibe linux proxmox guest disk remove 100 --disk unused0 --confirm 100
```

The boot disk of a VM only leaves after it is out of the [boot order](#boot-order), and the main disk of a container only leaves together with it. A machine with the Proxmox protection on does not take the removal of disks.

### Move a disk to another storage

Move a disk when the present storage is full or slow. The machine stays on the same node:

```bash
setupvibe linux proxmox guest disk move 100 --disk scsi1 --storage ssd --dry-run
setupvibe linux proxmox guest disk move 100 --disk scsi1 --storage ssd --yes
setupvibe linux proxmox guest disk move 200 --disk rootfs --storage ssd --yes
```

A VM can stay on, and the copy is made with the disk in use. A container has to be off. The old volume is kept as an unused disk until you delete it:

```bash
setupvibe linux proxmox guest disk remove 100 --disk unused0 --confirm 100
```

With `--delete-source`, Proxmox deletes the old volume at the end of the copy. It refuses this when the disk has snapshots, which do not go to the target. On a VM, `--format` chooses between `raw`, `qcow2` and `vmdk`.

SetupVibe waits 3600 seconds for the copy. After that, it goes on in Proxmox: follow the task by its UPID instead of repeating the request.

## Change the CD media

Put an ISO in the drive of a VM to install or recover a system, and take it out when you finish:

```bash
setupvibe linux proxmox image list --kind iso --node pve1
setupvibe linux proxmox guest media 100 --iso local:iso/debian-13.iso --yes
setupvibe linux proxmox guest media 100 --eject --yes
```

The ISO has to be on a storage the node of the VM reaches. Without `--drive`, the first drive applies. If the VM has no drive, it is made in `ide2` and, with the VM running, may show only after a restart.

## Boot order

The boot order tells where the VM tries to start from. See the present one and change it:

```bash
setupvibe linux proxmox guest boot 100
setupvibe linux proxmox guest boot 100 --order ide2,scsi0 --dry-run
setupvibe linux proxmox guest boot 100 --order scsi0,ide2 --yes
```

To install from an ISO, put the CD before the disk. After the installation, leave the disk first. What is not in the list leaves the order, and with no disk in it the VM may not start its system. On a running VM, the new order applies at the next start. A container always starts from its main disk and has no such order.

## Cloud-init

Cloud-init configures a VM at its first start, without an installer: it creates the user, saves the public keys, sets the address and the DNS and upgrades the packages. The cloud images already come with it. Proxmox keeps these fields in the configuration of the VM and writes them to a small image, the cloud-init drive, which the system reads when it starts.

| Field | What it sets | Option of `cloudinit set` |
| --- | --- | --- |
| User | who receives the keys; empty uses the default of the image | `--user` |
| Public keys | who enters over SSH; the keys you send replace the whole list | `--ssh-key` and `--no-ssh-keys` |
| Address of each card | DHCP, automatic IPv6 or a fixed address with gateway | `--ip` and `--ip6` |
| DNS | name servers and search domain; empty uses the ones of the node | `--nameserver` and `--searchdomain` |
| Packages | whether they are upgraded at the first start | `--upgrade` |

SetupVibe does not take the cloud-init password anywhere. It would stay in the shell history, in the logs or in the conversation with an agent, and the public key solves the access. If the VM already has a stored password, SetupVibe says that it exists, without showing it, and `--clear-password` takes it out.

### Prepare a VM from a template

The template needs a system with cloud-init, such as the one `proxmox image template` creates from [a cloud image](#disk-images-and-templates). In this example, `100` is the template and the new machine gets the ID `110`:

```bash
setupvibe linux proxmox guest clone 100 --newid 110 --name web --yes
setupvibe linux proxmox guest cloudinit 110
setupvibe linux proxmox guest cloudinit drive 110 --storage local-lvm --yes
setupvibe linux proxmox guest cloudinit set 110 --user deploy --ssh-key "$(cat ~/.ssh/id_ed25519.pub)" --ip net0=192.168.1.20/24,gw=192.168.1.1 --dry-run
setupvibe linux proxmox guest cloudinit set 110 --user deploy --ssh-key "$(cat ~/.ssh/id_ed25519.pub)" --ip net0=192.168.1.20/24,gw=192.168.1.1 --yes
setupvibe linux proxmox guest cloudinit dump 110
setupvibe linux proxmox guest cloudinit dump 110 --type network
setupvibe linux proxmox guest start 110 --yes
```

Skip the `cloudinit drive` line if the reading already shows a drive in `Drive`. The `dump` shows the text the VM will receive, with the password hidden. After the start, enter with `ssh deploy@192.168.1.20`.

### The drive and the image

Without the drive, the fields are saved, but they do not reach the VM. `cloudinit drive --storage` makes the drive in `ide2` or in the next free position, and `--drive` chooses another. `cloudinit drive --remove` takes the drive out and deletes its volume, without touching the fields. On a running VM, the change may wait until it stops.

After saving the fields, `cloudinit set` makes the image again. With `--no-regenerate`, it stays as it is, and `cloudinit regenerate` makes it later. Use `regenerate` also when you change the fields in the Proxmox interface. The VM reads the new image at the next start.

The `Pending` line lists the fields that are not in the image yet. Changing an address that already existed does not show there, only the entry or the exit of the configuration of a card. When in doubt, make the image again.

A VM can use its own cloud-init files, the `cicustom` of Proxmox. The reading shows which ones they are, in the `Own file` line, and the `dump` does not include them.

### Your own cloud-init files

The cloud-init fields cover the user, the keys and the network. To install packages, create files or run commands at the first start, use your own file, which Proxmox calls a snippet. Each file goes into one of four parts, the `cicustom` of Proxmox:

| Part | What it carries | What happens to the Proxmox fields | Option |
| --- | --- | --- | --- |
| `user` | users, packages, files and commands | the user, the password and the keys stop applying | `--custom-user` |
| `network` | addresses, routes and DNS | the addresses and the DNS stop applying | `--custom-network` |
| `meta` | the identification of the machine | the generated metadata stops applying | `--custom-meta` |
| `vendor` | settings of who provides the image | nothing is replaced: it adds to what the others configure | `--custom-vendor` |

The `user` file has to carry everything you want from the `user` part, your public key included. If you only want to add packages or commands and keep the user and the keys of Proxmox, use the `vendor` part.

```bash
setupvibe linux proxmox snippet list
setupvibe linux proxmox snippet write base-user.yaml --storage local --from ./base-user.yaml --dry-run
setupvibe linux proxmox snippet show local:snippets/base-user.yaml
setupvibe linux proxmox guest cloudinit set 110 --custom-user local:snippets/base-user.yaml --yes
setupvibe linux proxmox guest cloudinit set 110 --custom-user= --yes
```

The last line takes the file out of the VM. Changing the content of a file in use does not reach the machines by itself: run `proxmox guest cloudinit regenerate` on each one and restart it.

The content can have passwords and keys, so it gets more care:

- The Proxmox API neither reads nor writes the content. `snippet show` and `snippet write` need a local connection, on the node itself. Listing, removing and using a file on a VM work with a token.
- The file is saved with the `0600` mode: only root reads it. The limit is 1 MiB.
- The reading replaces the passwords with `(oculta)` and hides the private keys. The mask only knows the password fields: a loose secret inside a `runcmd` command does show.
- `--reveal` shows everything and only exists in the CLI, in a terminal. The TUI, the web and the API do not reveal, and MCP does not read the content.
- A file in use is only removed with `--force`. Without it, the cloud-init image of the VM is not made, and it may not start.

An empty list with a token does not mean there are no files: without `Datastore.Allocate` on the storage, Proxmox hides them and reports no error.

### When something does not reach the VM

| What happens | Cause | What to do |
| --- | --- | --- |
| the VM refuses the key | there is no drive, the image was not made again or the system has no cloud-init | check `Drive` and `Pending`, make the drive or run `cloudinit regenerate` and restart |
| a new value does not show in the VM | it only reads the image when it starts | `proxmox guest reboot` |
| the VM has no address | the card has no configuration | `cloudinit set --ip net0=dhcp` |
| the drive does not show or does not leave | the VM is running, and the drive is `ide` or `sata` | shut it down and start it again |
| the `dump` does not match the VM | it uses its own `cicustom` files | read the file with `proxmox snippet show`, on the node |
| the VM ignores the user and the keys of `cloudinit set` | an own file in the `user` part replaces them | put the key in the file or take it out with `--custom-user=` |
| the address is refused | the size of the network is missing, or it is under `/8` | write the size, such as `/24` |

## Network cards

Each card connects the machine to a bridge of the node. See the bridges with `proxmox bridges` and the cards with `proxmox guest show`:

```bash
setupvibe linux proxmox guest nic add 100 --bridge vmbr1 --vlan 20 --yes
setupvibe linux proxmox guest nic set 100 --nic net0 --bridge vmbr1 --dry-run
setupvibe linux proxmox guest nic remove 100 --nic net1 --yes
```

`guest nic set` changes only what you mention and keeps the MAC address. `--vlan none` takes the VLAN out. In a container, `--ip` and `--gateway` change the address, and `--ip dhcp` also takes the gateway out. In a VM, the IP address is set inside its own system.

On a running machine, the change may cut the access through the network. SetupVibe talks to Proxmox, not to the machine, so you can go back to the old values with another `guest nic set`. A card removed and created again gets another MAC.

## Network of the node

The network of the node connects the machines to each other and to the outside. There are four types of interface that SetupVibe changes:

| Type | What it is | Name |
| --- | --- | --- |
| Physical | the card of the node. It is not created or removed: only comment, MTU and start change | the one of the node, such as `eno1` |
| Bridge | a virtual switch the machines join | `vmbr` and a number, such as `vmbr1` |
| Bond | two or more physical cards used as one | `bond` and a number, such as `bond1` |
| VLAN | a numbered network over another interface | `vmbr0.30`, or its own name, such as `vlan30` |

A bridge with a port takes the machines to the network of that card. Without a port, it only connects the machines of the node, which suits an internal network. With `--vlan-aware`, the bridge also carries the VLANs of the machines, set on the card of each one. Open vSwitch and SDN show in the list as read only.

In a bond, `active-backup` uses one member and switches when it goes down, and `balance-tlb` and `balance-alb` split the load. The three work with any switch. `802.3ad` needs LACP on the switch, and `balance-rr`, the default, and `balance-xor` need the ports grouped on it. `broadcast` sends everything through every member.

### Nothing is in use until you apply it

Creating, changing and removing only save the change on the node. It stays **pending** until you apply it or until the node restarts. `proxmox network apply` reloads the network, and `proxmox network revert` throws away what is pending.

Both actions cover the whole node and include what was changed in the Proxmox interface. So the plan shows the complete difference, the same one Proxmox works out. Applying without a restart needs the `ifupdown2` package on the node. Without it, the changes stay saved and take effect at the next start.

The plan also carries a code of that difference, the `pendingDigest`. With `--expect` and that code, the run stops if someone changed the network after you read it. The TUI and the web do this by themselves, and MCP requires it.

### Create an internal network

This example creates a bridge without a port, checks the difference, applies it and puts VM `100` on it:

```bash
setupvibe linux proxmox network create --node pve1 --type bridge --name vmbr1 --address 10.0.1.1/24 --yes
setupvibe linux proxmox network apply --node pve1 --dry-run
setupvibe linux proxmox network apply --node pve1
setupvibe linux proxmox guest nic add 100 --bridge vmbr1 --yes
```

The address is the one of the node on that network. The bridge does not hand out addresses or give a way out to the internet: set an IP inside each machine, such as `10.0.1.10/24`.

### The management interface

The interface the node is reached through is the **management** one, most often `vmbr0`. SetupVibe looks for it by the address of the connection, then by the address the cluster reports and, last, by the default gateway. Its ports and members, and the interface under a VLAN, count as management too.

It is never removed. Changing the management, or applying a difference that touches it, needs `--allow-management`. When it is not identified, every edit and every apply need the same confirmation. There is no automatic way back: if the node becomes unreachable, only its console brings the network back. Keep that access at hand before you go on.

### Limits of the network of the node

- The node takes one IPv4 gateway and one IPv6, and each interface is in one bridge or bond only.
- An interface on DHCP or with an automatic address loses that in any change through the API. SetupVibe asks for a fixed address before it goes on. To keep DHCP, change the network file of the node.
- On a local connection, only what is pending on the node itself is known. For another node of the cluster, applying and discarding are refused: use a connection through the API or run it on that node.
- Without `SDN.Use` or `SDN.Audit`, Proxmox hides the bridges from version 8 on and gives no error.

## Storages

A storage is where Proxmox keeps disks, images and backups. The **definition** says the type, the address or the folder, what it takes and on which nodes it applies. SetupVibe creates, changes and removes that definition over something that already exists: it does not partition, format or install any server.

`proxmox storage` shows the use on each node. `proxmox storage list` and `show` show the definitions. SetupVibe changes seven types:

| Type | What it is | Required fields | Takes | Default |
| --- | --- | --- | --- | --- |
| `dir` | a folder of the node itself | `--path` | everything | `images` and `rootdir` |
| `nfs` | an export of an NFS server, such as a NAS | `--server` and `--export` | everything except `none` | `images` |
| `cifs` | a share of Windows or Samba | `--server` and `--share` | everything except `none` | `images` |
| `pbs` | a datastore of a Proxmox Backup Server | `--server`, `--datastore` and the password | `backup` or `none` | `backup` |
| `lvm` | a volume group, without snapshots | `--vgname` | `images` and `rootdir` | `images` |
| `lvmthin` | a thin pool, with snapshots and space on demand | `--vgname` and `--thinpool` | `images` and `rootdir` | `images` and `rootdir` |
| `zfspool` | a ZFS pool or dataset, with snapshots | `--pool` | `images` and `rootdir` | `images` and `rootdir` |

The contents are VM disks (`images`), container disks (`rootdir`), ISOs (`iso`), templates (`vztmpl`), backups (`backup`), configuration files (`snippets`) and images to import (`import`). `none` keeps nothing and is used alone.

The name, the type and the fields that say where the data is do not change after the creation. To change one of them, remove the definition and create another: the data stays where it is. Ceph, iSCSI and the other types show as read only.

### The password is never an argument

A `pbs` and a `cifs` with a user need a password. It comes from standard input, with `--password-stdin`, or from a variable, with `--password-env`, so it does not stay in the shell history. In the TUI and on the web, it has its own field. SetupVibe sends it to Proxmox and does not keep it in the vault, the plan or the log.

- **Local connection:** it takes no password. `pvesh` only receives it as an argument, which other users of the node can read. Use a connection through the API. A `cifs` without a user, which connects as a guest, works.
- **MCP:** no tool takes the password, because the agent would see it. A person creates these storages in the CLI, the TUI or the web.
- **API:** the storage routes take the password only with a web session. The API key and the stored operations do not take it.

Proxmox does not return the password. So SetupVibe only says that it exists.

### What SetupVibe protects

- `local` is the storage of the system: it is not removed, turned off or limited to some nodes.
- A storage with a disk of some machine is not removed, even when the machine is off. Move or remove the disks first.
- Turning it off, or taking it from a node, with running machines that have disks in it needs `--force`. The TUI asks for the name typed, and the web has a switch for it.
- The plan warns when backups and images stop showing and when a job is left without a destination.

These protections depend on seeing the machines. Give the token `VM.Audit` on `/vms`: without it, Proxmox hides the machines and returns no error.

### Connect a NAS for the backups

This example connects an NFS export, checks that the nodes reach it and schedules a backup on it:

```bash
setupvibe linux proxmox storage create nas --type nfs --server 10.0.0.5 --export /volume1/pve --content backup --dry-run
setupvibe linux proxmox storage create nas --type nfs --server 10.0.0.5 --export /volume1/pve --content backup --yes
setupvibe linux proxmox storage show nas
setupvibe linux proxmox backup job create --schedule "mon..fri 02:00" --storage nas --vmid 100,200 --keep-daily 7 --yes
```

On the NAS, allow the export for the address of each node. In `show`, the `Usage` part carries the space of each node that reaches the NAS and `inactive` for the others. Create the job only after every node shows as active.

### Connect a Proxmox Backup Server

On the Proxmox Backup Server, create a user with the `DatastoreBackup` role on the datastore and give that user in `--username`, as `user@realm`. The fingerprint of the certificate shows on its dashboard or with `proxmox-backup-manager cert info`. You can leave it out only when the certificate is from a trusted authority.

```bash
read -rs PBS_PASSWORD
read -r PBS_FINGERPRINT
printf '%s' "$PBS_PASSWORD" | setupvibe linux proxmox storage create pbs --type pbs --server 10.0.0.9 --datastore main --username backup@pbs --fingerprint "$PBS_FINGERPRINT" --password-stdin --yes
unset PBS_PASSWORD
setupvibe linux proxmox storage show pbs
```

The first line reads the password without showing it, and the second, the fingerprint. To replace the password later, use `proxmox storage set pbs --password-stdin`. SetupVibe does not create an encryption key: if you turn encryption on in Proxmox, keep a copy of the key outside the node.

### Limits of the storages

- `proxmox storage create` does not create a volume group, a thin pool or a ZFS pool: for that, use [`proxmox disk pool create`](#disks-and-pools-of-the-node). An export and a datastore must exist first.
- For a `dir` that is a mount point, mount the disk first. Proxmox creates a missing folder on the disk of the system.
- If Proxmox cannot activate the new storage, it refuses the creation and shows the reason.
- An inactive storage stays in the list. Check the server, the network or the volume group on that node.

## Disks and pools of the node

A storage for machines needs a place on the node. This part goes from the disk installed in the server to that place, without opening the terminal of Proxmox. The module was only tested against a simulated server, not against a real Proxmox: the first time, start with a disk without data and read the plan.

```bash
setupvibe linux proxmox disk list
setupvibe linux proxmox disk list --node pve1 --unused
setupvibe linux proxmox disk show /dev/sdb --node pve1
setupvibe linux proxmox disk pool list
setupvibe linux proxmox disk pool show tank --kind zfs --node pve1
```

### What each thing is

| Term | What it is |
| --- | --- |
| Physical disk | the part installed in the server, such as `/dev/sdb` or `/dev/nvme0n1` |
| Partition | a piece of the disk, such as `/dev/sdb1` |
| GPT | the index that tells where each partition starts and ends |
| SMART | the report the disk makes of its own failures and use |
| Health | the summary of SMART: whether the disk considers itself good |
| Wear | how much of the life of an SSD was already spent; at 90%, replace the disk |
| Pool | the space the node builds over one or more disks |
| LVM volume group | a disk divided into volumes, one for each disk of a machine |
| LVM-thin pool | an LVM where each volume only takes what was written |
| ZFS pool | one or more disks with a check of the data and, depending on the level, a copy against failures |
| Directory | a disk formatted and mounted as a folder, in `/mnt/pve/<name>` |
| `ashift` | the sector size ZFS uses; `12`, the default, is 4 KiB, and it does not change later |
| Compression | ZFS writes the data compressed and opens them when reading; it comes on |

The pool and the storage are different things. The pool is the space on the disk. The storage is the record that tells Proxmox to use that space. `disk pool create` makes both, with the same name. With `--no-storage`, it makes only the pool.

### Which pool to choose

| Kind | Good for | What it keeps | Snapshots | Goes on with one disk less |
| --- | --- | --- | --- | --- |
| `lvmthin` | machines on a single disk | disks of machines | yes | no |
| `zfs` | machines on two disks or more | disks of machines | yes | yes, except in `single` |
| `directory` | backups, ISOs and templates | files and disks of machines | only on `qcow2` disks of a VM | no |
| `lvm` | machines with all the space set aside | disks of machines | no | no |

When in doubt, use `lvmthin` with one disk and `zfs` in `mirror` with two. None of them replaces a backup.

### ZFS levels

| Level | Least disks | How many can fail | Usable capacity |
| --- | --- | --- | --- |
| `single` | 1 | none | the whole disk |
| `mirror` | 2 | all but one | the one of the smallest disk |
| `raid10` | 4, in an even number | one of each pair | half of the total |
| `raidz` | 3 | one | the total less one disk |
| `raidz2` | 4 | two | the total less two disks |
| `raidz3` | 5 | three | the total less three disks |

The level does not change later. In `raid10`, the pairs follow the order of `--device`. With disks of different sizes, the smallest one of each group counts. The plan shows the estimated capacity.

### What SetupVibe protects on the disks

| Protection | Reason |
| --- | --- |
| The disk and the pool of the system are never changed. | Without them, the node does not start. |
| Only a disk without any use becomes a pool or gets a GPT. | Creating the pool erases everything on it. |
| A disk given whole to a machine is refused. | Proxmox shows it as free, but the data belong to the machine. |
| `--expect-serial` checks the serial number before writing. | `/dev/sdb` can be another disk after a restart. |
| A pool with a disk of a machine is not removed, even when it is off or the disk is only in a snapshot. | The machine would lose its data. |
| Without permission to see the storages or the machines, the removal can be refused. | SetupVibe would not know what uses the pool. |
| Wiping asks for the path typed, and removing, for the name. `--yes` does not replace them. | The data do not come back. |

The plan has the number of each disk in `expectSerial`. Repeat it in the run, in the order of the disks. A disk that does not report its serial cannot be checked: look at the model and the size. Two disks that report the same serial cannot be told apart either.

### Prepare, wipe and remove

```bash
setupvibe linux proxmox disk init /dev/sdb --node pve1 --dry-run
setupvibe linux proxmox disk wipe /dev/sdd --node pve1 --dry-run
setupvibe linux proxmox disk wipe /dev/sdd --node pve1 --confirm /dev/sdd
setupvibe linux proxmox disk pool remove dados --kind lvmthin --node pve1 --dry-run
setupvibe linux proxmox disk pool remove dados --kind lvmthin --node pve1 --cleanup-config --cleanup-disks --confirm-name dados
```

A new pool does not need `disk init`. `disk wipe` erases what an old use left, so the disk becomes free again.

The wipe only works on a local connection, on the node itself. Proxmox takes it only from `root@pam` and refuses every token, its own included. With a connection by token, you see the plan, the warning and the command to run on the node.

In `disk pool remove`, `--cleanup-config` also takes the storage out, and `--cleanup-disks` frees the disks. Without the second one, the data of a directory stay on the disk.

### From the free disks to the pools

This example uses three unused disks of the `pve1` node. Two become a ZFS mirror for the machines, and the third, a directory for the backups.

**Step 1.** See the unused disks and write down the path, the size and the serial number of each one:

```bash
setupvibe linux proxmox disk list --node pve1 --unused
```

**Step 2.** See the plan of the mirror and, if the disks are the right ones, run it. The serial numbers go in the same order as the disks:

```bash
setupvibe linux proxmox disk pool create tank --kind zfs --device /dev/sdb --device /dev/sdc --raid mirror --expect-serial WD-WCC7K1111111 --expect-serial WD-WCC7K2222222 --node pve1 --dry-run
setupvibe linux proxmox disk pool create tank --kind zfs --device /dev/sdb --device /dev/sdc --raid mirror --expect-serial WD-WCC7K1111111 --expect-serial WD-WCC7K2222222 --node pve1 --yes
```

**Step 3.** Check the pool, which should be `ONLINE`, and the storage registered over it:

```bash
setupvibe linux proxmox disk pool show tank --kind zfs --node pve1
setupvibe linux proxmox storage show tank
```

**Step 4.** Create the directory on the third disk and check its storage:

```bash
setupvibe linux proxmox disk pool create backups --kind directory --device /dev/nvme0n1 --expect-serial S7DNNJ0W900001 --node pve1 --dry-run
setupvibe linux proxmox disk pool create backups --kind directory --device /dev/nvme0n1 --expect-serial S7DNNJ0W900001 --node pve1 --yes
setupvibe linux proxmox storage show backups
```

**Step 5.** Use both. The new disk of VM `100` goes to the mirror, and its backup, to the directory:

```bash
setupvibe linux proxmox guest disk add 100 --storage tank --size 32 --dry-run
setupvibe linux proxmox backup create 100 --storage backups --dry-run
```

The backups are on another disk, but on the same server. Keep a copy outside it.

### Privileges for the disks

| What to do | Privilege | Path |
| --- | --- | --- |
| list the disks | `Sys.Audit` | `/` or `/nodes/<node>` |
| read the SMART and the pools | `Sys.Audit` | `/` |
| write a GPT, create and remove a pool | `Sys.Modify` | `/` |
| register or take out the storage of the pool | `Datastore.Allocate` | `/storage` |
| see the storages over the pool | `Datastore.Audit` | `/storage` |
| check the machines that use the disk or the pool | `VM.Audit` | `/vms` |
| wipe a disk | only `root@pam`, without a token | – |

`Sys.Modify` on `/` also changes the network and the firewall of the nodes. Create a separate role, give it to the token and take it back when you are done:

```bash
pveum role add SetupVibeDiscos --privs "Sys.Audit Sys.Modify Datastore.Audit Datastore.Allocate VM.Audit"
pveum acl modify / --tokens 'root@pam!setupvibe' --roles SetupVibeDiscos
pveum acl delete / --tokens 'root@pam!setupvibe' --roles SetupVibeDiscos
```

### From the TUI, the web and agents

In the TUI, the `'` key opens the **Disks**. On the web, the **Disks** section of `/proxmox` has **New pool**, **Initialize**, **Wipe** and **Remove**. Both ask for the same typed text as the CLI.

In MCP, `proxmox_disks` reads, and `proxmox_disks_action` initializes an empty disk and creates pools. An agent does not wipe a disk or remove a pool: it shows the command, and a person decides.

### Limits of the disks

- dRAID, the cache and log of ZFS, replacing a disk, growing a pool, starting a scrub and running SMART tests are left out.
- Disks of Ceph and iSCSI storages are not prepared here.
- Proxmox does not tell which disk a directory is on. SetupVibe only shows it when a single disk fits.
- `--cleanup-config` only takes out the storage of the whole pool. One over a part of it, such as `tank/vm`, leaves with `proxmox storage remove`.

## Administration of the node

`proxmox node` takes care of the server itself: it tells what needs attention, controls the services, keeps the list of packages up to date, changes the DNS and the time zone, reads logs and tasks and restarts or shuts down the node. The module was only tested against a simulated server, not against a real Proxmox: the first time, start with the reads and the plans.

```bash
setupvibe linux proxmox node show pve1
setupvibe linux proxmox node service list pve1
setupvibe linux proxmox node update list pve1
setupvibe linux proxmox node certificate list pve1
setupvibe linux proxmox node log pve1 --since 1h
setupvibe linux proxmox node task list pve1 --errors
```

### What each part of the node is

| Term | What it is |
| --- | --- |
| Service | a program the node keeps running |
| Essential service | a service the connection or the cluster depends on |
| Subscription | the support contract with Proxmox; the node works without it |
| Enterprise repository | the package source of those with a subscription; without one, it refuses the node |
| No-subscription repository | the source open to everyone, with packages that are less tested |
| Pending restart | a newer kernel is installed, but the node still runs the old one |
| Certificate of the node | the file that proves, on port 8006, that you are talking to the right node |
| System log | the lines the services of the node write about what they do |
| Task | a job Proxmox does in the background, such as a backup |
| UPID | the identifier of a task; it has the node, the type, the target and who asked for it |
| Quorum | the majority of votes the cluster needs to accept changes |

These are the essential services:

| Service | What it is for |
| --- | --- |
| `pveproxy` | answers the API and the web interface, on port 8006 |
| `pvedaemon` | runs the requests that come from the API |
| `pve-cluster` | keeps the configuration of Proxmox and copies it between the nodes |
| `corosync` | links the nodes of the cluster and counts the votes |
| `sshd` | is the way in over SSH, to fix the rest |

The list has others, such as `chrony`, which sets the clock, `cron`, which runs scheduled jobs, and `postfix`, which sends the emails of the node.

### What SetupVibe protects on the node

| Protection | Reason |
| --- | --- |
| Stopping an essential service is always refused. | SetupVibe would lose the node and could not undo it. |
| Restarting or reloading an essential one needs `--allow-essential`. | The connection may drop for some seconds. |
| The power needs `--confirm-name` with the name of the node. `--yes` does not replace it. | Every machine of the node goes down with it. |
| The plan of the power shows the machines that are on, what happens to them and whether the connection goes through the node. | You know what goes down before you confirm. |
| Losing the quorum needs `--allow-quorum-loss`. | The configuration of the cluster locks, and nodes with high availability may restart by themselves. |
| If the quorum cannot be read, the power is refused. | The effect on the cluster would not be known. |
| The update guide never installs. | The installation asks questions and needs a person in the shell of the node. |
| The logs come with the secrets masked and with a limit of lines. | A service may write a password to the log. |

The mask recognizes passwords, tokens and private keys by their format or by the name next to them. A loose secret, without a name, may pass: read a log before you share it.

### Services, DNS and time zone

```bash
setupvibe linux proxmox node service restart postfix --node pve1 --dry-run
setupvibe linux proxmox node service restart postfix --node pve1 --yes
setupvibe linux proxmox node service restart pveproxy --node pve1 --allow-essential --dry-run
setupvibe linux proxmox node dns set pve1 --server 1.1.1.1 --server 9.9.9.9 --dry-run
setupvibe linux proxmox node time set pve1 --timezone America/Sao_Paulo --dry-run
```

Proxmox itself imposes some rules:

- **Reload:** a service that cannot reload is restarted. On a stopped service, Proxmox does nothing, so SetupVibe refuses and tells you to use `start`.
- **DNS:** Proxmox writes the whole list of servers. To add one, repeat the ones that stay. The search domain you do not pass stays as it is.
- **Time zone:** only the time zone changes. The clock is set by `chrony`, over the network. The scheduled jobs start to follow the new local time.

### Install the updates

SetupVibe prepares, and you install:

```bash
setupvibe linux proxmox node update refresh pve1 --yes
setupvibe linux proxmox node update list pve1
setupvibe linux proxmox node update changelog pve-manager --node pve1
setupvibe linux proxmox node update plan pve1
setupvibe linux proxmox node console pve1
```

In the shell of the node, run the command of the guide:

```bash
apt update && apt dist-upgrade
```

Do not use `apt upgrade`, which may leave the node half updated. In a cluster, update one node at a time.

If `update refresh` fails with `An enterprise repository is on without an active subscription`, the enterprise repository is on without a subscription. In the interface of Proxmox, open the node, then **Updates** and **Repositories**. Select the enterprise repository, click **Disable**, then **Add** and choose **No-Subscription**. Repeat the read of the list. SetupVibe warns about this case, but does not change the repositories.

A new kernel only works after the restart. If you pinned an old kernel on purpose, the warning of the pending restart stays, because the API does not tell that it is pinned.

### Logs and tasks

`node log` brings the last lines, 100 by default and 5000 at most. There is no live following. The filter by service is done in SetupVibe: without `--since`, it only searches the last 5000 lines and warns when this may not be enough.

`node task list --errors` brings the tasks with an error and the ones with an unknown end, such as those cut by a power loss. The ones that ended with warnings are left out. The UPID goes in single quotes, because the one of a task asked by a token has a `!`, which bash interprets.

### Restart and shut down

```bash
setupvibe linux proxmox node power reboot pve1 --dry-run
setupvibe linux proxmox node power reboot pve1 --confirm-name pve1
setupvibe linux proxmox node power shutdown pve2 --dry-run
```

Proxmox asks each machine to shut down and cuts the power of the one that passes its time, 180 seconds when no other is set. In a restart, only the ones that start with the node come back by themselves. The ones in [high availability](#cluster-and-high-availability) follow the policy of the datacenter: they move to another node, start on another one or wait for this one to come back.

Proxmox creates no task for the power of the node. The command only tells that the request was sent, on any node. See when it is back with `proxmox nodes`. A node that was shut down only turns on again at the place or through the remote management of the machine.

### From the summary to the restart of the node

This example starts at the summary of the node `pve1`, finds a backup that failed, fixes a service and ends with the node updated and restarted.

**Step 1.** See the summary. The warnings are at the end, with `!`:

```bash
setupvibe linux proxmox node show pve1
```

**Step 2.** Find the task that failed and read its log. The UPID is in the `TASK` column and goes in single quotes:

```bash
setupvibe linux proxmox node task list pve1 --errors --limit 20
setupvibe linux proxmox node task show 'UPID:pve1:0001A2B3:0C0D0E0F:676E9A00:vzdump:100:root@pam:'
```

```text
Task        UPID:pve1:0001A2B3:0C0D0E0F:676E9A00:vzdump:100:root@pam:
Node        pve1
Type        vzdump
Target      100
User        root@pam
Start       2026-12-27 11:50:00 UTC
State       failed: job errors
Log
  INFO: starting new backup job: vzdump 100 --storage backups
  ERROR: Backup of VM 100 failed - no space left on device
  TASK ERROR: job errors
```

Here, the storage of the backup ran out of space. Free some space and repeat the backup before you update the node.

**Step 3.** Look for a failed service, see the reason in the system log and restart it:

```bash
setupvibe linux proxmox node service list pve1
setupvibe linux proxmox node log pve1 --service postfix --since 1h
setupvibe linux proxmox node service restart postfix --node pve1 --dry-run
setupvibe linux proxmox node service restart postfix --node pve1 --yes
```

**Step 4.** Read the list of packages again and see what changed:

```bash
setupvibe linux proxmox node update refresh pve1 --yes
setupvibe linux proxmox node update list pve1
```

**Step 5.** Read the guide. It installs nothing:

```bash
setupvibe linux proxmox node update plan pve1
```

```text
2 updates wait on pve1. List refreshed at 2026-12-27 11:01:40 UTC.
  PACKAGE             INSTALLED  NEW        ORIGIN   RESTART
  proxmox-kernel-6.8  6.8.12-4   6.8.12-11  Proxmox  yes
  pve-manager         8.3.2      8.3.3      Proxmox  no
Kernel      6.8.12-11
Restart     needed after the update
Machines on vm 100 (web), lxc 200 (db)
```

**Step 6.** Check that the backups are recent, open the shell of the node and run the command of the guide. `Ctrl+]` leaves the shell:

```bash
setupvibe linux proxmox node console pve1
```

```bash
apt update && apt dist-upgrade
```

**Step 7.** See the plan of the restart. It shows the machines that are on, what happens to them and the quorum. If all is right, repeat it with the name of the node:

```bash
setupvibe linux proxmox node power reboot pve1 --dry-run
setupvibe linux proxmox node power reboot pve1 --confirm-name pve1
```

**Step 8.** Wait some minutes and check that the node is back and that `Restart` says `no`:

```bash
setupvibe linux proxmox nodes
setupvibe linux proxmox node show pve1
```

### Privileges for the node

| What to do | Privilege | Path |
| --- | --- | --- |
| read the state, the services, the updates, the DNS, the time, the certificates and the tasks | `Sys.Audit` | `/nodes/<node>` |
| read the system log | `Sys.Syslog` | `/nodes/<node>` |
| act on a service, read the list of packages again, read the notes of a package and change the DNS and the time zone | `Sys.Modify` | `/nodes/<node>` |
| restart and shut down the node | `Sys.PowerMgmt` | `/nodes/<node>` |
| check the quorum before the power | `Sys.Audit` | `/` |
| see the machines that are on, in the guide and in the power | `VM.Audit` | `/vms` |
| open the shell to install | `Sys.Console` | `/nodes/<node>` |

The notes of a package need `Sys.Modify`, although they are only a read: this is what Proxmox checks. `Sys.Audit` on `/` and `VM.Audit` are already in the `SetupVibe` role. Give the rest only on the node, with a role of its own:

```bash
pveum role add SetupVibeNo --privs "Sys.Audit Sys.Syslog Sys.Modify Sys.PowerMgmt Sys.Console"
pveum acl modify /nodes/pve1 --tokens 'root@pam!setupvibe' --roles SetupVibeNo
```

The role given on a path replaces, for it, what comes from `/`, and this is why it repeats `Sys.Audit`. Take out `Sys.PowerMgmt` and `Sys.Console` if you will not use the power or the shell.

### The node in the TUI, on the web and for agents

In the TUI, the `` ` `` key opens the node. On the web, click its name in `/proxmox`: the page is at `/proxmox/:connection/node/:node`. The web also has the **History** tab, which in the TUI is on the `%` key. The other seven parts are the same: **Summary**, **Services**, **Updates**, **Network and time**, **Certificates**, **Logs** and **Tasks**. The power asks for the name of the node typed.

In MCP, `proxmox_node` reads everything, and `proxmox_node_action` acts on a service that is not essential, reads the list of packages again and changes the DNS and the time zone. An agent does not restart or shut down a node and does not touch an essential service: it shows the command, and a person decides.

### Limits of the administration of the node

- SetupVibe installs no updates, changes no repositories and does not register the subscription.
- Certificates are read-only: sending your own, using ACME and renewing are done in the interface of Proxmox.
- Editing the hosts file, making the system report, turning the node on over the network and setting the time by hand are left out.
- Stopping or starting every machine of the node at once is left out too.
- The notes of a package come over the network of the node, within 10 seconds. With a slow repository, the read may fail.

## History of use

Proxmox keeps the use of each node, guest and storage for up to about a year. `proxmox metrics` reads this history: it shows whether a high use is constant or only of now, who uses the most and when a storage fills. The module was only tested against a simulated server, not against a real Proxmox.

```bash
setupvibe linux proxmox metrics node pve1
setupvibe linux proxmox metrics guest 100 --timeframe week
setupvibe linux proxmox metrics storage backups --timeframe month
setupvibe linux proxmox metrics top
setupvibe linux proxmox metrics forecast
```

Everything here only reads: there is no plan, no confirmation and no task in Proxmox.

### The periods and the time between the points

Choose the period with `--timeframe`. The default is `day`, and in `forecast`, `month`. The longer the period, the farther apart the points are:

| Period | In Proxmox 8 | In Proxmox 9 |
| --- | --- | --- |
| `hour` | a point per minute, 70 points | a point per minute, 60 points |
| `day` | every 30 minutes, 70 points | a point per minute, 1440 points |
| `week` | every 3 hours, 70 points | every 30 minutes, 336 points |
| `month` | every 12 hours, 70 points | every 30 minutes, 1440 points |
| `year` | every 7 days, 70 points | every 6 hours, 1440 points |

After the update to version 9, the same answer can mix old points, farther apart, with the new ones. This is why the averages are weighted by time: a point of 12 hours counts more than one of 30 minutes.

Each point sums up its own time. With `--cf average`, the default, it is the average. With `--cf max`, it is the highest value. In a long period, the average hides a short peak, and the maximum shows it.

### What each metric measures

| Metric | What it is | Unit | Where it exists |
| --- | --- | --- | --- |
| `cpu` | use of the processor | fraction of all the cores of the target; in the text, in % | node and guest |
| `iowait` | time stopped waiting for the disk | fraction; in the text, in % | node |
| `load` | average load: how many processes want to run | number | node |
| `memory` | memory in use | bytes, with the total | node and guest |
| `swap` | memory that went to the disk | bytes, with the total | node |
| `rootfs` | system disk | bytes, with the total | node and container |
| `net-in` and `net-out` | network that comes in and goes out | bytes per second | node and guest |
| `disk-read` and `disk-write` | disk reads and writes | bytes per second | guest |
| `usage` | used space | bytes, with the total | storage |

Proxmox does not measure the disk reads and writes of a node or the use inside the disk of a VM. The pressure metrics, new in version 9, are left out.

### How to read the output

- **Chart:** each block is a point, and the full block is the highest value of the period, not 100%.
- **Gap:** a space in the chart is a stretch without data. The node was down, the guest was off or the history did not exist yet. It does not count as zero.
- **Summary:** `min`, `average`, `max` with its time and `last`. Network and disk also tell how much went through in the period.
- **Coverage:** `data in 91.7% of the period` says that the rest has no data. With little coverage, do not trust the average.
- **Trend:** `rising`, `falling` or `stable`, with the change per day. Up to 5% of the average in the period is `stable`. With fewer than four points, it is not calculated.

The text uses the width of the terminal. To get more points, use `--json` with `--points`, up to 500. The summary and the trend do not change with it.

### The top consumers

`metrics top` compares the guests by `cpu`, `memory`, `network` (in plus out) or `disk-io` (reads plus writes). The order is the one of the average of the period. With `--by max`, it is the one of the highest point, to find who had a peak. `--node` stays on one node, and `--limit` changes the size of the list, from 1 to 50.

The processor is the fraction of the cores of each guest: 50% of 8 cores weighs more on the node than 80% of 2. The `CORES` column helps to compare.

Each guest is one read on the server. SetupVibe makes four at a time and reads up to 200, the ones that are on first. What goes beyond that, the nodes without an answer and the guests without data show in notices with `!`.

### The forecast of the storages

`metrics forecast` draws a straight line over the history, weighted by time, and follows it from the use of now to the limit. The limit is 100% of the size, and `--threshold 90` changes it to 90%. **It is an estimate and may be wrong:** it does not know about a planned cleanup or a new guest.

| State | When it shows | Has a date? |
| --- | --- | --- |
| `filling` | it grew at least 0.5% of its size in the period, or fills in up to 90 days | yes, except when more than ten years are left |
| `stable` | it hardly changed | no |
| `shrinking` | it went down | no |
| `insufficient` | there is less than a week of data | no |

A storage that is already past the limit shows as `already at`. The periods `hour` and `day` never reach a week of data. A shared storage shows once, and an inactive one is left out, with a notice.

### From the use of the node to the forecast

From start to end, this example goes from the use of a node to the date when the storage of the backups fills. First, see the day of the node:

```bash
setupvibe linux proxmox metrics node pve1 --metric cpu --metric memory
```

```text
Node pve1: last day, averages of 30 min, from 2026-12-26 12:00:00 to 2026-12-27 11:30:00 UTC
cpu  ↑ rising, +12.0% a day
  |▂▂▂▂▂▂▂▃▃    ▄▅▅▆▆▆▇▇▇████████████▇▇▇▆▆▅▅▅▄▄▄▃▃▃|
  min 8.0%, average 23.8%, max 38.0% at 2026-12-27 01:30:00, last 10.3%, data in 91.7% of the period
memory  ↑ rising, +983 MB a day
  |█████████    ███████████████████████████████████|
  min 9.0 GB (56.3%), average 9.5 GB (59.3%), max 9.9 GB (62.1%) at 2026-12-27 11:30:00, last 9.9 GB (62.1%), total 16 GB, data in 91.7% of the period
```

The space in the chart is a stretch without data: the node was off for two hours. The processor reached 38% in the night. Find the guest that used it the most in the week:

```bash
setupvibe linux proxmox metrics top --timeframe week
```

```text
cpu, last week, by the average
VMID  NAME  TYPE  NODE  CORES  AVERAGE  MAX    USE
100   web   vm    pve1  4      51.1%    78.1%  ████████████████████
200   db    lxc   pve2  2      8.5%     11.0%  ███
! 1 guest left out: no data in the period.
```

The first one is VM `100`, `web`. Open its history, to know whether the use is constant or comes in peaks:

```bash
setupvibe linux proxmox metrics guest 100 --timeframe week --metric cpu
```

```text
VM 100 web on pve1, running: last week, averages of 3 h 0 min, from 2026-12-20 12:00:00 to 2026-12-27 09:00:00 UTC
cpu  → stable
  |    ██▇▅▃▃▄▇██▇▅▃▃▄▇██▇▅▃▃▄▇██▇▅▃▃▄▇██▇▅▃▃▄▇██▇▅▃▃▄▇██▇▅|
  min 21.9%, average 51.1%, max 78.1% at 2026-12-21 03:00:00, last 39.5%, data in 92.9% of the period
```

The use goes up and down every day, without growing from one day to the next. Last, see when the storage of the backups fills:

```bash
setupvibe linux proxmox metrics forecast --storage backups
```

```text
STORAGE  NODE  USE                     GROWTH        FORECAST
backups  pve2  900 GB / 1000 GB (90%)  +10 GB a day  ! 10 days to 100%, about 2027-01-06
This is an estimate from a straight line over the history, and it may be wrong.
```

About ten days are left, if the pace goes on. Delete old backups with `proxmox backup remove` or keep fewer copies, with the retention of `proxmox backup job update`.

### Privileges for the history

| What to read | Privilege | Path |
| --- | --- | --- |
| a node | `Sys.Audit` | `/nodes/<node>` |
| a guest and the top consumers | `VM.Audit` | `/vms/<vmid>` |
| a storage and the forecast | `Datastore.Audit` or `Datastore.AllocateSpace` | `/storage/<storage>` |

The `SetupVibe` role, of [Create the token with the minimum permission](#create-the-token-with-the-minimum-permission), already has the three. To only read, `Sys.Audit`, `VM.Audit` and `Datastore.Audit` on `/` are enough.

### The history in the TUI, on the web, in the API and for agents

In the TUI, the `%` key opens the history of what is selected, with the parts **Use**, **Top consumers** and **Forecast**. On the web, it is in three places: in the **History** tab of the page of the node, in **Use over time** on the page of the guest and in the section of storages of `/proxmox`, with the forecast. The API has five reads under `/api/v1/proxmox/:connection/metrics/`.

In MCP, `proxmox_metrics` only brings the summary and the trend, to keep the conversation short. The agent asks for the points with `points`, up to 120.

### Limits of the history

- The history is only the one of Proxmox. SetupVibe keeps none of its own, and what the server already deleted does not come back.
- Sending the metrics to an external server, such as InfluxDB or Graphite, is done in the interface of Proxmox.
- There are no alerts and no notifications: read the forecast when you want to know.
- Exporting the history to a file and comparing two periods are left out. `--json` brings the points for another tool.
- An offline node is not read, and neither are its guests.

## Pools, tags and bulk actions

As a server grows, acting on one machine at a time gets slow and error-prone. Proxmox offers two ways to group VMs and containers: **resource pools** and **tags**.

| Feature | How it works | When to use |
| --- | --- | --- |
| resource pool | each guest belongs to one pool at a time; a pool also holds storages and sums CPU, memory and disk | separate customers, projects or environments and grant permissions on `/pool/<name>` |
| tag | a guest can carry several tags at once (`web`, `db`, `staging`), with optional datacenter colors | slice guests by role, filter with `proxmox guests --tag` and run flexible bulk actions |

### Safe workflow: preview, check, execute

Before acting on multiple guests, always follow three steps:

1. **Preview with `--dry-run` or `proxmox bulk plan`.** Nothing changes on the server. The plan lists every target guest (in boot order, then by VMID), protection or HA warnings and every excluded guest with its reason.
2. **Check the list and the count.** Make sure no extra guest slipped in and none is missing. For destructive actions (`shutdown`, `stop`, `reboot`, `suspend`), note the exact target count in the plan.
3. **Execute with the required confirmation.** To start a group, pass `--yes`. To shut down, force stop, reboot or suspend a group, pass `--confirm-count <count>`. To remove an empty pool or stop/migrate a whole node, pass `--confirm-name <name>`.

```bash
setupvibe linux proxmox bulk plan shutdown --tag teste
setupvibe linux proxmox bulk shutdown --tag teste --dry-run
setupvibe linux proxmox bulk shutdown --tag teste --confirm-count 3
```

### Important selection and execution rules

- **`proxmox node guests start` starts only guests with start at boot (`onboot`)**, unless you pass `--force`. Without `--force`, Proxmox skips guests with `onboot` disabled.
- **A paused guest (`paused`) does not enter `start`.** In `proxmox bulk start`, paused guests stay out of the plan; use `proxmox guest resume` to resume them.
- **A nonexistent VMID is refused.** Passing an unknown number in `--vmid` stops the command before any write is sent.
- **In the TUI, the web interface and the API, the run acts only on the guests of the plan.** If the list changed, the API refuses with HTTP `409` (`plan_mismatch`) and you plan again. In the CLI, each command selects again: the actions that turn guests off refuse when the count differs from the one typed (exit code `2`), and repeating `--vmid` with each guest makes sure that only they are included. Templates never enter bulk actions.

### Privileges for pools, tags and bulk actions

| Operation | Privilege | Path |
| --- | --- | --- |
| list and inspect pools | `Pool.Audit` | `/pool` or `/pool/<pool>` |
| create, edit comment, add/drop members and remove pool | `Pool.Allocate` (and `VM.Allocate` for guests) | `/pool/<pool>` |
| list tags, selection and guests | `VM.Audit` and `Sys.Audit` | `/vms` and `/` |
| add and remove tags | `VM.Config.Options` (and `Sys.Modify` on `/` when the datacenter restricts free tags) | `/vms/<vmid>` |
| bulk power actions and start/stop all on a node | `VM.PowerMgmt` | `/vms/<vmid>` or `/` |
| migrate all guests on a node | `VM.Migrate` (and `Datastore.AllocateSpace` with `--with-local-disks`) | `/` |

### Groups in the TUI, on the web, in the API and for agents

In the TUI, `#` opens the **Groups** panel (Pools and Tags), `Space` and `*` toggle multi-selection in the guest list, `@` edits tags and `S`, `s`, `x`, `R`, `z` run bulk actions; in the node **Summary** tab, `S`, `x` and `m` act on the whole node. On the web, the **Groups** section on `/proxmox` and multi-selection on the guest list offer the same actions. The API exposes five read routes (`/api/v1/proxmox/:connection/{pools,pools/detail,tags,tags/detail,bulk/selection}`) and fifteen operations on `/api/v1/operations`.

In MCP, `proxmox_groups` handles reads and `proxmox_groups_action` creates/edits pools, manages members, edits tags and starts groups (always `dry_run: true` by default). Shutting down, stopping, rebooting or suspending a group, removing a pool and whole-node guest actions stay out of MCP: they require typed confirmation from a person in the CLI, TUI or web interface.

## Access

Proxmox decides who gets in and what each one can do. `proxmox access` reads and changes this control, so you can create the access of a person or of another tool without opening its interface.

| Word | What it is |
| --- | --- |
| user | a person or a program with an account, written with its realm: `ana@pve` |
| realm | where the account comes from. `pve` keeps the password in Proxmox, `pam` uses the users of the system of each node, and the others use an external server |
| group | a set of users, which gets the permission once: `ops` |
| privilege | an action Proxmox allows, such as `VM.PowerMgmt` |
| role | a set of privileges with a name, such as `PVEAuditor` or your `Operador` |
| token | the access of a program in the name of a user, without its password: `ana@pve!painel` |
| permission | a role, on a path, for a user, a group or a token |
| effective permission | what is in effect on a path, after adding everything up |

A new user or token can do nothing. The permission is what opens, and the path says where: `/` is the whole server, `/vms/100`, one machine, and `/storage/local`, one storage. It also applies below the path, unless you use `--no-propagate`.

Three rules of Proxmox explain almost every surprise:

- A deeper path applies in the place of the one above. A role on `/vms/100` replaces there what the same person has on `/vms`.
- On the same path, what is given to the user applies in the place of what comes from its groups.
- A token with separate privileges can only do what was given to it **and** what its user can do too.

That is why `proxmox access acl list` shows what was given, and `proxmox access permissions`, what is in effect.

### Give access to another tool

A home dashboard needs to see the machines and start them. Create a role with only that and a user without a password, which only serves the token:

```bash
setupvibe linux proxmox access role create Operador --privs VM.Audit,VM.PowerMgmt --yes
setupvibe linux proxmox access user create ana@pve --comment Painel --yes
setupvibe linux proxmox access token create ana@pve painel --yes
```

The third command shows `<secret shown once>`. Copy it right away to the configuration of the tool. When the token is for SetupVibe itself, use `--save-connection casa2`: the secret goes straight to the vault and does not show.

Now give the role to the user and to the token on `/vms`. Both need it, because the privileges of the token are separate:

```bash
setupvibe linux proxmox access acl grant --path /vms --role Operador --user ana@pve --yes
setupvibe linux proxmox access acl grant --path /vms --role Operador --token 'ana@pve!painel' --yes
setupvibe linux proxmox access permissions --subject 'ana@pve!painel' --path /vms
```

The single quotes keep the shell from interpreting the `!`.

### Give access to a person

Ana will only take care of machine 100. Put the password in a variable, without writing it in the command, create the user and give the role on that path:

```bash
read -rs ANA_PASSWORD
printf '%s' "$ANA_PASSWORD" | setupvibe linux proxmox access user create ana@pve --firstname Ana --password-stdin --yes
unset ANA_PASSWORD
setupvibe linux proxmox access acl grant --path /vms/100 --role Operador --user ana@pve --yes
setupvibe linux proxmox access permissions --subject ana@pve --path /vms/100
```

The last line must show `VM.Audit` and `VM.PowerMgmt`. For a temporary access, add `--expire 2027-12-31` at the creation. To suspend it, use `proxmox access user set ana@pve --disable`, which also turns the tokens off.

### Passwords and secrets

- A password goes in through standard input or a variable, only at the creation and only in the realm `pve`. It goes to Proxmox and stays in no log, plan or answer.
- Proxmox does not take the change of a password from a token. Use its interface or `pveum passwd` on the node.
- On a local connection, the password is refused: it would show in the process list of the node.
- The secret of a token shows only once. If it is lost, all you can do is remove the token and create another.
- The agent sees none of this. The MCP takes no password and creates no token. In the API, both need the web session and do not go through the history of operations.

### What SetupVibe protects in the access

- The user and the token of the connection are never removed or turned off, and neither is `root@pam`.
- A change that may take the access of SetupVibe to the server away asks for `--allow-self`, the name of the connection typed in the TUI or a switch in the web. The MCP never runs it.
- A role in use does not go, and the ones that come with Proxmox do not change.
- When the token cannot see everything, the list warns that it may not be complete.

### Privileges to change the access

The everyday role, of the section [Create the token with the minimum permission](#create-the-token-with-the-minimum-permission), reads the access, but does not change it. Each operation needs:

| Operation | Privilege | Path |
| --- | --- | --- |
| see every user, group and token | `Sys.Audit` | `/access/groups` |
| see every permission and the effective ones of another person | `Sys.Audit` | `/access` |
| see roles and the access of the connection itself | none | – |
| create or remove a user | `Realm.AllocateUser` and `User.Modify` | `/access/realm/<realm>` and `/access/groups` |
| change a user | `User.Modify` | `/access/groups` |
| create, change or remove a group | `Group.Allocate` | `/access/groups` |
| create, change or remove a role | `Sys.Modify` | `/access` |
| create, change or remove a token | `User.Modify` | `/access/groups` |
| leave a token with every privilege of its user | also `Realm.AllocateUser` and `Permissions.Modify` | `/access/realm/<realm>` and `/` |
| give or take a permission | `Permissions.Modify` | the path of the permission |

Whoever can give permissions on `/` can do anything, also for itself. Prefer a separate connection, used only for this. On the node, as root, create a token `acesso` and keep it as another connection:

```bash
pveum role add SetupVibeAcesso --privs "Sys.Audit Sys.Modify User.Modify Group.Allocate Realm.AllocateUser Permissions.Modify"
pveum user token add root@pam acesso
pveum acl modify /access --tokens 'root@pam!acesso' --roles SetupVibeAcesso
pveum acl modify /vms --tokens 'root@pam!acesso' --roles SetupVibeAcesso
```

With `/vms`, this connection only gives permissions on the machines. A token of `root@pam` does not change `root@pam` itself or its tokens: Proxmox keeps that for someone signed in as `root@pam`.

### Limits of the access

Changing passwords, registering realms, requiring the second factor and replacing the secret of a token that exists stay in the Proxmox interface. Proxmox does not check that the machine of a path exists, so check the number before giving the permission.

## Firewall

Proxmox has a firewall of its own, which decides what comes in and goes out of each node and of each machine. `proxmox firewall` reads and changes it without opening its interface.

### The three levels

| Level | What it protects | How to choose it |
| --- | --- | --- |
| datacenter | every node, with the same rules, and keeps what the other levels use | without an option |
| node | only that node, with rules read before the ones of the datacenter | `--node pve1` |
| machine | only that VM or container, with its own rules and policies | `--guest 100` |

The firewall of the datacenter is the main switch: with it off, no rule is in effect at any level. With it on, each node and each machine still has its own switch. In a new Proxmox, the one of the node is on, and the ones of the datacenter and of the machines are off. The rules of the datacenter protect the nodes, not what reaches the machines.

### The words of the firewall

| Word | What it is |
| --- | --- |
| rule | says the direction (`in` or `out`), the action (`ACCEPT` accepts, `DROP` discards without telling, `REJECT` refuses and tells) and what it matches |
| order | Proxmox reads from top to bottom, and the first rule that matches decides |
| policy | what happens to what no rule decides. The default is `DROP` for input and `ACCEPT` for output. The node uses the ones of the datacenter |
| macro | a service with its ports ready, such as `SSH` or `HTTPS` |
| security group | rules under a name, used in many places: `web` |
| alias | a name for an address or a network |
| IP set | many addresses under a name, written with `+` in the rule: `+gerencia` |
| option `firewall` of the card | without it, the rules of the machine do not reach that network card |

A machine also has five options: `dhcp` lets it get an address, `ipfilter` and `macfilter` only let it send with its own IP and MAC addresses, `ndp` allows the IPv6 neighbor discovery, and `radv`, the IPv6 router announcement.

### The two protections

**Management covered.** SetupVibe and the interface of Proxmox use port 8006. If it closes, only the console of the server opens it again. So SetupVibe looks for an incoming rule, turned on, that surely accepts this port, in the datacenter or on the node:

- it comes before any rule that stops the port;
- it does not limit the interface, the destination or the source port;
- it has no source, or its source has the address SetupVibe comes from.

Proxmox accepts by itself ports 8006 and 22 from who is in the IP set `management` and in the local network of the node. SetupVibe does not count on it: who comes through Tailscale, for example, is in another network and is left out. Create the rule.

Without it, a change that may close the port is refused, with the command of the missing rule. This applies to turning the firewall on, to changing the input policy and to touching the rules, aliases and IP sets that hold the management. If you know what you are doing, go on with `--allow-lockout`, with the name of the connection typed in the TUI or with a switch in the web. The MCP only shows the plan: an agent that locks itself out cannot come back. On a local connection, which does not use the port, the refusal becomes a warning.

SetupVibe only knows its own address when the connection uses an IP of a network of this machine. Otherwise, a rule with a source shows as not covered. Check yourself that the network is right before using `--allow-lockout`.

**List that changed.** A rule has no name, only a position. If somebody inserts another one while you read, number 3 is no longer the same. `rule list --json` has the `digest`, a code of the whole list. Pass this code in `--expect`, and SetupVibe refuses the change when the list is another one. The TUI, the web and the agent do it for you.

### Turn the firewall of the datacenter on safely

This example opens the management to the network `10.0.0.0/24`. Replace it with the network SetupVibe comes from and keep the console of the node at hand.

```bash
setupvibe linux proxmox firewall ipset create gerencia --yes
setupvibe linux proxmox firewall ipset add gerencia 10.0.0.0/24 --yes
setupvibe linux proxmox firewall rule add --direction in --action ACCEPT --proto tcp --dport 8006 --source +gerencia --yes
setupvibe linux proxmox firewall rule add --direction in --action ACCEPT --macro SSH --source +gerencia --yes
setupvibe linux proxmox firewall show
```

The line `Port 8006` must say that the port is covered, and `Port 22` shows the same for SSH. If the reason shown is only that the address of SetupVibe is not known, check the network and add `--allow-lockout` when turning it on. Now turn it on:

```bash
setupvibe linux proxmox firewall options set --enable --dry-run
setupvibe linux proxmox firewall options set --enable --yes
```

### Open only port 443 of a machine

Create the group, put the rule in it and use the group in VM `100`:

```bash
setupvibe linux proxmox firewall group create web --yes
setupvibe linux proxmox firewall rule add --group web --direction in --action ACCEPT --proto tcp --dport 443 --yes
setupvibe linux proxmox firewall rule add --use-group web --guest 100 --yes
```

Now turn the firewall of the machine on. Its input policy comes into effect and closes the rest, including SSH: if you get in by it, first create the rule with `--macro SSH`.

```bash
setupvibe linux proxmox firewall options set --guest 100 --enable --yes
setupvibe linux proxmox firewall show --guest 100
setupvibe linux proxmox guest nic set 100 --nic net0 --firewall true --yes
```

`show` warns if the firewall of the datacenter is off and which cards do not have the option `firewall`. The last command is only needed for a card named in this warning. To open 443 in another machine, just use the same group in it.

### Lose the access and come back

Get into the console of the node, as root, and stop the firewall:

```bash
pve-firewall stop
```

The service puts the rules back when it starts. Before that, write `enable: 0` in the section `[OPTIONS]` of `/etc/pve/firewall/cluster.fw`, which turns the firewall off in the whole cluster. Run `pve-firewall start`, create the management rule and turn it on again.

### Privileges for the firewall

| Operation | Privilege | Path |
| --- | --- | --- |
| read the datacenter, the aliases and the IP sets, and the rules of a group | `Sys.Audit` | `/` |
| list the groups and the macros | none | – |
| change the datacenter, the groups, the aliases and the IP sets | `Sys.Modify` | `/` |
| read a node | `Sys.Audit` | `/nodes/<node>` |
| change a node | `Sys.Modify` | `/nodes/<node>` |
| read the log of a node | `Sys.Syslog` | `/nodes/<node>` |
| read a machine, with its aliases and IP sets | `VM.Audit` | `/vms/<vmid>` |
| change a machine, with its aliases and IP sets | `VM.Config.Network` | `/vms/<vmid>` |
| read the log of a machine | `VM.Console` | `/vms/<vmid>` |

To change, also give the privilege to read. The everyday role already reads the three levels and changes the firewall of the machines. `Sys.Modify` on `/` reaches more than the firewall, such as the network of the nodes, so prefer a token only for this, kept as another connection:

```bash
pveum role add SetupVibeFirewall --privs "Sys.Audit Sys.Modify Sys.Syslog VM.Audit VM.Config.Network VM.Console"
pveum user token add root@pam firewall
pveum acl modify / --tokens 'root@pam!firewall' --roles SetupVibeFirewall
```

Proxmox hides from the token the machines it may not see. To remove a group, an alias or an IP set, use a token that sees them all, or its use in a hidden machine does not show in the plan.

## Cluster and high availability

A cluster joins several Proxmox servers in a single configuration. Each server is a node. They share users, storages, jobs and firewall, and a machine can go from one node to another. The high availability uses the cluster to start a machine again on another node when its own fails.

```bash
setupvibe linux proxmox cluster status
setupvibe linux proxmox cluster options show
setupvibe linux proxmox ha resource list
```

### Quorum, votes and links

Each node has one vote. The cluster only takes changes with more than half of the votes present: that is the quorum. It keeps two separate parts of the network from changing different things at the same time.

| Nodes | Votes needed | How many can be missing |
| --- | --- | --- |
| 2 | 2 | 0 |
| 3 | 2 | 1 |
| 4 | 3 | 1 |
| 5 | 3 | 2 |

Without quorum, the configuration is read-only and the high availability stops. The readings of SetupVibe go on and carry a warning. A node without quorum that has machines of the high availability may restart by itself, so that they do not run in two places.

The nodes talk through corosync, and each network path between them is a link. The first one is `--link0`. A second one, on another network, takes over when the first fails: that is `--link1`. Corosync uses the UDP ports 5405 to 5412 and needs a network with low latency.

### What only root does

Proxmox only lets the user `root@pam` in person create a cluster, join one and remove a node. A token is always refused, even one of `root@pam`, and no privilege changes that.

| Operation | Local connection | Connection through a token | MCP |
| --- | --- | --- | --- |
| create a cluster | runs it, with the name typed | shows the `pvecm create` | refuses and shows the `pvecm create` |
| join a cluster | shows the `pvecm add` | shows the `pvecm add` | refuses and shows the `pvecm add` |
| remove a node | runs it, with the name typed | shows the `pvecm delnode` | refuses and shows the `pvecm delnode` |

SetupVibe never sends the entry. It asks for the `root` password of the other node, and `pvesh` only takes it as an argument, which every user of the machine can read. `pvecm add` asks for the password in the terminal. No screen, API route or tool has a field for it.

### Build a cluster of two servers

The example joins `pve1`, which already has machines, and `pve2`, just installed. Check first:

- The name and the address of both servers are the final ones, because they do not change after the cluster exists.
- The clocks are right, and both use the same major version of Proxmox VE.
- They reach each other on the UDP ports 5405 to 5412 and on the TCP ports 22 and 8006.
- `pve2` has no VM or container. If it does, back them up and remove them first: a node with machines does not join.

1. In the terminal of `pve1`, as root, register the node itself, see the plan and create the cluster:

   ```bash
   setupvibe server proxmox connection add pve1 --local
   setupvibe server proxmox cluster create lab --connection pve1 --link0 10.10.0.11 --dry-run
   setupvibe server proxmox cluster create lab --connection pve1 --link0 10.10.0.11
   ```

2. Read the data to join. The answer has the `pvecm add` ready, with the address and the fingerprint of `pve1`:

   ```bash
   setupvibe server proxmox cluster join-info --connection pve1
   ```

3. In the terminal of `pve2`, as root, run the `pvecm add` that was shown. It asks for the `root` password of `pve1`. The fingerprint below is only an example:

   ```bash
   pvecm add 10.10.0.11 --fingerprint AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB:AB --link0 10.10.0.12
   ```

   The configuration of `pve2`, with storages, users and tokens, is replaced by the one of the cluster. A connection through a token you had with it may stop working.

4. Back on `pve1`, check both nodes and the quorum:

   ```bash
   setupvibe server proxmox cluster status --connection pve1
   ```

With two nodes, both votes are needed. If one server turns off, the other keeps its machines on, but takes no changes until the first is back. To tolerate a missing one, use three nodes or add an external vote, the QDevice, in the terminal of Proxmox.

### Remove a node

Take the machines to another node or back them up, turn the server off and run, through a local connection on a node that stays:

```bash
setupvibe server proxmox cluster node remove pve2 --connection pve1 --dry-run
setupvibe server proxmox cluster node remove pve2 --connection pve1
```

SetupVibe refuses the node of the connection itself, a node that is online and a removal without enough votes. In a cluster of two nodes, turning one off already loses the quorum, and the removal only goes on in the terminal, with `pvecm expected 1` before the `pvecm delnode`. Never turn the removed node on again in the same network with the old installation. To use it again, reinstall Proxmox.

### Options of the datacenter

They apply to every node: keyboard, language, console, type and network of the migration, bandwidth limits, MAC prefix, address the notifications come from, proxy, what to do when a node is turned off, notes and tasks at the same time. `proxmox cluster options show` separates what was set from what is at the default, and an empty value goes back to the default:

```bash
setupvibe linux proxmox cluster options set --migration-network 10.10.0.0/24 --dry-run
setupvibe linux proxmox cluster options set --migration-network= --yes
```

The secure migration encrypts the memory of the machine on its way. With `--migration-type insecure` it goes in the open: use it only in a network of your own. The proxy does not take a user and a password, because everyone who reads the options would see them.

### How the high availability acts

Proxmox calls each watched machine a resource. It has a requested state, which you choose, and a present state, which Proxmox reports.

| Requested state | The machine | When its node fails |
| --- | --- | --- |
| `started` | stays on | is started on another node |
| `stopped` | is turned off | goes to another node, still off |
| `disabled` | is turned off | stays on the same node |
| `ignored` | stays as it is | nothing happens |

`--max-restart` tells how many times to try on the same node, and `--max-relocate`, on others. When the attempts run out, the present state becomes `error`, and the machine only leaves it when you ask for `disabled`, fix the cause and ask for `started` again.

For another node to start the machine, it has to reach its disks, on a shared storage. Proxmox recommends at least three nodes: in a cluster of two, one missing node loses the quorum, and the machine is not started again.

### Put a machine in the high availability

1. Check the quorum and see where the disks of VM 100 are:

   ```bash
   setupvibe linux proxmox cluster status
   setupvibe linux proxmox guest show 100
   ```

2. On Proxmox VE 8 or earlier, create a group if you have a preferred node:

   ```bash
   setupvibe linux proxmox ha group create principal --nodes pve1:2,pve2:1 --dry-run
   setupvibe linux proxmox ha group create principal --nodes pve1:2,pve2:1
   ```

3. See the plan and add the machine. Without a group, leave `--group` out:

   ```bash
   setupvibe linux proxmox ha resource add 100 --group principal --dry-run
   setupvibe linux proxmox ha resource add 100 --group principal
   ```

4. Follow it until the present state is the same as the requested one:

   ```bash
   setupvibe linux proxmox ha resource show 100
   ```

The default request is `started`: if the VM was off, it turns on. The plan warns about it.

### Groups of nodes

| Field | What it does |
| --- | --- |
| nodes | where the machines of the group should run |
| priority | the number after the colon; the highest is preferred |
| restricted | the machines only run on the nodes of the group, and stop when none is online |
| no failback | the machine stays where it is when the preferred node is back |

Proxmox VE 9 replaced the groups with affinity rules. There, `proxmox ha group list` says so, and the rules are in the Proxmox interface, in **Datacenter**, **HA**, **Affinity Rules**.

### Migrate or relocate

| Command | VM that is on | Container that is on |
| --- | --- | --- |
| `proxmox ha resource migrate` | moves without turning off | turns off and starts on the other node |
| `proxmox ha resource relocate` | turns off and starts on the other node | turns off and starts on the other node |

Both only put the request in the queue of the high availability, with no task to follow. Read the machine again with `proxmox ha resource show` to know when it is done. The target has to be online and, with a restricted group, inside it.

### Privileges for the cluster

| Operation | Privilege | Path |
| --- | --- | --- |
| read the cluster, the data to join and the high availability | `Sys.Audit` | `/` |
| read every option of the datacenter | `Sys.Audit` | `/` |
| change the options of the datacenter | `Sys.Modify` and `Sys.Audit` | `/` |
| add, change, take out, migrate and relocate machines, and change groups | `Sys.Console` and `Sys.Audit` | `/` |
| see the name and the state of the machines | `VM.Audit` | `/vms` |
| create a cluster, join one and remove a node | only `root@pam` in person | – |

Without `Sys.Audit`, Proxmox only gives part of the options of the datacenter and shows no error. The reading warns, and the change is refused.

`Sys.Console` on `/` also opens the shell of every node, and `Sys.Modify` changes the network and the firewall. Use a token only for this, kept as another connection:

```bash
pveum role add SetupVibeCluster --privs "Sys.Audit Sys.Modify Sys.Console VM.Audit"
pveum user token add root@pam cluster
pveum acl modify / --tokens 'root@pam!cluster' --roles SetupVibeCluster
```

## Console

The console takes you to a machine that does not answer over the network. There are two kinds:

- **Text:** opens in your terminal, from the CLI or the TUI.
- **Graphical:** opens in the browser, in the Proxmox interface, which asks for its own login. SetupVibe shows the address.

| Where | Text console | Address in the browser |
| --- | --- | --- |
| Container | yes | text console |
| VM with a serial port | yes | graphical console |
| VM without a serial port | no | graphical console |
| Node | shell of the node | shell of the node |

The machine must be running, and a template does not start. The node must be online.

```bash
setupvibe linux proxmox guest console 200
setupvibe linux proxmox node console pve1
setupvibe linux proxmox guest console 100 --link
```

The session takes the whole terminal. The key that leaves shows before it opens, and at the end the terminal goes back to normal:

| Connection | Key that leaves |
| --- | --- |
| API | `Ctrl+]` |
| Local, on a VM | `Ctrl+O` |
| Local, on a container | `Ctrl+A` and then `q`; with `cmode: shell`, `exit` |

Leaving the console does not log out the account you entered on the machine. Use `exit` first. When the machine closes the session or the network drops, the message is the same, because Proxmox does not say which of the two happened.

### Which version of Proxmox

| What you use | What it needs |
| --- | --- |
| Address, with `--link` | Proxmox VE 8 or newer |
| Session on a local connection | Proxmox VE 8 or newer |
| Session on a connection by token | An updated Proxmox VE 9, with `pve-manager` 9.0.13 and `libpve-access-control` 9.0.4 or newer |

Earlier versions refuse the session by token. On them, use `--link` or run SetupVibe on the node itself, with a local connection.

### Enter a container without an SSH key

The console of a container asks for a login, and SetupVibe sets no password. The CLI, the TUI and the web tell you so before you open it. Only a container with `cmode: shell` opens straight in a shell, without a login. On a container you just created, make the password first, from the node:

1. Open the shell of the node. With a token, it asks for a user and password of the node: use root.

   ```bash
   setupvibe linux proxmox node console pve1
   ```

2. On the node, enter the container and create the password of root. The first `exit` leaves the container, and the second, the node:

   ```bash
   pct enter 200
   passwd
   exit
   exit
   ```

3. If the session is still open, press `Ctrl+]`. Then open the console of the container and enter as root. If the screen is empty, press `Enter`:

   ```bash
   setupvibe linux proxmox guest console 200
   ```

Inside it, write your public key to `/root/.ssh/authorized_keys` to use SSH next time.

### Open the graphical console of a VM

Use this path to install a system or when the VM has no serial port:

1. Start the VM and ask for the address:

   ```bash
   setupvibe linux proxmox guest start 100 --yes
   setupvibe linux proxmox guest console 100 --link
   ```

2. Open in the browser the address on the `Address` line.
3. Enter with a Proxmox user. The token of SetupVibe does not work here.

On a local connection, the address uses the IP the cluster reports. If it reports none, open the Proxmox interface at the address you already use.

### Give a VM a text console

The text console goes through a serial port. In the terminal of the node, as root, create the port:

```bash
qm set 100 --serial0 socket
```

Inside the VM, add `console=ttyS0` to the kernel parameters. Then stop the VM and start it again: the port only shows after a full start.

### Why only in the terminal

A session belongs to a person in a terminal. The API, MCP and the web neither open a session nor send keys: they give the address and the command for you to run. Proxmox creates a ticket for each session, and whoever has it enters the machine. SetupVibe keeps it only in memory while the session lasts, and it does not show on the screen, in the logs or in the conversation with an agent.

### When the console does not open

| What happens | Cause | What to do |
| --- | --- | --- |
| Proxmox refuses the session by token | the version of the node is older than the one that accepts tokens | update the node, use `--link` or a local connection |
| the session exits with `lacks permission` | `VM.Console` is missing on the machine or `Sys.Console` on the node | give the privilege to the [token](#create-the-token-with-the-minimum-permission) |
| the VM has no text console | the serial port is missing | [create the port](#give-a-vm-a-text-console) or use `--link` |
| the screen is black or has no prompt | the prompt had already gone by, or the system does not write to the serial port | press `Enter`; if nothing shows, use `--link` |
| the shell of the node or the container asks for a login | the console enters through the login of the machine | use one of its accounts; on a new container, [create the password](#enter-a-container-without-an-ssh-key) |
| `The console needs an interactive terminal` | the input or the output is not a terminal, as in a script | run it in a terminal, use `ssh -t` or ask for `--link` |
| the machine is on another node | a local connection only reaches its own node | run it on the node of the machine or connect by token |
| `There is no address` | the local connection did not learn the IP of the node | open the Proxmox interface at the address you already use |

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

While off, the job is kept and does not run at its time. Deleting a job keeps the backups already made.

### Run a job now

Before a big change, you can make the backups of the job without waiting for its time:

```bash
setupvibe linux proxmox backup job run backup-1a2b3c4d-5e6f --dry-run
setupvibe linux proxmox backup job run backup-1a2b3c4d-5e6f --yes
setupvibe linux proxmox backup job run backup-1a2b3c4d-5e6f --node pve1 --yes
```

The plan shows the machines of each node and what is left out, such as the ones of an offline node. The nodes run one at a time. If one fails, the others run anyway, and the result tells what happened on each one. The schedule does not change, and a job that is off stays off.

The retention applies here too: the backups beyond it are deleted, except the protected ones. SetupVibe waits up to 14400 seconds per node. After that, the backup goes on in Proxmox.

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

A disk on shared storage does not have to be copied. If the VM has disks that only exist on the present node, the plan lists them, and `--with-local-disks` accepts the copy. `--target-storage` chooses where they go on the new node. A VM with a local CD image is refused until you take the image out with `proxmox guest media 100 --eject`.

Under the high availability of Proxmox, the task only asks for the move. The result says when the machine is still on the source node. For those machines, see also [Migrate or relocate](#migrate-or-relocate).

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

The files of the node need more: `image upload` and `snippet write` also use `mkdir`, `install`, `mv` and `rm`, `snippet show` uses `cat`, and the upload through the web or the API, `dd`. Allowing these programs through `sudo` is the same as giving root to the user. Prefer running the Server edition as root on the node or sending the images over a connection by token.

The console is the exception: it runs `qm` or `pct`, and `sudo` asks for the password in the terminal.

The web service uses the account that runs it. For local mode to work on the web and in MCP over HTTP, that account must be root or have the rule.

## Create the token with the minimum permission

An API token with its own permissions limits what SetupVibe can reach. Grant only the privileges of what you will use. The list comes from the [Proxmox documentation](https://pve.proxmox.com/pve-docs/chapter-pveum.html) and from the privileges its API checks in each request:

| Privilege | What it is for |
| --- | --- |
| `VM.Audit` | read the VMs, the containers and their configuration, history of use and firewall |
| `VM.PowerMgmt` | start, shut down, reboot, suspend, resume and stop |
| `Datastore.Audit` | read the storages, their definition, their use and its history, on `/storage` |
| `Sys.Audit` | read the state, the resources and the history of use of the nodes, their services, updates, certificates and tasks, the firewall of the datacenter and of the nodes and, on `/`, the cluster, the options of the datacenter and the high availability |
| `VM.Snapshot` | create and delete snapshots and go back to them |
| `VM.Snapshot.Rollback` | go back to a snapshot, for a token without `VM.Snapshot` |
| `VM.Clone` | clone a machine or a template |
| `VM.Backup` | make, list, restore and delete backups, change notes and protection and run a job |
| `VM.Console` | open the console of a machine in the terminal, on `/vms/<vmid>`, and read the log of its firewall |
| `Sys.Console` | open the shell of a node in the terminal, on `/nodes/<node>`, and change the high availability, on `/` |
| `VM.Migrate` | migrate a machine to another node |
| `VM.Allocate` | create the new machine of the clone, of the restore or of a disk image, convert into a template and remove machines |
| `VM.Config.Disk` | create machines, add, grow, move and remove disks, change the boot order and migrate a VM with `--target-storage` |
| `VM.Config.CDROM` | change the media in the CD drive of a VM and, with `VM.Config.Cloudinit`, add or remove the cloud-init drive |
| `VM.Config.Cloudinit` | change the cloud-init fields, choose the own files, make the image again and see the generated metadata when there is a stored password |
| `VM.Config.CPU` | create machines and change the cores |
| `VM.Config.Memory` | create machines and change the memory and the swap |
| `VM.Config.Network` | create machines, add, change and remove network cards and change the name of a container, and change the firewall of a machine |
| `VM.Config.HWType` | create VMs |
| `VM.Config.Options` | create machines and change the description, the automatic start and the name of a VM |
| `Datastore.AllocateSpace` | write, move and delete disks and write backups on the storage, and also list and delete backups and change notes and protection, import a disk image and use an own cloud-init file on a VM |
| `Sys.Modify` | change, apply and discard the network of a node, act on its services, read the list and the notes of packages again, change its DNS and time zone, create, change and delete backup jobs, and run one that has a bandwidth limit, disk priority or performance setting, and change the firewall, on `/` or on `/nodes/<node>`, and, on `/`, the options of the datacenter, initialize disks and create and remove pools |
| `Sys.Syslog` | read the system log and the log of the firewall of a node, on `/nodes/<node>` |
| `Sys.PowerMgmt` | restart and shut down a node, on `/nodes/<node>` |
| `Datastore.AllocateTemplate` | download and send ISOs, templates and disk images |
| `Datastore.Allocate` | create, change and remove storages, the ones of the pools too, on `/storage`, delete images, see and delete the cloud-init files, create and change jobs on their storage and run one that has its own retention |
| `Sys.AccessNetwork` | download an image by address, on the node that downloads |
| `Pool.Audit` | see the machines of a job by pool |
| `SDN.Use` | see the bridges and create, clone or restore a machine with a network card, and change its cards, from Proxmox VE 8 on |

In the Proxmox shell, create a role with the privileges of the daily actions, create the token and give it the role:

```bash
pveum role add SetupVibe --privs "VM.Audit VM.PowerMgmt VM.Snapshot VM.Snapshot.Rollback VM.Clone VM.Allocate VM.Backup VM.Migrate VM.Config.Disk VM.Config.CDROM VM.Config.Cloudinit VM.Config.CPU VM.Config.Memory VM.Config.Network VM.Config.HWType VM.Config.Options Datastore.Audit Datastore.AllocateSpace Datastore.AllocateTemplate Sys.Audit SDN.Use"
pveum user token add root@pam setupvibe
pveum acl modify / --tokens 'root@pam!setupvibe' --roles SetupVibe
```

The second command shows the secret only once. Copy it right away. To only read, keep just `VM.Audit`, `Datastore.Audit` and `Sys.Audit`. To read and control the power, add `VM.PowerMgmt`. On Proxmox VE 7, take `SDN.Use` out of the command, because the privilege does not exist there.

With this role, the token already downloads templates from the catalog. It also sends files and creates templates. To download by address, delete images and see or delete the cloud-init files, add:

```bash
pveum role modify SetupVibe --append 1 --privs "Datastore.Allocate Sys.AccessNetwork"
```

Instead of `Sys.AccessNetwork`, Proxmox accepts `Sys.Audit` and `Sys.Modify` on `/`. `Datastore.Allocate` on `/` also allows changing the configuration of the storage: if you prefer, give this privilege only on `/storage/<name>`, with a separate role.

To create, change and remove storages, Proxmox checks `Datastore.Allocate` on `/storage`. A role given only on `/storage/<name>` is not enough. The built-in role `PVEDatastoreAdmin` has every `Datastore.*` privilege:

```bash
pveum acl modify /storage --tokens 'root@pam!setupvibe' --roles PVEDatastoreAdmin
```

SetupVibe also uses `Sys.Audit`, for the nodes and the backup jobs, and `VM.Audit`, to know which machines have a disk in the storage. The `SetupVibe` role already has both. Without `VM.Audit` on `/vms`, SetupVibe does not remove a storage that has disks and asks for `--force` to turn it off, because it cannot tell which machines use them. To only read, `PVEAuditor` is enough, but the counts of disks and backups of `proxmox storage show` can come lower, because Proxmox hides the volumes the token may not use.

To open the console of the machines in the terminal, add `VM.Console`. The address of `--link` does not need it:

```bash
pveum role modify SetupVibe --append 1 --privs "VM.Console"
```

The shell of the node needs `Sys.Console`. Give this privilege only on the node you will open, with a separate role. The role given on a path replaces, for that path, the one that comes from `/`, so repeat the `Sys.*` privileges of the main role, such as `Sys.Audit`:

```bash
pveum role add SetupVibeShell --privs "Sys.Audit Sys.Console"
pveum acl modify /nodes/pve1 --tokens 'root@pam!setupvibe' --roles SetupVibeShell
```

To see the network of a node, `Sys.Audit` is enough, plus, from Proxmox VE 8 on, `SDN.Use` or `SDN.Audit` on `/sdn/zones/localnetwork`, which the role above already has. To create, change, remove, apply and discard, the token needs `Sys.Modify` on the node. Give this privilege only there, with a separate role:

```bash
pveum role add SetupVibeRede --privs "Sys.Audit Sys.Modify"
pveum acl modify /nodes/pve1 --tokens 'root@pam!setupvibe' --roles SetupVibeRede
```

To also use the shell of the same node, add `Sys.Console` to this role instead of creating another. To take care of the whole node, see the role in [Privileges for the node](#privileges-for-the-node).

A privileged container also needs `Sys.Modify` on `/`. With `--privileged` and `--nesting` together, Proxmox refuses any token: only `root@pam` itself can, as in local mode.

To read the jobs, `Sys.Audit` is enough. To run one without its own retention, the role above is enough. To create, change and delete them, and to run the ones with a retention, add the missing privileges:

```bash
pveum role modify SetupVibe --append 1 --privs "Sys.Modify Datastore.Allocate Pool.Audit"
```

Grant these privileges only if you will use the jobs. Given on `/`, `Sys.Modify` allows changing the configuration of the nodes, and `Datastore.Allocate`, the one of the storage.

Without `Datastore.Allocate`, the list of cloud-init files also comes empty, with no error.

A token without `VM.Backup` or without `Datastore.AllocateSpace` gets an empty list of backups, because Proxmox hides what the token cannot see and returns no error. If the backups exist and do not show, check these two privileges.

In the Proxmox interface, the path is **Datacenter**, **Permissions**, **API Tokens**, **Add**. The built-in roles `PVEAuditor` and `PVEVMUser`, suggested on the SetupVibe screens, also work, but `PVEVMUser` allows more than power control and does not cover creation, resources, disks, boot order, snapshots, clone, restore, migration or removal. For those actions, use `PVEVMAdmin`. Creation, adding, growing, moving and deleting disks, backups, running a job, clone and migration with `--target-storage` also need `PVEDatastoreUser`. Creation, clone, restore and changing network cards need `PVESDNUser` as well, from Proxmox VE 8 on. Downloading a template from the catalog, deleting images, running a job with its own retention and creating, changing or removing storages need `PVEDatastoreAdmin`. The console of a machine fits in `PVEVMUser` or `PVEVMAdmin`, and the shell of a node, in `PVESysAdmin`, which on `/` also changes the high availability. Changing the CD media fits in `PVEVMUser`, with `PVEAuditor` to read the ISOs. The cloud-init, with its drive, fits in the same two roles. To download by address, only `Administrator` has `Sys.AccessNetwork`: use your own role. To read the jobs and the network of a node, `PVEAuditor` is enough. To change them, the only built-in role with `Sys.Modify` is `Administrator`, which allows everything: prefer your own role.

This first connection is made with `pveum` or in the Proxmox interface, because SetupVibe has no way in yet. After it, create the tokens of the other tools with [`proxmox access`](#access).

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

## The state of each server

Each server has one state only, the same in the CLI, the API, the MCP, the TUI and the web: **connected**, **no permission** or **no answer**. SetupVibe reads the permissions of the token itself (`GET /access/permissions`) and says "no VM" only when the token can see the machines.

Without permission, the screen and `proxmox connection test` carry the path in the Proxmox panel and the command, with the token ID filled in, to give it a role on `/`:

```bash
pveum acl modify / --tokens 'panel@pve!setupvibe' --roles PVEAuditor
```

| Role | What it lets you do | What is left out |
| --- | --- | --- |
| `PVEAuditor` | view servers, VMs, containers, storages and backups | any change |
| `PVEAdmin` | view and manage the machines, disks, backups and storages | shutting down or rebooting the node (`Sys.PowerMgmt`), changing its network, DNS and services (`Sys.Modify`), creating login realms (`Realm.Allocate`) and granting permissions (`Permissions.Modify`) |

A token with privilege separation only has what it got itself; without separation, it has what its owner user has, and the fix goes to the user (`--users`). When the user lacks the role too, both lines show. Without permission to create, **New VM** and **New container** disappear. The token ID is not a secret; the value never shows.

### This machine

When SetupVibe runs on a VM of the Proxmox itself, it recognizes it by the MAC of its cards (the VM configuration against the cards of this machine, with no extra privilege), never by the name. It carries **This machine** in the list, on the VM page, in the CLI, the API, the MCP and the TUI.

Shutting it down, stopping, rebooting, suspending, rolling back a snapshot while it runs and migrating with a restart ask for its name typed (`--this-machine <name>` in the CLI), because the panel goes down and, once off, it only comes back from Proxmox. Groups, the actions on the VMs of a node and the MCP refuse. Shutting down or rebooting the node it runs on (`proxmox node shutdown` and `reboot`) is refused too, and so is the high availability that turns it off: the state `stopped` or `disabled`, `relocate`, and `migrate` of a container. Do those from Proxmox itself. When the configuration of a running VM cannot be read, there is no way to know whether it is this machine: the action stops with the read error, and a group leaves that VM out. Starting the other machines stays the same.

## Where the secret is kept

- The token secret stays in the encrypted vault, `~/.setupvibe/credentials.json`, under the name `proxmox.<name>`.
- The address, the token ID and the date of the last test stay in `~/.setupvibe/service.db`, without the secret.
- The CLI, the TUI, the web, the API and MCP never return the secret.
- `proxmox connection edit` changes the address, the token or the certificate check without losing the name, the history and the routes. The new data is tested before saving, and an empty secret keeps the stored one. When the certificate expires, the message says it expired.
- `proxmox connection remove` deletes the connection and the secret. Proxmox and its machines stay untouched, and the token still exists there until you delete it.

Adding a server with its secret through the API requires a web session. The API key reads the data and requests actions, but does not save a token. In MCP, the secret never goes through the call.

## TLS certificate

Proxmox creates its own certificate, which SetupVibe refuses by default. There are two ways out:

- **Install a valid certificate** in Proxmox, the recommended path.
- **Accept it unverified**, with `--insecure` when adding the server. The connection keeps this choice and shows a small notice. When a real read with the check on passes, the notice says the certificate is already valid and offers **Turn checking on**, which uses the same path as `proxmox connection edit` and tests before saving.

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

In the TUI, open the module with `tui --tab proxmox`. On the web, the address is `/proxmox`: one card per server, with the VMs and containers right under it. The page of each server gathers the sections in five groups, **Machines**, **Storage**, **Backups**, **Network** and **Advanced**, at the usual addresses (`/proxmox/home/storage`, `/proxmox/home/backups`, `/proxmox/home/network` and `/proxmox/home/access`).

## What comes later

Importing OVA and OVF files, installing the updates of a node, changing its repositories, registering the subscription, sending certificates and using ACME, editing the hosts file, turning a node on over the network, setting external metric servers, getting alerts of use, exporting and comparing periods of the history, replacing a disk of a pool, growing a pool, using dRAID, cache and log of ZFS, starting a scrub and SMART tests, creating Ceph and iSCSI storages, changing Open vSwitch and SDN networks and their firewall, using the `nftables` firewall, changing the fine settings of the firewall of a node, following its log live, changing passwords of users, registering realms, changing the affinity rules of the high availability, adding a QDevice, replicating disks between nodes, building Ceph, turning a node back into a server on its own without reinstalling and having the console inside the web interface are left for future versions. Until then, use the Proxmox interface for these tasks.

## Where to go next

- See every command and option in the [commands index](../commands/README.md#proxmox).
- Read about the vault in [Configuration](configuration.md).
- See the service and MCP in [Web service and MCP](web-service-and-mcp.md).

Back to [Concepts](README.md) or to the [documentation home](../README.md).
