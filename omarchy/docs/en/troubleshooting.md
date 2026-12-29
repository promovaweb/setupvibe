# Troubleshooting

`{{bin}} doctor` is the first command in any failure: it checks the runtime, the
`init`, the items, the PATH, the shell block, the Windows state and the
SetupVibe 1 leftovers, and shows the command that fixes each finding. The
sections below cover the situations the code handles, with the symptom, the
cause, the command and the exit code involved.

| Symptom | Go to |
| --- | --- |
| `sudo asks for a password` or nothing happens without a terminal | [Sudo without a password](#sudo-without-a-password) |
| `Another SetupVibe run is in progress` | [Another run in progress](#another-run-in-progress) |
| a download fails behind a proxy or a corporate CA | [Proxy and CA](#proxy-and-ca) |
| `github.com unreachable` or the clock is off | [Network and clock](#network-and-clock) |
| `10 GB needed` or `5 GB needed` | [Disk](#disk) |
| a tool with status `other` and a different version | [Tool from another manager](#tool-from-another-manager) |
| an item passes its check but the command is not found by name, or finding `omarchy-path-<id>` | [Command outside PATH](#command-outside-path) |
| `php-build-deps` fails its check on Omarchy | [php-build-deps check](#php-build-deps-check) |
| `N of M steps failed` | [Partial failure](#partial-failure) |
| `SetupVibe 1 found` | [SetupVibe 1 on the machine](#setupvibe-1-on-omarchy) |
| `! Restart needed` at the end of `auto` | [Pending restart](#pending-restart) |
| `containers publish ports on every interface` | [Container published on every interface](#container-published-on-every-interface) |
| `aliases not defined because a command has the same name` | [Aliases that were not created](#aliases-that-were-not-created) |
| `settings.json does not contain valid JSON` | [Invalid settings.json](#invalid-settingsjson) |
| `Run: <bin> upgrade` when reading a state file | [Newer state version](#newer-state-version) |
| MCP tool with `isError: true` | [MCP tool returns isError](#mcp-tool-returns-iserror) |
| a command in a pipe prints the help and exits with 2 | [No terminal](#no-terminal) |
| `Wrong PIN.`, HTTP 429 or HTTP 423 on the service sign-in | [Forgotten service PIN or locked entry](#forgotten-service-pin-or-locked-entry) |
| the first screen of the service asks for a setup code | [Service setup code](#service-setup-code) |
| `refused the API token`, `is not trusted` or `cannot run pvesh as root` in `proxmox` | [Proxmox server refused](#proxmox-server-refused) |
| `has no permission to see what is there` in `proxmox`, or a server `! no permission` | [Server connected without permission](#server-connected-without-permission) |
| `is the VM where SetupVibe runs` in `proxmox` | [Action refused on this machine](#action-refused-on-this-machine) |
| `snapshot feature is not available` in `proxmox` | [Snapshot refused by the storage](#snapshot-refused-by-the-storage) |
| `The clone did not finish` in `proxmox` | [Clone that exceeds the time](#clone-that-exceeds-the-time) |
| `shut it down before removing it` in `proxmox` | [Removal refused with the machine running](#removal-refused-with-the-machine-running) |
| `The Proxmox task failed: job errors` in `proxmox backup create` | [Backup refused by the storage](#backup-refused-by-the-storage) |
| `exists on more than one node` in `proxmox backup` | [Backup with the same volume on two nodes](#backup-with-the-same-volume-on-two-nodes) |
| `The backup did not finish` or `The restore did not finish` in `proxmox` | [Backup or restore that exceeds the time](#backup-or-restore-that-exceeds-the-time) |
| `invalid calendar event` in `proxmox backup job` | [Job schedule refused](#job-schedule-refused) |
| a `proxmox` backup job does not make the backup | [Backup job that does not run](#backup-job-that-does-not-run) |
| a `proxmox` backup is gone, or the old ones pile up | [Backup deleted or kept by the retention](#backup-deleted-or-kept-by-the-retention) |
| `proxmox backup uncovered` does not show a machine without backup | [Machine without backup outside the list](#machine-without-backup-outside-the-list) |
| `has local disks`, `has the local CD` or `has one node only` in `proxmox guest migrate` | [Migration refused](#migration-refused) |
| `There is no ISO` or `There is no template` in `proxmox`, or an empty list of images | [ISO or template that does not show](#iso-or-template-that-does-not-show) |
| `does not take` in `proxmox vm create` or `ct create` | [Storage that does not take the disk](#storage-that-does-not-take-the-disk) |
| `is already in use` in `proxmox` | [Machine ID in use](#machine-id-in-use) |
| `No bridge` in `proxmox`, or an empty list of bridges | [Unknown bridge on the node](#unknown-bridge-on-the-node) |
| `The creation did not finish` in `proxmox` | [Creation that fails or exceeds the time](#creation-that-fails-or-exceeds-the-time) |
| a new `proxmox` container takes no login | [Container without a public key](#container-without-a-public-key) |
| new cores or memory from `proxmox guest set` do not show in the machine | [Cores or memory that do not change](#cores-or-memory-that-do-not-change) |
| the disk of `proxmox guest resize` grew, but the VM has no more space | [Grown disk without new space in the VM](#grown-disk-without-new-space-in-the-vm) |
| `The catalog of node ... is empty` in `proxmox image catalog` | [Empty template catalog](#empty-template-catalog) |
| `The download did not finish` or `The Proxmox task failed` in `proxmox image download` | [Image download that fails or exceeds the time](#image-download-that-fails-or-exceeds-the-time) |
| `already exists on node` in `proxmox image download` or `upload` | [Image that already exists on the node](#image-that-already-exists-on-the-node) |
| `does not take` in `proxmox image download` or `upload` | [Storage that does not take the image](#storage-that-does-not-take-the-image) |
| a VM does not start after `proxmox image remove` | [Image in use by a VM](#image-in-use-by-a-vm) |
| `is the boot disk of`, `is a CD drive` or `is the main disk` in `proxmox guest disk remove` | [Disk that cannot be removed](#disk-that-cannot-be-removed) |
| a disk removed by `proxmox guest disk remove` still takes up space | [Volume kept as an unused disk](#volume-kept-as-an-unused-disk) |
| a new disk of `proxmox guest disk` does not show in the machine, or `it does not show as an unused disk` | [Disk or card that only applies after a restart](#disk-or-card-that-only-applies-after-a-restart) |
| a machine loses access after `proxmox guest nic` | [Machine without network after changing the card](#machine-without-network-after-changing-the-card) |
| `There is no ISO` in `proxmox guest media` | [ISO that is on another node](#iso-that-is-on-another-node) |
| a VM goes back to the installer after the system was installed | [VM that goes back to the installer](#vm-that-goes-back-to-the-installer) |
| the new order of `proxmox guest boot` does not apply | [Boot order that does not apply yet](#boot-order-that-does-not-apply-yet) |
| `does not take`, `is already on` or `container that is on` in `proxmox guest disk move`, or a refusal by snapshot or protection | [Disk that does not change storage](#disk-that-does-not-change-storage) |
| a disk moved by `proxmox guest disk move` still takes up space on the source | [Old volume of a moved disk](#old-volume-of-a-moved-disk) |
| `The backup job ... failed on` in `proxmox backup job run` | [Job that failed on one node](#job-that-failed-on-one-node) |
| `The backup did not finish` in `proxmox backup job run` | [Job that exceeds the time](#job-that-exceeds-the-time) |
| the VM starts, but refuses the key saved with `proxmox guest cloudinit set` | [VM that does not take the public key](#vm-that-does-not-take-the-public-key) |
| the cloud-init changed, but the VM keeps the old values | [Cloud-init change that did not arrive](#cloud-init-change-that-did-not-arrive) |
| `The configuration was saved, but the image was not regenerated` in `proxmox guest cloudinit set` | [Cloud-init image that was not made again](#cloud-init-image-that-was-not-made-again) |
| a VM with cloud-init starts without a network address | [VM without a network address](#vm-without-a-network-address) |
| `the size of the network goes from 8 to 32` in `proxmox guest cloudinit set` | [Cloud-init address refused](#cloud-init-address-refused) |
| the drive of `proxmox guest cloudinit drive` does not show in the VM or does not leave it | [Cloud-init drive that does not show or does not leave](#cloud-init-drive-that-does-not-show-or-does-not-leave) |
| the text of `proxmox guest cloudinit dump` does not match what the VM received | [Generated configuration different from the VM](#generated-configuration-different-from-the-vm) |
| `Older versions of Proxmox VE refuse a console opened with an API token` in `proxmox` | [Console session refused](#console-session-refused) |
| `has no text console` in `proxmox guest console` | [VM without a text console](#vm-without-a-text-console) |
| the console of `proxmox` opens black or without a prompt | [Black console or no prompt](#black-console-or-no-prompt) |
| the console of `proxmox` asks for a login you do not have | [Console that asks for a login](#console-that-asks-for-a-login) |
| `The console needs an interactive terminal` in `proxmox` | [Console without a terminal](#console-without-a-terminal) |
| `only opens the consoles of` or `needs a connection through the API` in `proxmox` | [Console on another node](#console-on-another-node) |
| `There is no address` with `--link` in `proxmox` | [Console without an address](#console-without-an-address) |
| the network of the node did not change after `proxmox network create`, `set` or `remove` | [Network change that did not take effect](#network-change-that-did-not-take-effect) |
| `you need ifupdown2` in `proxmox network apply` | [Node without ifupdown2](#node-without-ifupdown2) |
| `changed since the plan` or `no longer the ones shown` in `proxmox network` | [Pending changes that differ from the plan](#pending-changes-that-differ-from-the-plan) |
| `Pass --allow-management to go on` or `is not removed: node` in `proxmox network` | [Change that touches the management](#change-that-touches-the-management) |
| `gets its IPv4 address by DHCP` in `proxmox network set` | [Interface on DHCP](#interface-on-dhcp) |
| `cannot be read through this connection` in `proxmox network` | [Unknown pending changes on a local connection](#unknown-pending-changes-on-a-local-connection) |
| a bridge of the node does not show in `proxmox network list` | [Bridge that does not show in the network](#bridge-that-does-not-show-in-the-network) |
| `is already in` or `already has the gateway` in `proxmox network` | [Port or gateway already in use](#port-or-gateway-already-in-use) |
| `proxmox network create`, `set`, `remove`, `apply` or `revert` exits with `7` | [Token that cannot change the network](#token-that-cannot-change-the-network) |
| `inactive` in `proxmox storage list` or `show` | [Inactive storage](#inactive-storage) |
| `does not take a password` or `needs the password` in `proxmox storage` | [Storage password out of place](#storage-password-out-of-place) |
| `This connection is local` in `proxmox storage` | [Password refused on a local connection](#password-refused-on-a-local-connection) |
| `never goes through this tool` in `proxmox_storage_action` | [Proxmox Backup Server refused by MCP](#proxmox-backup-server-refused-by-mcp) |
| `Invalid --fingerprint` in `proxmox storage` | [Invalid fingerprint](#invalid-fingerprint) |
| `does not change` in `proxmox storage set` | [Storage field that does not change](#storage-field-that-does-not-change) |
| `these machines have disks in it` or `pass --force` in `proxmox storage` | [Storage with disks of machines](#storage-with-disks-of-machines) |
| `does not take` in `proxmox storage create` or `set` | [Content the storage does not take](#content-the-storage-does-not-take) |
| `proxmox storage create`, `set` or `remove` exits with `7`, or the list comes incomplete | [Token that cannot change the storages](#token-that-cannot-change-the-storages) |
| `does not take the change of a password` in `proxmox access user set` | [Proxmox user password that does not change](#proxmox-user-password-that-does-not-change) |
| `does not keep the password in Proxmox`, `The password must have` or `pvesh only takes the password as an argument` in `proxmox access user create` | [Proxmox user that is not created with a password](#proxmox-user-that-is-not-created-with-a-password) |
| `A new token has a secret` in a tool, or `An operation does not create a token` in the API | [Token the agent does not create](#token-the-agent-does-not-create) |
| the secret of a Proxmox token is lost | [Lost token secret](#lost-token-secret) |
| a new Proxmox token sees and does nothing | [New token that can do nothing](#new-token-that-can-do-nothing) |
| `pass --allow-self`, `of this connection: it is not removed` or `it is never` in `proxmox access` | [Change to the access of the connection itself](#change-to-the-access-of-the-connection-itself) |
| `comes with Proxmox` in `proxmox access role` | [Proxmox role that does not change](#proxmox-role-that-does-not-change) |
| `it is in use on` or `does not see every permission` in `proxmox access role remove` | [Role in use](#role-in-use) |
| `These may not be all` in `proxmox access` | [Access list that is not complete](#access-list-that-is-not-complete) |
| changing `root@pam` or one of its tokens exits with `7` | [root@pam that a token does not change](#rootpam-that-a-token-does-not-change) |
| `proxmox access` exits with `7` when it changes something | [Token that cannot change the access](#token-that-cannot-change-the-access) |
| `may become unreachable` or `pass --allow-lockout` in `proxmox firewall` | [Firewall that does not turn on without a management rule](#firewall-that-does-not-turn-on-without-a-management-rule) |
| a rule of `proxmox firewall` is not in effect | [Firewall rule that is not in effect](#firewall-rule-that-is-not-in-effect) |
| `changed since they were read` or `detected modified configuration` in `proxmox firewall` | [List of rules that changed](#list-of-rules-that-changed) |
| `needs --proto`, `has no ports` or `already define in macro` in `proxmox firewall rule` | [Port or macro the rule does not take](#port-or-macro-the-rule-does-not-take) |
| `is in use:` or `could not be read, and may use it` in `proxmox firewall` | [Group, alias or IP set in use](#group-alias-or-ip-set-in-use) |
| `To remove it with them, pass --force` in `proxmox firewall ipset remove` | [IP set with entries](#ip-set-with-entries) |
| `a node has no policy of its own` in `proxmox firewall options set` | [Node without policies of its own](#node-without-policies-of-its-own) |
| `this tool never runs it` in `proxmox_firewall_action` | [Firewall change refused by the MCP](#firewall-change-refused-by-the-mcp) |
| the server no longer answers after changing `proxmox firewall` | [I lost the access after changing the firewall](#i-lost-the-access-after-changing-the-firewall) |
| `proxmox firewall` exits with `7` | [Token that does not reach the firewall](#token-that-does-not-reach-the-firewall) |
| `Proxmox lets only root@pam itself` in `proxmox cluster create` or `node remove` | [Cluster a token does not create or change](#cluster-a-token-does-not-create-or-change) |
| `proxmox cluster join` always ends with `2` and a `pvecm add` | [Entry in a cluster that is not sent](#entry-in-a-cluster-that-is-not-sent) |
| `The cluster has no quorum` in `proxmox cluster status` or `ha status` | [Cluster without quorum](#cluster-without-quorum) |
| `is online: turn it off first`, `is the node of this connection` or `would have no quorum` in `proxmox cluster node remove` | [Node that does not leave the cluster](#node-that-does-not-leave-the-cluster) |
| `no longer has groups in the high availability` in `proxmox ha` | [Groups the server no longer has](#groups-the-server-no-longer-has) |
| `error` as the present state in `proxmox ha resource list` | [Machine in error in the high availability](#machine-in-error-in-the-high-availability) |
| the machine turned off after a `proxmox ha resource set` or `relocate` | [Machine the high availability turned off](#machine-the-high-availability-turned-off) |
| `Take them out of it first` in `proxmox ha group remove` | [Group of the high availability in use](#group-of-the-high-availability-in-use) |
| `which is restricted to its nodes` in `proxmox ha resource migrate` or `relocate` | [Target outside the restricted group](#target-outside-the-restricted-group) |
| `Proxmox only gave some of the options` in `proxmox cluster options` | [Incomplete options of the datacenter](#incomplete-options-of-the-datacenter) |
| `This tool creates no cluster`, `joins no cluster` or `removes no node` in `proxmox_cluster_action` | [Cluster change refused by the MCP](#cluster-change-refused-by-the-mcp) |
| `proxmox cluster` or `proxmox ha` exits with `7` | [Token that does not reach the cluster](#token-that-does-not-reach-the-cluster) |
| `There is not enough free space` in `proxmox image upload` | [Upload that does not fit in the storage](#upload-that-does-not-fit-in-the-storage) |
| `was created, but is not a template` in `proxmox image template` | [Template that stopped midway](#template-that-stopped-midway) |
| `proxmox snippet list` comes empty with a token | [Cloud-init files that do not show](#cloud-init-files-that-do-not-show) |
| `The API of Proxmox does not take snippets` or `does not give the content` in `proxmox snippet` | [Cloud-init content the API does not give](#cloud-init-content-the-api-does-not-give) |
| the VM ignores the user and the keys of `proxmox guest cloudinit set` | [User and keys replaced by an own file](#user-and-keys-replaced-by-an-own-file) |
| `is in use by` in `proxmox snippet remove` | [Cloud-init file in use](#cloud-init-file-in-use) |
| `which the files of the node need` on a local connection | [Local connection without permission for the files](#local-connection-without-permission-for-the-files) |
| `Replacing a file that exists` in `proxmox_files_action` | [File replacement refused by the MCP](#file-replacement-refused-by-the-mcp) |
| `is in use` or `is a disk of the system` in `proxmox disk` | [Physical disk in use](#physical-disk-in-use) |
| `Proxmox lets only root@pam itself wipe a disk` in `proxmox disk wipe` | [Disk wipe refused with a token](#disk-wipe-refused-with-a-token) |
| `is not the disk of the plan` or `changed after the plan` in `proxmox disk` | [Disk other than the one of the plan](#disk-other-than-the-one-of-the-plan) |
| `does not report a serial number` in `proxmox disk` | [Disk without a serial number](#disk-without-a-serial-number) |
| `The name is already in use` or `ZFS keeps the names` in `proxmox disk pool create` | [Pool name refused](#pool-name-refused) |
| `these machines have disks in it` in `proxmox disk pool remove` | [Pool with disks of machines](#pool-with-disks-of-machines) |
| `does not see every storage` or `Give the token VM.Audit` in `proxmox disk pool remove` | [Pool removal without permission to see everything](#pool-removal-without-permission-to-see-everything) |
| `SMART took too long` in `proxmox disk list` | [Disk without health and wear](#disk-without-health-and-wear) |
| `This tool erases no data` in `proxmox_disks_action` | [Wipe or removal refused by the MCP](#wipe-or-removal-refused-by-the-mcp) |
| `SetupVibe never stops` or `pass --allow-essential` in `proxmox node service` | [Essential service of the node](#essential-service-of-the-node) |
| `its task could not be followed` in `proxmox node service` | [Service restart without a result](#service-restart-without-a-result) |
| `An enterprise repository is on without an active subscription` in `proxmox node update refresh` | [List of packages that does not refresh](#list-of-packages-that-does-not-refresh) |
| `the cluster would be without quorum` in `proxmox node power` | [Power of the node refused by the quorum](#power-of-the-node-refused-by-the-quorum) |
| `To go on, pass --confirm-name` in `proxmox node power` | [Power of the node without the typed name](#power-of-the-node-without-the-typed-name) |
| `Restart` says `yes, for the kernel` in `proxmox node show` | [Pending restart that does not go away](#pending-restart-that-does-not-go-away) |
| `Only the last 5000 lines` or `No line to show` in `proxmox node log` | [Logs of the node without the lines of a service](#logs-of-the-node-without-the-lines-of-a-service) |
| `This needs the privilege` in `proxmox node` | [Administration of the node without permission](#administration-of-the-node-without-permission) |
| `This tool does not restart or turn off a node` in `proxmox_node_action` | [Node action refused by the MCP](#node-action-refused-by-the-mcp) |
| `There is no data in the period` in `proxmox metrics` | [History of use without data](#history-of-use-without-data) |
| `not enough history` in `proxmox metrics forecast` | [Forecast without a number](#forecast-without-a-number) |
| `left out` or `Only the first 200` in `proxmox metrics top` | [Guests missing from the top consumers](#guests-missing-from-the-top-consumers) |
| `Each node has its own` in `proxmox metrics storage` | [Storage with the same name on more than one node](#storage-with-the-same-name-on-more-than-one-node) |
| `This needs the privilege` in `proxmox metrics` | [History of use without permission](#history-of-use-without-permission) |
| `Ansible is not installed` | [Ansible that is not installed](#ansible-that-is-not-installed) |
| `has no key in the vault` or `does not open` in `ansible` | [Ansible key missing or wrong](#ansible-key-missing-or-wrong) |
| `refused`, `down` or `failed` in `ansible ping` | [Ansible machine that does not answer](#ansible-machine-that-does-not-answer) |
| `is not the known one`, `is not known yet` or `! refused` in `machines` | [Machine with a changed SSH identity](#machine-with-a-changed-ssh-identity) |

## Sudo without a password

**Symptom.** `auto` stops with `sudo asks for a password. auto needs
passwordless sudo` even in a terminal. `init`, `migrate` and `shell apply` stop
with `sudo asks for a password and there is no terminal to type it` when there
is no terminal to type the password.

**Cause.** Every privileged step runs with `sudo -n`. `auto` requires the
passwordless rule from the start and never opens a prompt. `init`, `migrate` and
`shell apply` ask for the password once in a terminal and continue with the
cached credentials; without a terminal, they stop before changing the machine.

**Command.** Create the SetupVibe rule for the working user. In a terminal,
`sudo -v` first keeps the credential cached, and the `sudo -n` of the next run
passes:

```bash
{{bin}} user nopasswd deploy
sudo -v && {{bin}} auto --user deploy
{{bin}} auto --user deploy --keep-nopasswd
```

To remove the rule later:

```bash
{{bin}} user nopasswd deploy --remove
```

**Exit code.** 13 (`SUDO_PASSWORD`). `auto --keep-nopasswd` keeps the temporary
rule it created itself.

## Another run in progress

**Symptom.** `✗ Another SetupVibe run is in progress.`

**Cause.** `auto` writes its PID to `~/.setupvibe/run.lock`, and only one run
changes the machine at a time. A lock from a process that no longer exists is
taken over automatically; a lock from a live process refuses the second run.

**Command.** Check the PID and wait, or remove the lock when the owner is gone:

```bash
cat ~/.setupvibe/run.lock
ps -p "$(cat ~/.setupvibe/run.lock)"
rm ~/.setupvibe/run.lock
```

**Exit code.** 30 (`LOCKED`).

## Proxy and CA

**Symptom.** A download, `apt`, `mise`, `npm` or `pip` fails with a TLS or
certificate error, and the same address opens in the browser.

**Cause.** The corporate network requires a proxy, its own CA or both. The
binary passes `HTTPS_PROXY`, `HTTP_PROXY`, `NO_PROXY` and `ALL_PROXY` to the
commands, including those that run with `sudo`, and exports `SETUPVIBE_CA_FILE`
to Node, Bun, curl, Git, Python and pip.

**Command.** Pass the CA and the proxy in the run, or store both in
`~/.setupvibe/config.json` to apply always:

```bash
{{bin}} auto --ca-file /etc/ssl/certs/corp.pem --cache-dir /srv/setupvibe-cache
HTTPS_PROXY=http://proxy.company:3128 {{bin}} install node
cat ~/.setupvibe/config.json
$EDITOR ~/.setupvibe/config.json
```

The `config.json` block looks like this:

```json
{ "network": { "caFile": "/etc/ssl/certs/corp.pem", "cacheDir": "/srv/setupvibe-cache" } }
```

**Exit code.** 5 (`NETWORK_OR_API`) when the TLS failure becomes a download
failure. A CA accepted by one tool only usually shows up as a failed step, with
10 (`PARTIAL`).

## Network and clock

**Symptom.** `✗ github.com unreachable` in `auto`, or a check warning that the
clock is more than five minutes off.

**Cause.** Every SetupVibe download comes from GitHub. Without network, `init`
and `auto` stop at the check. With the clock off, TLS and checksum verification
fail even with a good network.

**Command.** Check DNS, proxy and clock, and use the cache when the machine has
no outbound access:

```bash
{{bin}} system
{{bin}} auto --skip-network-check --cache-dir /srv/setupvibe-cache
sudo timedatectl set-ntp true
```

With a warm cache, a download pinned in the inventory installs without network.
`--skip-network-check` skips only the network and clock check, not the
downloads.

**Exit code.** 5 (`NETWORK_OR_API`) for the network, 1 (`GENERIC_ERROR`) for the
clock outside the tolerance.

## Disk

**Symptom.** `✗ 3.2 GB free, 10 GB needed`.

**Cause.** `init` and `auto` require 10 GB free in the user folder. That is the room for the runtimes,
the caches and the downloads.

**Command.** Free space and run again. To see what takes the folder:

```bash
df -h ~
du -sh ~/* | sort -h | tail
{{bin}} auto --cache-dir /other/disk/setupvibe-cache
```

**Exit code.** 14 (`DISK_SPACE`). Moving the cache to another disk reduces the
space needed in the user folder.

## Tool from another manager

**Symptom.** An item shows status `other` in `list` and in the TUI, and the
installed version is not the pinned one. `doctor` shows
`the command in PATH comes from /usr/bin/... not from mise`.

**Cause.** SetupVibe installs through mise into its own folders and does not
overwrite a tool that came from APT, Homebrew, npm or the vendor installer. It
shows where the current copy comes from and installs its own next to it.

**Command.** Choose one way out: remove the other copy, or put the mise shims
first in the PATH.

```bash
{{bin}} list --check
command -v node
{{bin}} install node
{{bin}} doctor
```

**Exit code.** 0 when the side installation finishes. A failed item shows up as
10 (`PARTIAL`), and `doctor` with a fail finding returns 3 (`CONFIG`).

## Partial failure

**Symptom.** `✗ 3 of 42 steps failed. Log: ~/.setupvibe/logs/...`

**Cause.** A failing step does not stop the others. The outcome goes to the run
log and to `~/.setupvibe/last-run.json`, with a status per item.

**Command.** Read the failure in the log, fix the cause and repeat only what is
missing:

```bash
{{bin}} doctor
{{bin}} install node python --force
{{bin}} check
tail -n 40 "$(ls -t ~/.setupvibe/logs/*.log | head -1)"
```

**Exit code.** 10 (`PARTIAL`). The rest of the plan stayed applied; there is no
need to start over. The TUI shows the same events in the Logs module.

## SetupVibe 1 on Omarchy

Use [the migration notes](migration.md) to add the Bash integration.

## Pending restart

**Symptom.** `auto` ends with `! Restart needed` and exit code 20.

**Cause.** Linux creates `/var/run/reboot-required` when a package requires a
restart. `auto` does not restart on its own without `--reboot`.

**Command.** Restart and run again, or ask for the automatic resume:

```bash
test -f /var/run/reboot-required && echo "restart pending"
{{bin}} auto --reboot
```

**Exit code.** 20 (`REBOOT_PENDING`). With `--reboot`, `auto` installs a
one-shot systemd unit that resumes the plan after the restart.

## Container published on every interface

**Symptom.** `doctor` warns
`containers publish ports on every interface: portainer 0.0.0.0:9443->9443/tcp`.

**Cause.** Docker writes its own iptables rules and does not go through UFW. A
`-p 9443:9443` stays open to the internet, even with the firewall on.

**Command.** Publish on the local interface and reach the service through SSH
or Tailscale:

```bash
docker ps --format '{{.Names}}  {{.Ports}}'
docker run -d --name app -p 127.0.0.1:8080:8080 my/image
```

**Exit code.** 0 in `doctor` when it is the only finding, because it is a
warning; 3 (`CONFIG`) when a fail finding comes with it.

## Aliases that were not created

**Symptom.** `doctor` warns
`aliases not defined because a command has the same name: dc (/usr/bin/dc)`.

**Cause.** Every alias goes through `_sv_alias`, which defines the name only
when no alias, function or installed command answers to it. Your configuration
and the real programs take priority.

**Command.** Check what answers to the name and choose another one in the
`.local` file:

```bash
type dc
{{bin}} doctor
echo 'alias dcx="docker compose"' >> ~/.zshrc.local
exec $SHELL -l
```

**Exit code.** 0, because the finding is a warning.

## PHP without JPEG or WebP in GD

**Symptom.** `imagejpeg()` or `imagewebp()` do not exist, `check php` fails
with `GD without JPEG, WebP` and `doctor` warns
`PHP 8.6.0 was built without JPEG, WebP in GD`.

**Cause.** PHP was built before SetupVibe passed
`PHP_EXTRA_CONFIGURE_OPTIONS="--with-jpeg --with-webp --with-freetype"` to mise
on Linux. `update` does not rebuild a version that is already installed.

**Command.** `doctor --fix` rebuilds the installed version with the three
options, which takes a few minutes, and writes `memory_limit = 2G` again in the
`conf.d/php.ini` of the installation. A `memory_limit` line you wrote in that
file keeps its value.

```bash
{{bin}} doctor --fix --dry-run
{{bin}} doctor --fix
"$HOME/.setupvibe/omarchy/mise/installs/php/8.6.0/bin/php" -r 'var_dump(function_exists("imagejpeg"), function_exists("imagewebp"));'
```

**Exit code.** 10 (`PARTIAL`) from `check php` while GD is incomplete; 0 from
`doctor`, because the finding is a warning.

## Invalid settings.json

**Symptom.** `✗ ~/.setupvibe/settings.json does not contain valid JSON.` or
`✗ "tui.theme" accepts only: night, day; got "dusk".`

**Cause.** The file is JSON with two-space indentation, and enum and boolean
values go through the schema conversion before being written.

**Command.** Read the file, fix the value or go back to the default:

```bash
{{bin}} config list
{{bin}} config schema
{{bin}} config unset tui.theme
{{bin}} config set tui.theme night
```

**Exit code.** 3 (`CONFIG`). A permission error on the file returns 7
(`PERMISSION`).

## Newer state version

**Symptom.** `config.json uses schema 2, newer than this SetupVibe (1). Run:
{{bin}} upgrade`, with the name of the running binary.

**Cause.** A newer binary wrote the state file. The older binary refuses to read
a format it does not know, instead of corrupting the file.

**Command.** Update the binary; the state files stay valid.

```bash
{{bin}} upgrade --check
{{bin}} upgrade
```

**Exit code.** The refusal happens at the start of any command and appears on
stderr; `upgrade` returns 0 when it finishes.

## MCP tool returns isError

**Symptom.** An MCP tool returns `isError: true` and the agent cannot tell
whether the operation ran.

**Cause.** `isError` appears when the CLI exit code is not zero or when the tool
refuses the call. `doctor` with a fail finding returns 3, `check` with an item
off its version returns 10, `install` without `init` returns 3, and `remove` and
`migrate` without `confirm` return 2 without running anything.

**Command.** Read `exitCode` and `data` before `isError`, check the run log and
use the CLI when the fix requires a confirmation in the terminal:

```bash
{{bin}} mcp --list
{{bin}} doctor
{{bin}} tui --tab logs
```

**Exit code.** The same as the operation: 2 for the local refusal, 3 for
configuration or `doctor` with a fail, 10 for a partial failure and 13 when
`sudo` asks for a password. The tool does not change the code.

## No terminal

**Symptom.** A script runs `{{bin}}` without arguments and receives the help with
exit code 2. `tui` in a pipe returns 8.

**Cause.** Without arguments, the binary opens the TUI only in an interactive
terminal. In a pipe, it prints the help and exits with 2 so it does not hang.
The `tui` command requires stdin and stdout in a TTY and returns 8 outside one.

**Command.** Use the CLI with `--json`, which is the path for scripts and
agents:

```bash
{{bin}} system --json
{{bin}} list --json
```

**Exit code.** 2 (`USAGE`) for the binary without arguments in a pipe; 8
(`NO_TTY`) for `tui`.

## Missing or incompatible edition

Use `setupvibe <edition> <command>` to choose the edition for that
invocation. Without an explicit edition, the CLI uses the saved edition
and reports it on stderr. Edition commands exit with code 15
(`EDITION_REQUIRED`) if neither is available. Without a saved edition, Windows uses the `windows` edition and macOS uses `macos`. Run
`setupvibe edition set <edition>` to save a choice. In the TUI, press `E` to
open the edition menu. Omarchy requires Omarchy and Server requires Linux.

## Command outside PATH

**Symptom.** An item passes `check`, but the command is not found by name in a
new terminal. `doctor` shows the `omarchy-path-<id>` finding, warning level,
with the fix `{{bin}} install <id>`.

**Cause.** On Omarchy, the SetupVibe mise writes items to
`~/.setupvibe/omarchy/mise`, outside `PATH`. The CLIs of the `promovaweb`
category and `pnpm` answer through the links created in `~/.local/bin`, which
the `~/.bashrc` block puts ahead of `PATH`. `php`, `composer` and `laravel` are
linked only while `omarchy.exposePhp` is on (default `true`). A regular file in
`~/.local/bin` is not overwritten: the step warns and keeps the file.

**Command.** Rebuild the item links, turn the setting on for the three PHP
items and open a new shell:

```bash
{{bin}} doctor
{{bin}} install clickupfy
{{bin}} config set omarchy.exposePhp true
{{bin}} install php
{{bin}} install laravel-installer
exec $SHELL -l
```

To preserve another PHP, turn the setting off and run the SetupVibe PHP through
`mise exec`:

```bash
{{bin}} config set omarchy.exposePhp false
{{bin}} install php
MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" mise exec php@8.6.0 -- php --version
```

**Exit code.** 0 when the link is created or the item passes; 10 (`PARTIAL`)
when a step fails.

## `php-build-deps` check

**Symptom.** `{{bin}} check php-build-deps` fails on Omarchy and the output
names the missing packages, such as `re2c`.

**Cause.** The item check uses `pacman -T` with the PHP build package list.
Missing packages are named in the output; installed ones do not appear.

**Command.** Review the item list, install the named packages with
`omarchy pkg add` or repeat the item through SetupVibe, and run `doctor`:

```bash
{{bin}} show php-build-deps
{{bin}} check php-build-deps
{{bin}} install php-build-deps
{{bin}} doctor
```

**Exit code.** 10 (`PARTIAL`) from `check` while a package is missing; 0 when
every package is installed.

## PATH and the shell block

**Symptom.** `! ~/.local/bin is not in this shell's PATH yet`, or `! the
SetupVibe shell block is missing`. An installed command is not found. Inside
the systemd unit, the message is
`! ~/.local/bin is not in the service unit's PATH`.

**Cause.** The shell block is written between `# >>> setupvibe >>>` and
`# <<< setupvibe <<<` and only applies in a new shell. `doctor --fix` converts
the SetupVibe 1 files and recreates the block and the folder. Inside the
service, the PATH comes from the unit's `Environment=PATH=`, and a unit written
by an earlier version has neither `~/.local/bin` nor the mise shims.

**Command.** Apply the block and open a new shell:

```bash
{{bin}} doctor --fix
{{bin}} shell apply
exec $SHELL -l
```

Inside the service, rewrite the unit so the new PATH applies:

```bash
{{bin}} service install --yes
{{bin}} service status
```

**Exit code.** 0 when the block is reapplied; 10 (`PARTIAL`) when a plan step
fails.

## Forgotten service PIN or locked entry

**Symptom.** The service sign-in screen answers `Wrong PIN.`; after 5 attempts from the same address in 15 minutes, `Too many failed attempts from this address` (HTTP 429); after 20 wrong PINs in one hour from any address, `login_locked` (HTTP 423) for everybody.

**Cause.** The PIN does not match, or one of the limits was reached. The address limit counts login, setup code and current PIN failures together, and frees the address once the oldest failure leaves the 15-minute window. The global lock lasts 15 minutes and shows in `{{bin}} service status` (the `Entry` line, the `loginLock` field).

**Command.** On the terminal of the machine, as the user that runs the service
(root on the Server edition), set a new 6-digit PIN. Every session ends and the entry unlocks; statistics, settings, the API key and the MCP URL stay:

```bash
{{bin}} service reset-pin
printf '%s\n' "$NOVO_PIN" | {{bin}} service reset-pin --pin-stdin
```

**Exit code.** 6 (`NOT_FOUND`) without an account, 2 (`USAGE`) without a
terminal and without `--pin-stdin`, with different PINs, a PIN without 6 digits or a weak PIN, 7
(`PERMISSION`) when `service.db` is not writable.

## Service setup code

**Symptom.** The first screen of the service asks for a setup code, or the API
answers 409 `setup_required`.

**Cause.** The account does not exist yet. The code is shown only on the
terminal of the machine, so nobody on the network creates the account before
you.

**Command.** Read the code in the output of `service run` (or in the unit
journal) or ask for it again:

```bash
{{bin}} service status
{{bin}} service status --json | jq -r .data.setupCode
```

**Exit code.** None: `service status` exits with 0. A wrong code on the screen
counts in the limit of 5 attempts per address in 15 minutes.

## npm package blocked by mise trust policy (aube)

**Symptom.** Installing an `npm:` item fails with `refusing to add ...` (fewer
than 1000 weekly downloads), `trust downgrade for ...`
(`trustPolicy=no-downgrade`) or `aube install failed: ...`, or `mise ls` marks
an item as `missing` after mixing runs with and without backend options.

**Cause.** mise's `aube` installer requires `allow_low_downloads=true` for
low-download packages and `trust_policy_excludes=<package>@<version>` when a
recent release lacks the provenance attestation of earlier releases. The
`@promovaweb/*` inventory items pass the same backend options across `install`,
`update`, `check` and `remove`, and the run log, TUI and web panel show the
actual cause and guidance reported by mise.

**Command.** Reinstall the item through SetupVibe to align the mise folder with
the inventory options:

```bash
{{bin}} install specsfy --force
{{bin}} check specsfy
```

**Exit code.** 0 when the item passes its check; 10 (`PARTIAL`) when a step
fails.

## Server connected without permission

**Symptom.** `proxmox connection test` starts with `!` and says `but the token has no permission to see what is there`; the web and the TUI show the server **No permission**, and the list of VMs is empty.

**Cause.** The token gets in but has no role on `/`. A token with privilege separation only has what it got itself; without separation, it has what its owner user has. SetupVibe reads this from the permissions of the token itself, asking for nothing more.

**Command.** The output already carries the command with the token ID, to run in the Proxmox shell. `PVEAuditor` only lets it view; `PVEAdmin` lets it view and manage the machines, but not shut the node down nor change its network, the users or the permissions. In the panel: **Datacenter → Permissions → Add → API Token Permission**, path `/`.

```bash
pveum acl modify / --tokens 'panel@pve!setupvibe' --roles PVEAuditor
{{bin}} proxmox connection test home
```

When the user itself lacks the role too, the output carries a second line with `--users`. The token value never shows.

**Exit code.** 0: the connection works, only the permission is missing.

## Action refused on this machine

**Symptom.** Shutting down, stopping, rebooting, suspending, rolling back a snapshot with the VM running or migrating with a restart exits with `is the VM where SetupVibe runs`. In a group or a node action, it is left out with the reason **this machine**.

**Cause.** The MAC of a card of the VM is the one of a card of this machine: SetupVibe runs on it. If it stops, the panel goes down and, once off, it only comes back from Proxmox.

**Command.** Do it alone, from the web, the CLI or the TUI, typing its name. The MCP and groups have no way to.

```bash
{{bin}} proxmox guest shutdown 100 --this-machine panel-vm --dry-run
```

**Exit code.** 2 (`USAGE`), with `details.reason` set to `this-machine`.

## Proxmox server refused

**Symptom.** A `proxmox` command exits with `refused the API token`, `lacks permission`, `is not trusted`, `expired` or `This user cannot run pvesh as root`.

**Cause.** In that order: the token was deleted or its secret changed; the token lacks a privilege; the server uses the certificate Proxmox creates by itself; or, in local mode, the user is not root and has no sudo rule for `pvesh`.

**Command.** Test the connection to see the cause. For the token, check it and its `VM.Audit`, `VM.PowerMgmt`, `Datastore.Audit` and `Sys.Audit` privileges in Proxmox. Snapshots, clone, removal, backups and migration also need `VM.Snapshot`, `VM.Clone`, `VM.Allocate`, `VM.Backup`, `VM.Migrate`, `Datastore.AllocateSpace` and, for the clone and the restore from Proxmox VE 8 on, `SDN.Use`. Creating machines, changing the configuration and adding, growing or removing disks also need `VM.Config.Disk`, `VM.Config.CPU`, `VM.Config.Memory`, `VM.Config.Network`, `VM.Config.HWType` and `VM.Config.Options`. Network cards need `VM.Config.Network` and, from Proxmox VE 8 on, `SDN.Use`. Opening the console of a machine needs `VM.Console` on it, and opening the shell of a node, `Sys.Console` on the node. Changing, applying or discarding the network of a node needs `Sys.Modify` on `/nodes/<node>`. Creating, changing and removing storages need `Datastore.Allocate` on `/storage`, and `VM.Audit` shows the machines that use them. Changing users and tokens needs `User.Modify` on `/access/groups`, creating or removing a user also needs `Realm.AllocateUser` on `/access/realm/<realm>`, changing groups, `Group.Allocate` on `/access/groups`, changing roles, `Sys.Modify` on `/access`, and giving or taking a permission, `Permissions.Modify` on the path. Reading the firewall of the datacenter needs `Sys.Audit` on `/`, and changing it, `Sys.Modify` on `/`; on a node, the same ones on `/nodes/<node>`, with `Sys.Syslog` for the log; on a machine, `VM.Audit` to read, `VM.Config.Network` to change and `VM.Console` for the log. Reading the cluster and the high availability needs `Sys.Audit` on `/`; changing the options of the datacenter also needs `Sys.Modify` on `/`, and changing the high availability, `Sys.Console` on `/`. Changing the CD media needs `VM.Config.CDROM`. Changing the cloud-init and making its image again need `VM.Config.Cloudinit`, and adding or removing the drive also needs `VM.Config.CDROM`. Changing the boot order and moving disks need `VM.Config.Disk`, and moving also needs `Datastore.AllocateSpace` on the target. Downloading images needs `Datastore.AllocateTemplate` and, by address, also `Sys.AccessNetwork` on the node; deleting images and seeing or deleting cloud-init files need `Datastore.Allocate`. Sending an image needs `Datastore.AllocateTemplate`. Creating a template needs `VM.Allocate`, `VM.Config.*`, `Datastore.AllocateSpace` and `SDN.Use`, and choosing the own files of a VM, `VM.Config.Cloudinit` and `Datastore.AllocateSpace` on their storage. Seeing the disks, the SMART and the pools of a node needs `Sys.Audit` on `/`. Initializing a disk and creating or removing a pool also need `Sys.Modify` on `/`, and registering or taking out its storage, `Datastore.Allocate` on `/storage`. Wiping a disk does not work with a token. Reading a node, with its services, updates and tasks, needs `Sys.Audit` on `/nodes/<node>`; the system log, `Sys.Syslog`; acting on a service, the list and the notes of packages, the DNS and the time zone, `Sys.Modify`; restarting and shutting down the node, `Sys.PowerMgmt`. Creating, changing and deleting backup jobs need `Sys.Modify` on `/`; creating and changing also need `Datastore.Allocate` on the storage. Running a job needs `VM.Backup` and `Datastore.AllocateSpace` and, when it has its own retention, also `Datastore.Allocate`. Without `VM.Backup` and `Datastore.AllocateSpace`, the list of backups comes empty, with no error. When the secret changed, or to accept the certificate on a trusted network, edit the connection. The new data is tested before saving, and the name, the history and the routes stay the same:

```bash
{{bin}} proxmox connection test casa
{{bin}} proxmox connection edit casa --token-env PVE_TOKEN
{{bin}} proxmox connection edit casa --insecure
```

In local mode, run as root or allow `pvesh` in sudoers with `<user> ALL=(root) NOPASSWD: /usr/bin/pvesh`.

**Exit code.** 5 (`NETWORK_OR_API`) for a refused token, certificate or network; 7 (`PERMISSION`) without permission; 4 (`CREDENTIALS`) when the secret is no longer in the vault.

## Snapshot refused by the storage

**Symptom.** `proxmox snapshot create` ends with `snapshot feature is not available`.

**Cause.** A disk of the machine is on storage that does not support snapshots, such as plain LVM or a `raw` disk in a folder.

**Command.** See the storage of each disk and its type:

```bash
{{bin}} proxmox guest show 100
{{bin}} proxmox storage
```

Move the disk to storage that supports snapshots, such as LVM-thin or ZFS, with `{{bin}} proxmox guest disk move 100 --disk scsi0 --storage ssd`, and try again. On a folder, use `--format qcow2`. If you cannot move it, make a backup before the change with `{{bin}} proxmox backup create 100`.

**Exit code.** `5`.

## Clone that exceeds the time

**Symptom.** `proxmox guest clone` ends with `The clone did not finish in 600 s, but it continues in Proxmox`.

**Cause.** Copying the disks took longer than `--timeout`. The task was not cancelled.

**Command.** Do not repeat the clone, so you do not create a second copy. Follow the task in Proxmox by the UPID in the message and then check the new machine:

```bash
{{bin}} proxmox guests
```

For the next clone of a large disk, wait longer, as in `--timeout 3600`.

**Exit code.** `5`.

## Removal refused with the machine running

**Symptom.** `proxmox guest remove` ends with `shut it down before removing it`.

**Cause.** Only a stopped machine can be removed. A paused or suspended VM is refused too.

**Command.** Shut the machine down, see in the plan the disks that will be deleted and remove it:

```bash
{{bin}} proxmox guest shutdown 100 --yes
{{bin}} proxmox guest remove 100 --dry-run
{{bin}} proxmox guest remove 100 --confirm 100
```

**Exit code.** `2`.

## Backup refused by the storage

**Symptom.** `proxmox backup create` ends with `The Proxmox task failed: job errors`.

**Cause.** The reason is in the log of the task, in Proxmox. The most common ones are lack of space and the backup limit of the storage, which shows as `There is a max backup limit`. SetupVibe does not delete older backups to make room.

**Command.** Open in Proxmox the task with the UPID in the message. Then see the free space and delete a backup you no longer need:

```bash
{{bin}} proxmox storage
{{bin}} proxmox backup list --vmid 100
{{bin}} proxmox backup remove local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --dry-run
{{bin}} proxmox backup remove local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --confirm local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst
```

You can also choose another storage with `--storage` or raise the limit in Proxmox.

**Exit code.** `5`.

## Backup with the same volume on two nodes

**Symptom.** `proxmox backup restore` or `proxmox backup remove` ends with `exists on more than one node`.

**Cause.** Two nodes have a local storage with the same name and a backup with the same volume. The request does not tell which of the two to use.

**Command.** See the nodes in the `NODE` column and restore or delete in Proxmox, on the right node:

```bash
{{bin}} proxmox backup list --storage local
```

**Exit code.** `2`.

## Backup or restore that exceeds the time

**Symptom.** The command ends with `The backup did not finish in 1800 s, but it continues in Proxmox` or `The restore did not finish in 1800 s, but it continues in Proxmox`.

**Cause.** Copying the disks took longer than `--timeout`. The task was not cancelled.

**Command.** Do not repeat the request: a second restore would create another machine. Follow the task in Proxmox by the UPID in the message and then check the result:

```bash
{{bin}} proxmox backup list --vmid 100
{{bin}} proxmox guests
```

For the next copy of a large disk, wait longer, as in `--timeout 7200`.

**Exit code.** `5`.

## Job schedule refused

**Symptom.** `proxmox backup job create` or `update` ends with a message from Proxmox about the schedule, such as `invalid calendar event`.

**Cause.** The schedule goes to Proxmox as you wrote it, and the plan does not check it. Use its calendar format, with the days in English: `mon..fri 02:00`, `sat 03:00` or `daily`.

**Command.** Try again with quotes around the schedule:

```bash
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --schedule 'mon..fri 02:00' --dry-run
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --schedule 'mon..fri 02:00' --yes
```

Nothing was written in the refused attempt.

**Exit code.** `5`.

## Backup job that does not run

**Symptom.** The time has passed and no new backup showed up.

**Cause.** The job is off, it is tied to a node that does not have the machines, or the task ran and failed.

**Command.** See the state, the node and the covered machines. Turn the job on or take the node out:

```bash
{{bin}} proxmox backup job show backup-1a2b3c4d-5e6f
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --enable --yes
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --clear node --yes
```

If the state and the machines are right, open in Proxmox the task of that time: the log tells why it failed. The schedule follows the clock of the server, and the next run shows in UTC.

**Exit code.** none; the commands exit with `0`.

## Backup deleted or kept by the retention

**Symptom.** An old backup is gone after a run, or the old ones are still there even with a short retention.

**Cause.** At each run, Proxmox deletes the backups of the machine beyond the retention of the job or, without one, of the storage. It never deletes the protected backups.

**Command.** See the retention, protect the backup that has to stay or raise the quantity. To release a protected one, take the protection off:

```bash
{{bin}} proxmox backup job show backup-1a2b3c4d-5e6f
{{bin}} proxmox backup update local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --protected true --yes
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --keep-daily 14 --dry-run
{{bin}} proxmox backup update local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst --protected false --confirm local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst
```

A backup already deleted does not come back.

**Exit code.** none; the commands exit with `0`.

## Machine without backup outside the list

**Symptom.** A machine gets no automatic backup and does not show in `proxmox backup uncovered`.

**Cause.** Proxmox also counts the jobs that are off. A machine that is only in one of them stays out of the list. A machine the token cannot read with `VM.Audit` is left out too.

**Command.** Look for the jobs that are off and turn on the one that covers the machine:

```bash
{{bin}} proxmox backup uncovered
{{bin}} proxmox backup job list
{{bin}} proxmox backup job update backup-1a2b3c4d-5e6f --enable --yes
```

**Exit code.** none; the commands exit with `0`.

## Migration refused

**Symptom.** `proxmox guest migrate` ends with `has local disks`, `has the local CD` or `has one node only`.

**Cause.** In this order: the VM has disks that only exist on the present node; the VM has a CD image on a local storage; or the server is not part of a cluster with another node.

**Command.** See the nodes, and the disks in the plan. With local disks, accept their copy:

```bash
{{bin}} proxmox nodes
{{bin}} proxmox guest migrate 100 --target pve2 --dry-run
{{bin}} proxmox guest migrate 100 --target pve2 --with-local-disks --yes
```

With a local CD, take the image out with `{{bin}} proxmox guest media 100 --eject` and try again. With a single node, back the machine up and restore it on the other server.

**Exit code.** `2`.

## ISO or template that does not show

**Symptom.** `proxmox image list` does not show the image, or the creation ends with `There is no ISO` or `There is no template`.

**Cause.** The image is not on an active storage of the node, the storage does not take that content, or the token lacks `Datastore.Audit` on it.

**Command.** See what the node reaches and the `CONTENT` column of the storage, which needs `iso` for ISOs or `vztmpl` for templates:

```bash
{{bin}} proxmox image list --node pve1
{{bin}} proxmox storage --node pve1
```

If the image does not exist, download it with `{{bin}} proxmox image download`. To upload a file from your computer, use `{{bin}} proxmox image upload`. Pass the whole volume, such as `local:iso/debian-13.iso`.

**Exit code.** `6` in the creation; the empty list exits with `0`.

## Storage that does not take the disk

**Symptom.** `proxmox vm create` or `proxmox ct create` ends with `does not take`.

**Cause.** The storage does not keep that kind of disk. A VM needs `images` in the content, and a container, `rootdir`. The `local` one usually keeps only ISOs, templates and backups.

**Command.** Choose a storage with the right content. The message names the ones that fit:

```bash
{{bin}} proxmox storage --node pve1
{{bin}} proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --dry-run
```

You can also allow the content in Proxmox, under **Datacenter** and **Storage**.

**Exit code.** `2`.

## Machine ID in use

**Symptom.** The creation ends with `is already in use`.

**Cause.** The number in `--vmid` belongs to another machine. In a cluster, the ID counts for every node.

**Command.** See the numbers in use and choose another one, or leave `--vmid` out to use the next free one:

```bash
{{bin}} proxmox guests
{{bin}} proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --dry-run
```

**Exit code.** `2`.

## Unknown bridge on the node

**Symptom.** The creation ends with `No bridge`, or `proxmox bridges` comes empty.

**Cause.** The node has no bridge with that name: without `--bridge`, `vmbr0` applies. From Proxmox VE 8 on, the list also comes empty when the token has neither `SDN.Use` nor `SDN.Audit`.

**Command.** See the bridges of the node and use one of them:

```bash
{{bin}} proxmox bridges --node pve1
{{bin}} proxmox vm create --node pve1 --name web --storage local-lvm --disk 32 --bridge vmbr1 --dry-run
```

If the node has none, create one with `{{bin}} proxmox network create` and apply it with `{{bin}} proxmox network apply`.

**Exit code.** `6` in the creation; the empty list exits with `0`.

## Creation that fails or exceeds the time

**Symptom.** The creation ends with `The Proxmox task failed` or `The creation did not finish in 600 s, but it continues in Proxmox`.

**Cause.** In the first case, Proxmox refused the creation during the task, most often for lack of space. In the second, it took longer than `--timeout` and was not cancelled.

**Command.** Open in Proxmox the task with the UPID in the message. Before repeating, check whether the machine already exists, so you do not create two:

```bash
{{bin}} proxmox guests
{{bin}} proxmox storage --node pve1
```

On a slow storage, wait longer, as in `--timeout 1800`.

**Exit code.** `5`.

## Container without a public key

**Symptom.** The container was created and starts, but there is no password and no SSH access.

**Cause.** SetupVibe sets no password. Without `--ssh-public-key`, the only way in is the console of the node, and the plan says so.

**Command.** In the terminal of the Proxmox node, which `{{bin}} proxmox node console pve1` also opens, enter the container as root. Inside it, create a password with `passwd` or write your public key to `/root/.ssh/authorized_keys`:

```bash
pct enter 200
```

Next time, pass `--ssh-public-key "$(cat ~/.ssh/id_ed25519.pub)"`. Always use the public key, the one in the `.pub` file.

**Exit code.** none; the creation exits with `0`.

## Cores or memory that do not change

**Symptom.** `proxmox guest set` ends well, but the system of the machine still shows the old values.

**Cause.** The machine was running. Proxmox saves the configuration at once, but part of it only takes effect after a restart.

**Command.** Reboot when you can and check:

```bash
{{bin}} proxmox guest reboot 100 --yes
{{bin}} proxmox guest show 100
```

If the values are still the old ones, turn it off with `guest shutdown` and on with `guest start`. On a VM with more than one socket, `--cores` is per socket, and the total shown is higher.

**Exit code.** none; the command exits with `0`.

## Grown disk without new space in the VM

**Symptom.** `proxmox guest show` displays the new size, but the system of the VM still has the old space.

**Cause.** Proxmox grows the disk, not the partition or the file system inside the VM. In a container, it grows everything.

**Command.** Inside the VM, see the names with `lsblk`. On a Linux with ext4 on the first partition of `/dev/sda`, grow the partition and then the file system:

```bash
lsblk
sudo growpart /dev/sda 1
sudo resize2fs /dev/sda1
```

With LVM, XFS or another order of partitions, the commands change. On Windows, use Disk Management. Make a backup before touching partitions.

**Exit code.** none; the command exits with `0`.

## Empty template catalog

**Symptom.** `proxmox image catalog` answers `The catalog of node pve1 is empty`, or a template that exists ends with `is not in the catalog`.

**Cause.** The node never loaded the list of templates, or the list is old. SetupVibe only reads it.

**Command.** In the terminal of the node, run `pveam update` as root. Then check:

```bash
{{bin}} proxmox image catalog --node pve1
```

If `pveam update` fails, the node has no internet access or no DNS.

**Exit code.** `0` with the empty catalog; `6` when downloading a template that is not in it.

## Image download that fails or exceeds the time

**Symptom.** `proxmox image download` ends with `The Proxmox task failed` or `The download did not finish in 1800 s, but it continues in Proxmox`.

**Cause.** The node is the one that downloads. The task fails when it has no internet, when the address no longer exists or when the checksum of the file does not match. In the second case, the file is large or the network is slow, and the download was not cancelled.

**Command.** Open in Proxmox the task with the UPID of the message: the log says why. Before repeating, see whether the image already arrived. For a large file, raise `--timeout`:

```bash
{{bin}} proxmox image list --node pve1
{{bin}} proxmox image download --node pve1 --storage local --url https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.1.0-amd64-netinst.iso --timeout 7200 --yes
```

With a different checksum, check the value and the algorithm on the site of the image. An address that asks for a user and password is not accepted.

**Exit code.** `5`.

## Image that already exists on the node

**Symptom.** `proxmox image download` or `proxmox image upload` ends with `already exists on node`.

**Cause.** The storage already has a file with that name, and SetupVibe does not replace it unless you ask.

**Command.** Use the image that is there. To download it again, delete the old one or choose another name with `--filename`. In `upload`, `--overwrite` replaces the file:

```bash
{{bin}} proxmox image remove local:iso/debian-13.iso --confirm local:iso/debian-13.iso
{{bin}} proxmox image download --node pve1 --storage local --url https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.1.0-amd64-netinst.iso --filename debian-13.iso --yes
```

**Exit code.** `2`.

## Storage that does not take the image

**Symptom.** `proxmox image download` or `proxmox image upload` ends with `does not take ISOs`, `does not take container templates` or `does not take disk images`.

**Cause.** The storage does not have `iso`, `vztmpl` or, for a disk image, `import` in its content. The `local-lvm` one, for example, only keeps disks.

**Command.** See the `CONTENT` column and choose a storage with the right content. The message names the ones that work:

```bash
{{bin}} proxmox storage --node pve1
{{bin}} proxmox image download --node pve1 --storage local --template debian-13-standard_13.0-1_amd64.tar.zst --dry-run
```

You can also turn the content on in a file storage, with `{{bin}} proxmox storage set local --content` and the whole list. The `import` content does not exist on old versions of Proxmox VE.

**Exit code.** `2`.

## Image in use by a VM

**Symptom.** The plan of `proxmox image remove` shows `In use`, or a VM does not start after the ISO was deleted.

**Cause.** The ISO is in the CD drive of the VM. SetupVibe says so in the plan, but does not refuse.

**Command.** See in the plan which VMs use the image. Take the ISO out of the CD drive of each one and then delete it:

```bash
{{bin}} proxmox guest media 100 --eject --yes
{{bin}} proxmox image remove local:iso/debian-13.iso --dry-run
{{bin}} proxmox image remove local:iso/debian-13.iso --confirm local:iso/debian-13.iso
```

If the ISO is already gone, take it out of the CD drive of the VM with `{{bin}} proxmox guest media 100 --eject` and start it again.

**Exit code.** `0` in the removal.

## Disk that cannot be removed

**Symptom.** `proxmox guest disk remove` ends with `is the boot disk of`, `is a CD drive`, `rootfs is the main disk of the container` or with `protection mode enabled`, which comes from Proxmox.

**Cause.** The machine starts from that disk, it is not a disk, or the protection of the machine is on in Proxmox.

**Command.** Check the name of the disk and see the plan:

```bash
{{bin}} proxmox guest show 100
{{bin}} proxmox guest disk remove 100 --disk scsi1 --dry-run
```

To take out the boot disk of a VM, first change the order, without it, with `{{bin}} proxmox guest boot 100 --order scsi1`. The protection is in **Options** and **Protection**, in Proxmox. The `rootfs` only leaves together with the container.

**Exit code.** `2`; `5` when the refusal comes from Proxmox.

## Volume kept as an unused disk

**Symptom.** The disk left the machine, but the storage did not get any space back.

**Cause.** Without `--destroy`, the volume is kept as an unused disk, for example `unused0`, so you do not lose the data.

**Command.** See the unused disks. If you no longer need the data, check the plan and delete:

```bash
{{bin}} proxmox guest show 100 --json | jq '.data.guest.unusedDisks'
{{bin}} proxmox guest disk remove 100 --disk unused0 --dry-run
{{bin}} proxmox guest disk remove 100 --disk unused0 --confirm 100
```

To use the disk again, attach it in Proxmox, under **Hardware** or **Resources**.

**Exit code.** none; the removal exits with `0`.

## Disk or card that only applies after a restart

**Symptom.** The disk or the card does not show in the system of the machine, or `proxmox guest disk remove --destroy` ends with `it does not show as an unused disk`.

**Cause.** The machine was running. Proxmox accepted the change, but it stayed pending.

**Command.** Reboot when you can and check:

```bash
{{bin}} proxmox guest reboot 100 --yes
{{bin}} proxmox guest show 100
```

If you asked for `--destroy`, the volume was not deleted: after the restart, remove the unused disk. In a VM, a new disk also needs a partition and a file system.

**Exit code.** `0` when the change stays pending; `5` when `--destroy` did not delete the volume.

## Machine without network after changing the card

**Symptom.** After `proxmox guest nic set` or `remove`, the machine no longer answers through the network.

**Cause.** The new bridge, VLAN or address is not the one of your network, or the removed card was the one you used.

**Command.** SetupVibe still talks to Proxmox, so you can undo it. See how the card is and go back to the old values:

```bash
{{bin}} proxmox guest show 100
{{bin}} proxmox guest nic set 100 --nic net0 --bridge vmbr0 --vlan none --dry-run
{{bin}} proxmox guest nic set 100 --nic net0 --bridge vmbr0 --vlan none --yes
```

If nothing works, go in through the Proxmox console. A card created again has another MAC: check the address reservation on your router.

**Exit code.** none; the change exits with `0`.

## ISO that is on another node

**Symptom.** `proxmox guest media` ends with `There is no ISO`, but the image shows in `proxmox image list`.

**Cause.** The ISO is on a storage only another node reaches. The VM uses only the ISOs of its own node.

**Command.** See the node of the VM and the ISOs it has. If the image is missing, download it on that node:

```bash
{{bin}} proxmox guest show 100
{{bin}} proxmox image list --kind iso --node pve1
{{bin}} proxmox image download --node pve1 --storage local --url https://example.com/debian-13.iso --dry-run
```

On a shared storage, the same ISO serves every node.

**Exit code.** `6`.

## VM that goes back to the installer

**Symptom.** The system was installed, but the VM opens the installer again at each start.

**Cause.** The ISO is still in the drive, and the CD comes before the disk in the boot order.

**Command.** Take the ISO out or leave the disk in the first place:

```bash
{{bin}} proxmox guest boot 100
{{bin}} proxmox guest media 100 --eject --yes
{{bin}} proxmox guest boot 100 --order scsi0,ide2 --yes
```

Then restart the VM.

**Exit code.** none; the changes exit with `0`.

## Boot order that does not apply yet

**Symptom.** The order changed, but the VM still starts as before.

**Cause.** The VM was running. The new order applies at the next start.

**Command.** Check the order, shut down and start again:

```bash
{{bin}} proxmox guest boot 100
{{bin}} proxmox guest shutdown 100 --yes
{{bin}} proxmox guest start 100 --yes
```

If the VM does not start its system, see whether the disk of the system is in the order.

**Exit code.** none; the change exits with `0`.

## Disk that does not change storage

**Symptom.** `proxmox guest disk move` is refused, or the task ends with `with snapshots and delete the source` or `protected container`.

**Cause.** The container is running or protected, the target does not take disks of that machine or is the present one, or the disk has snapshots and you asked for `--delete-source`.

**Command.** See the `CONTENT` column of the target, shut the container down and try again without `--delete-source`:

```bash
{{bin}} proxmox storage --node pve1
{{bin}} proxmox guest shutdown 200 --yes
{{bin}} proxmox guest disk move 200 --disk rootfs --storage ssd --dry-run
```

A VM needs `images` in the content, and a container, `rootdir`. The protection is in **Options** and **Protection**, in Proxmox. The snapshots stay on the old volume.

**Exit code.** `2` when SetupVibe refuses; `5` when the refusal comes from Proxmox.

## Old volume of a moved disk

**Symptom.** The disk changed storage, but the source one did not get any space back.

**Cause.** Without `--delete-source`, the old volume is kept as an unused disk.

**Command.** Check that the machine works on the target. Then delete the old volume:

```bash
{{bin}} proxmox guest show 100
{{bin}} proxmox guest disk remove 100 --disk unused0 --dry-run
{{bin}} proxmox guest disk remove 100 --disk unused0 --confirm 100
```

If you asked for `--delete-source` and the volume is still there, read the log of the task in Proxmox.

**Exit code.** none; the change exits with `0`.

## Job that failed on one node

**Symptom.** `proxmox backup job run` ends with `The backup job backup-1a2b3c4d-5e6f failed on 1 of 2 nodes`.

**Cause.** One node failed and the others finished. Most often the storage lacks space or the token lacks a privilege.

**Command.** Read the message of the node, fix the cause and run only on it:

```bash
{{bin}} proxmox storage --node pve2
{{bin}} proxmox backup job run backup-1a2b3c4d-5e6f --node pve2 --dry-run
{{bin}} proxmox backup job run backup-1a2b3c4d-5e6f --node pve2 --yes
```

The backups of the other nodes are ready and do not have to be made again. The log of the task, in Proxmox, tells which machine failed.

**Exit code.** the one of the first failure: `5`, or `7` for a missing permission.

## Job that exceeds the time

**Symptom.** `proxmox backup job run` ends with `The backup did not finish in 14400 s`.

**Cause.** The backup of a node exceeded `--timeout`. The task goes on in Proxmox, and SetupVibe moves on to the next node.

**Command.** Do not repeat the job. Follow the task by its UPID and check the backups:

```bash
{{bin}} proxmox backup list --vmid 100
```

Next time, use a longer limit, as in `{{bin}} proxmox backup job run backup-1a2b3c4d-5e6f --timeout 28800`.

**Exit code.** `5`.

## VM that does not take the public key

**Symptom.** The key is in `proxmox guest cloudinit`, but the SSH of the VM refuses it.

**Cause.** The image was not made again, the VM has no cloud-init drive, it was not restarted after the change or its system does not have cloud-init installed. The SSH user may also be another one.

**Command.** See `Drive`, `User` and `Pending`. Without a drive, make one; with something pending, make the image again. Then restart:

```bash
{{bin}} proxmox guest cloudinit 100
{{bin}} proxmox guest cloudinit drive 100 --storage local-lvm --yes
{{bin}} proxmox guest cloudinit regenerate 100 --yes
{{bin}} proxmox guest reboot 100 --yes
```

**Exit code.** none; the changes exit with `0`.

## Cloud-init change that did not arrive

**Symptom.** The new address, DNS or user shows in Proxmox, but not inside the VM.

**Cause.** The system of the VM only reads the image when it starts. With `--no-regenerate`, the image still has the old values.

**Command.** Make the image again and restart the VM:

```bash
{{bin}} proxmox guest cloudinit regenerate 100 --yes
{{bin}} proxmox guest reboot 100 --yes
```

**Exit code.** none; the change exits with `0`.

## Cloud-init image that was not made again

**Symptom.** `proxmox guest cloudinit set` ends with `The configuration was saved, but the image was not regenerated`.

**Cause.** The fields were saved, but Proxmox did not make the image again. The message has the cause, such as an inactive storage.

**Command.** Fix the cause and make only the image again, without repeating the change:

```bash
{{bin}} proxmox guest cloudinit regenerate 100 --yes
```

**Exit code.** the one of the cause: usually `5`, or `7` for a missing permission.

## VM without a network address

**Symptom.** The VM starts, but receives no address.

**Cause.** The card has no cloud-init configuration: the `ADDRESS` column is empty.

**Command.** Give DHCP or a fixed address to the card and check the generated network:

```bash
{{bin}} proxmox guest cloudinit set 100 --ip net0=dhcp --yes
{{bin}} proxmox guest cloudinit dump 100 --type network
{{bin}} proxmox guest reboot 100 --yes
```

**Exit code.** none; the change exits with `0`.

## Cloud-init address refused

**Symptom.** `proxmox guest cloudinit set` refuses the value of `--ip` or `--ip6`.

**Cause.** The size of the network is missing, it is under `/8`, or there is a gateway together with `dhcp` or `auto`.

**Command.** Write the address with the size of the network, such as `/24`, and check the plan:

```bash
{{bin}} proxmox guest cloudinit set 100 --ip net0=192.168.1.20/24,gw=192.168.1.1 --dry-run
```

**Exit code.** `2`.

## Cloud-init drive that does not show or does not leave

**Symptom.** After `proxmox guest cloudinit drive`, the VM is still without the drive or still shows it, and `destroyed` comes as `false`.

**Cause.** The VM was running. A drive in `ide` or `sata` only enters or leaves when it stops.

**Command.** Shut down, start and check:

```bash
{{bin}} proxmox guest shutdown 100 --yes
{{bin}} proxmox guest start 100 --yes
{{bin}} proxmox guest cloudinit 100
```

**Exit code.** none; the change exits with `0`.

## Generated configuration different from the VM

**Symptom.** `proxmox guest cloudinit dump` shows one text, and the VM received another.

**Cause.** The `Own file` line shows: the VM uses its own `cicustom` files, which are not in the generated text. Or the image was not made again yet.

**Command.** See `Own file` and `Pending`:

```bash
{{bin}} proxmox guest cloudinit 100
{{bin}} proxmox guest cloudinit dump 100
```

To read an own file, use `{{bin}} proxmox snippet show <volume>`, on the node. To change it or take it out, use the `--custom-*` options of `{{bin}} proxmox guest cloudinit set`.

**Exit code.** none; the reading exits with `0`.

## Console session refused

**Symptom.** `proxmox guest console` or `proxmox node console` ends with `Older versions of Proxmox VE refuse a console opened with an API token`.

**Cause.** The Proxmox of the node is older than the versions that accept the session by token: `pve-manager` 9.0.13 and `libpve-access-control` 9.0.4.

**Command.** Update the node. Until then, open the console in the browser by its address:

```bash
{{bin}} proxmox guest console 200 --link
{{bin}} proxmox node console pve1 --link
```

If SetupVibe runs on the node itself, a local connection opens the console without a token. When the message is `lacks permission`, `VM.Console` is missing on the machine or `Sys.Console` on the node, and the command exits with `7`.

**Exit code.** `5`; `7` for a missing permission.

## VM without a text console

**Symptom.** `proxmox guest console` ends with `has no text console, because it has no serial port`.

**Cause.** The text console of a VM goes through a serial port, which Proxmox does not create by itself.

**Command.** Use the graphical console, which does not need it, or create the port on the node, as root:

```bash
{{bin}} proxmox guest console 100 --link
qm set 100 --serial0 socket
```

Then put `console=ttyS0` in the kernel parameters, inside the VM, stop it and start it again. A restart from inside is not enough.

**Exit code.** `2`.

## Black console or no prompt

**Symptom.** The session opens, but the screen stays empty.

**Cause.** The system had already written the prompt before you entered, or it has no terminal on the serial port.

**Command.** Press `Enter`. If nothing shows, leave with `Ctrl+]` and open the graphical console:

```bash
{{bin}} proxmox guest console 100 --link
```

Inside the VM, `console=ttyS0` in the kernel parameters turns on the serial terminal on systems with systemd. On others, enable a login on `ttyS0`.

**Exit code.** none; the session exits with `0`.

## Console that asks for a login

**Symptom.** The console of a container or the shell of a node shows `login:` and accepts no account.

**Cause.** The console enters through the login of the machine, and SetupVibe sets no password for a container. In the shell of the node, a token leads to the login of the node: only the user `root@pam` enters directly.

**Command.** In the shell of the node, use a user and password of the node. For the container, create the password from the node, with `pct enter 200` and `passwd`:

```bash
{{bin}} proxmox node console pve1
{{bin}} proxmox guest console 200
```

**Exit code.** none; the session exits with `0`.

## Console without a terminal

**Symptom.** `proxmox guest console` or `proxmox node console` ends with `The console needs an interactive terminal`.

**Cause.** The input or the output is not a terminal, as in a script, a pipe or an SSH that runs a single command.

**Command.** Run it straight in a terminal. Over SSH, use `ssh -t`. In a script, ask only for the address:

```bash
{{bin}} proxmox guest console 200 --link --json
```

**Exit code.** `2`.

## Console on another node

**Symptom.** On a local connection, the command ends with `only opens the consoles of` or `needs a connection through the API`.

**Cause.** `qm` and `pct` only reach the machines of the node they run on.

**Command.** See the node of the machine and run SetupVibe on it, or add a connection by token:

```bash
{{bin}} proxmox guest show 200
{{bin}} proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN
```

**Exit code.** `2`.

## Console without an address

**Symptom.** `--link` shows `Address -` and `There is no address`.

**Cause.** The connection is local, and Proxmox did not report the IP of the node.

**Command.** Open the Proxmox interface at the address you already use, on port 8006. The text console is still available:

```bash
{{bin}} proxmox guest console 200
```

**Exit code.** none; the read exits with `0`.

## Network change that did not take effect

**Symptom.** `proxmox network create`, `set` or `remove` ends with `✓`, but the network of the node stays as before.

**Cause.** The change was only saved. It stays pending until it is applied or until the node restarts.

**Command.** Read the difference and apply it, or discard everything with `revert`:

```bash
{{bin}} proxmox network apply --node pve1 --dry-run
{{bin}} proxmox network apply --node pve1
```

**Exit code.** none; saving exits with `0`.

## Node without ifupdown2

**Symptom.** `proxmox network apply` ends with `you need ifupdown2 to reload network configuration`.

**Cause.** The node does not have the package that reloads the network without a restart. The changes stay saved.

**Command.** On the node, as root, install the package and apply again:

```bash
apt install ifupdown2
{{bin}} proxmox network apply --node pve1
```

Without the package, the changes take effect when the node restarts. Check the difference before you restart it.

**Exit code.** `5`.

## Pending changes that differ from the plan

**Symptom.** `apply` or `revert` ends with `changed since the plan, so nothing was sent` or `are no longer the ones shown`.

**Cause.** Someone saved or discarded a network change on the node after the plan, through SetupVibe or Proxmox.

**Command.** Read the plan again and use the new `pendingDigest` in `--expect`:

```bash
{{bin}} proxmox network apply --node pve1 --dry-run --json
```

On the web, use **Read again**.

**Exit code.** `2`.

## Change that touches the management

**Symptom.** The change ends with `Pass --allow-management to go on`, or the removal with `is not removed: node pve1 is reached through it`.

**Cause.** The change touches the interface the node is reached through, or that interface was not identified. A mistake there may take the node off the network.

**Command.** Read the plan and keep the console of the node itself at hand. Then accept the change:

```bash
{{bin}} proxmox network apply --node pve1 --dry-run
{{bin}} proxmox network apply --node pve1 --allow-management
```

SetupVibe never removes the management, not even with this option.

**Exit code.** `2`.

## Interface on DHCP

**Symptom.** `proxmox network set` ends with `gets its IPv4 address by DHCP, and any change through the API of Proxmox turns that off`.

**Cause.** The API of Proxmox does not save DHCP or an automatic address: any change turns them off.

**Command.** Give a fixed address in the same change, or change `/etc/network/interfaces` on the node:

```bash
{{bin}} proxmox network set vmbr1 --node pve1 --address 10.0.1.1/24 --dry-run
```

A physical card on DHCP is only changed in the file of the node.

**Exit code.** `2`.

## Unknown pending changes on a local connection

**Symptom.** The list warns `what is pending cannot be read through this connection`, and `apply` and `revert` refuse.

**Cause.** The connection is local, and the node is another one of the cluster. `pvesh` does not give the difference, and SetupVibe only reads the files of the node it runs on.

**Command.** Run SetupVibe on that node or use a connection through the API:

```bash
{{bin}} proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN
{{bin}} proxmox network list --connection casa --node pve2
```

**Exit code.** `2` in `apply` and `revert`; the reading exits with `0`.

## Bridge that does not show in the network

**Symptom.** `proxmox network list` shows the cards, but not the bridges, and gives no error.

**Cause.** From Proxmox VE 8 on, a bridge only shows to those with `SDN.Use` or `SDN.Audit` on it.

**Command.** In Proxmox, give the token the `PVEAuditor` role on `/sdn/zones/localnetwork` and read again:

```bash
pveum acl modify /sdn/zones/localnetwork --tokens 'root@pam!setupvibe' --roles PVEAuditor
{{bin}} proxmox network list --node pve1 --type bridge
```

A role given on this path replaces, on it, the one that comes from `/`. If the token also creates machines, use `PVESDNUser`, which has `SDN.Use` and `SDN.Audit`.

**Exit code.** none; the reading exits with `0`.

## Port or gateway already in use

**Symptom.** The change ends with `eno2 is already in vmbr1` or `vmbr0 already has the gateway`.

**Cause.** An interface is in one bridge or bond only, and the node has one IPv4 gateway and one IPv6.

**Command.** See what uses the port and choose another, or take out what is in use first. On an internal network, leave the gateway out:

```bash
{{bin}} proxmox network show eno2 --node pve1
{{bin}} proxmox network create --node pve1 --type bridge --name vmbr2 --address 10.0.2.1/24 --dry-run
```

**Exit code.** `2`.

## Token that cannot change the network

**Symptom.** The list shows, but the change ends with a missing permission.

**Cause.** `create`, `set`, `remove`, `apply` and `revert` need `Sys.Modify` on the node. The `PVEAuditor` role only reads.

**Command.** In Proxmox, create a role just for this and give it to the token on the node. Repeat `Sys.Audit`, because the role given on the path replaces the one of `/`:

```bash
pveum role add SetupVibeRede --privs "Sys.Audit Sys.Modify"
pveum acl modify /nodes/pve1 --tokens 'root@pam!setupvibe' --roles SetupVibeRede
```

If the token already has another role on the node, add `Sys.Modify` to it.

**Exit code.** `7`.

## Inactive storage

**Symptom.** `proxmox storage show` carries `inactive` on one or more nodes.

**Cause.** The node does not reach the server, or the volume group, the thin pool or the pool does not exist on it. A storage created for every node is inactive on the ones without the disk.

**Command.** See on which nodes it fails. If only some have the disk, limit the storage to them:

```bash
{{bin}} proxmox storage show thin1
{{bin}} proxmox storage set thin1 --nodes pve1 --dry-run
```

For an NFS, a CIFS or a Proxmox Backup Server, check on the node that the server answers and that it allows the address of the node. On the node, `pvesm status` shows the error.

**Exit code.** none; the reading exits with `0`.

## Storage password out of place

**Symptom.** The change ends with `needs the password of its user`, `--mount-options does not take a password` or `Too many arguments`.

**Cause.** No option takes the password as its value, because it would stay in the shell history. `--password-stdin` takes no text after it, and `--password-env` takes the name of the variable.

**Command.** Read the password into a variable and send it through standard input:

```bash
read -rs PBS_PASSWORD
printf '%s' "$PBS_PASSWORD" | {{bin}} proxmox storage set pbs --password-stdin --yes
```

If the password was typed in the command, change it on the server and delete the line from the history.

**Exit code.** `2`.

## Password refused on a local connection

**Symptom.** Creating a `pbs`, a `cifs` with a user or replacing the password ends with `This connection is local, and pvesh only takes the password as an argument`.

**Cause.** `pvesh` takes the password as an argument, and other users of the node can read the arguments of a process.

**Command.** Add a connection through the API and repeat over it:

```bash
{{bin}} proxmox connection add casa --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN
printf '%s' "$PBS_PASSWORD" | {{bin}} proxmox storage set pbs --connection casa --password-stdin --yes
```

A `cifs` without a user has no password and works on the local connection.

**Exit code.** `2`.

## Proxmox Backup Server refused by MCP

**Symptom.** The `proxmox_storage_action` tool refuses a `pbs`, or a `cifs` with `username`, with `The password of a storage never goes through this tool`.

**Cause.** The agent would see the password. So no tool takes it.

**Command.** Create the storage yourself, in the CLI, the TUI or the web. After that, the agent can read it and change the other fields:

```bash
printf '%s' "$PBS_PASSWORD" | {{bin}} proxmox storage create pbs --type pbs --server 10.0.0.9 --datastore main --username backup@pbs --fingerprint "$PBS_FINGERPRINT" --password-stdin --yes
```

Do not write the password in the conversation with the agent.

**Exit code.** `2`.

## Invalid fingerprint

**Symptom.** Creating or changing a `pbs` ends with `Invalid --fingerprint`.

**Cause.** The fingerprint is the SHA-256 of the certificate, with 32 hexadecimal pairs separated by colons. A SHA-1 or a cut text does not work.

**Command.** Run `proxmox-backup-manager cert info` on the Proxmox Backup Server, copy the value of `Fingerprint (sha256)` and save it:

```bash
read -r PBS_FINGERPRINT
{{bin}} proxmox storage set pbs --fingerprint "$PBS_FINGERPRINT" --dry-run
```

If the certificate changed, the old fingerprint leaves the storage inactive. Save the new one in the same way.

**Exit code.** `2`.

## Storage field that does not change

**Symptom.** `proxmox storage set` ends with `Proxmox does not change --server of a storage after it is created`, or with another option in its place.

**Cause.** The type, folder, server, export, share, datastore, volume group, thin pool and pool are fixed.

**Command.** Remove the definition, which leaves the data where it is, and create another with the new value:

```bash
{{bin}} proxmox storage remove nas --dry-run
{{bin}} proxmox storage remove nas --yes
{{bin}} proxmox storage create nas --type nfs --server 10.0.0.6 --export /volume1/pve --content backup --yes
```

If there are disks of machines in it, the removal is refused. Create the new one under another name and move the disks first.

**Exit code.** `2`.

## Storage with disks of machines

**Symptom.** `proxmox storage remove` ends with `is not removed: these machines have disks in it`, or `set` asks for `--force`.

**Cause.** Without the storage, these machines do not start. Detached disks count too.

**Command.** See what uses it, move each disk and remove the definition:

```bash
{{bin}} proxmox storage show nas
{{bin}} proxmox guest disk move 100 --disk scsi0 --storage local-lvm --yes
{{bin}} proxmox storage remove nas --dry-run
```

If the message says that a configuration could not be read, wait for its node to come back. To only turn the storage off, use `--force` after reading the warning.

**Exit code.** `2`.

## Content the storage does not take

**Symptom.** The change ends with a message such as `A storage of the type lvmthin does not take backup`.

**Cause.** `lvm`, `lvmthin` and `zfspool` only keep disks (`images` and `rootdir`), and `pbs`, only backups.

**Command.** For backups, ISOs and templates, use a type of files, such as `dir` or `nfs`:

```bash
{{bin}} proxmox storage list --content backup
{{bin}} proxmox storage create dados --type dir --path /mnt/dados --content backup,iso,vztmpl --dry-run
```

**Exit code.** `2`.

## Token that cannot change the storages

**Symptom.** The list shows, but the change ends with a missing permission. Or storages are missing from the list.

**Cause.** Reading needs `Datastore.Audit`. Creating, changing and removing need `Datastore.Allocate` on `/storage`: a role given only on `/storage/<name>` is not enough. The backup jobs need `Sys.Audit`, and the machines, `VM.Audit`.

**Command.** In Proxmox, give the token the `PVEDatastoreAdmin` role on `/storage` and read again:

```bash
pveum acl modify /storage --tokens 'root@pam!setupvibe' --roles PVEDatastoreAdmin
{{bin}} proxmox storage list
```

Proxmox hides with no error what the token may not see. Without `VM.Audit`, SetupVibe does not know which machines have a disk in the storage.

**Exit code.** `7`; the incomplete list exits with `0`.

## Proxmox user password that does not change

**Symptom.** `proxmox access user set` with `--password-stdin` ends with `Proxmox does not take the change of a password from an API token`.

**Cause.** Proxmox only takes the change of a password from someone who signed in with user and password. SetupVibe refuses before sending.

**Command.** Change it in the Proxmox interface or, on the node, as root:

```bash
pveum passwd ana@pve
```

**Exit code.** `2`.

## Proxmox user that is not created with a password

**Symptom.** `proxmox access user create` refuses the password, or says that `--password-stdin` takes no value.

**Cause.** The password is not the value of any option and has 8 to 64 characters. Only the realm `pve` keeps a password in Proxmox. On a local connection, `pvesh` would take it as an argument, which other users of the node can read.

**Command.** Send the password through standard input, from a variable. On a local connection, create the user without a password and set it on the node:

```bash
printf '%s' "$ANA_PASSWORD" | {{bin}} proxmox access user create ana@pve --password-stdin --yes
{{bin}} proxmox access user create ana@pve --yes
pveum passwd ana@pve
```

In the realm `pam`, the password is the one of the user of the system, which must exist on each node.

**Exit code.** `2`.

## Token the agent does not create

**Symptom.** `proxmox_access_action` or `POST /api/v1/operations` refuses to create a token.

**Cause.** The answer has the secret. The agent would read it, and operations are stored.

**Command.** Create the token yourself, in the CLI, the TUI or the web. In the API, use the route `POST /api/v1/proxmox/:connection/access/tokens`, with the web session:

```bash
{{bin}} proxmox access token create ana@pve painel --yes
```

**Exit code.** `2` in the tool; `400 invalid_argument` in the API.

## Lost token secret

**Symptom.** The token exists, but nobody kept the secret, or the creation timed out.

**Cause.** Proxmox shows the secret only once, and SetupVibe only saves it with `--save-connection`.

**Command.** Remove the token and create another. Its permissions go with it, so write them down first and give them again:

```bash
{{bin}} proxmox access acl list --subject 'ana@pve!painel'
{{bin}} proxmox access token remove ana@pve painel --yes
{{bin}} proxmox access token create ana@pve painel --yes
```

**Exit code.** None; the timeout exits with `5`.

## New token that can do nothing

**Symptom.** The token gets in, but the lists are empty or everything ends with a missing permission.

**Cause.** With separate privileges, the token can only do what was given to it and what its user can do too.

**Command.** Give the role to the user and to the token, on the same path, and check what is in effect:

```bash
{{bin}} proxmox access acl grant --path /vms --role Operador --user ana@pve --yes
{{bin}} proxmox access acl grant --path /vms --role Operador --token 'ana@pve!painel' --yes
{{bin}} proxmox access permissions --subject 'ana@pve!painel' --path /vms
```

**Exit code.** `7` where a permission is missing; the empty lists exit with `0`.

## Change to the access of the connection itself

**Symptom.** The change ends with `SetupVibe may lose its access to this server. To go on, pass --allow-self`, or says that the user or the token is the one of the connection.

**Cause.** SetupVibe gets into the server with this user, token, group or role, or cannot see whether it does.

**Command.** Read the plan. If another connection with administrator access works, go on with `--allow-self`:

```bash
{{bin}} proxmox access permissions
{{bin}} proxmox access group remove ops --dry-run
{{bin}} proxmox access group remove ops --allow-self
```

Removing or turning off the user or the token of the connection is refused even with `--allow-self`. Use another connection. If the access is lost, give the permission again in the Proxmox interface.

**Exit code.** `2`.

## Proxmox role that does not change

**Symptom.** `proxmox access role set` or `remove` ends with `comes with Proxmox: it is neither changed nor removed`.

**Cause.** `Administrator`, `NoAccess` and the roles that start with `PVE` belong to Proxmox itself.

**Command.** See its privileges and create a role of your own, with another name:

```bash
{{bin}} proxmox access role show PVEVMUser
{{bin}} proxmox access role create Operador --privs VM.Audit,VM.PowerMgmt --dry-run
```

**Exit code.** `2`.

## Role in use

**Symptom.** `proxmox access role remove` ends with `is not removed: it is in use on`, or says that the token does not see every permission.

**Cause.** Someone has the role on a path. Proxmox would drop that permission without a word.

**Command.** See where it is used, take each permission and remove it:

```bash
{{bin}} proxmox access role show Operador
{{bin}} proxmox access acl revoke --path /vms/100 --role Operador --user ana@pve --yes
{{bin}} proxmox access role remove Operador --yes
```

If the token does not see everything, give it `Sys.Audit` on `/access`, as the role `PVEAuditor` does.

**Exit code.** `2`.

## Access list that is not complete

**Symptom.** The list warns `These may not be all: Proxmox only lists what this token can see`.

**Cause.** Proxmox hides with no error what the token may not see.

**Command.** Give the token `Sys.Audit` on `/access`, in the Proxmox interface or on the node, and read again:

```bash
pveum acl modify /access --tokens 'root@pam!setupvibe' --roles PVEAuditor
{{bin}} proxmox access user list
```

A role given on `/access` applies there in the place of what comes from `/`. If the token also changes the access, give it on `/access` a role with every privilege it needs.

**Exit code.** `0`.

## root@pam that a token does not change

**Symptom.** Changing `root@pam`, or creating, changing or removing one of its tokens, ends with a missing permission, even with a token of `root@pam` itself.

**Cause.** Proxmox keeps these changes for someone signed in as `root@pam`. A token does not count as its user.

**Command.** Do it on the node, as root, or use tokens of another user for the other tools:

```bash
pveum user token list root@pam
{{bin}} proxmox access token create ana@pve painel --dry-run
```

**Exit code.** `7`.

## Token that cannot change the access

**Symptom.** The list shows, but creating, changing or removing ends with a missing permission, with the name of the privilege.

**Cause.** Users and tokens need `User.Modify` on `/access/groups`, and creating or removing a user also needs `Realm.AllocateUser` on `/access/realm/<realm>`. Groups need `Group.Allocate` on `/access/groups`; roles, `Sys.Modify` on `/access`; permissions, `Permissions.Modify` on the path. A token with every privilege of its user also needs `Realm.AllocateUser` on the realm and `Permissions.Modify` on `/`.

**Command.** See what the connection can do and add what is missing, in the Proxmox interface or on the node:

```bash
{{bin}} proxmox access permissions --path /access/groups
pveum role add SetupVibeAcesso --privs "Sys.Audit Sys.Modify User.Modify Group.Allocate Realm.AllocateUser"
pveum acl modify /access --tokens 'root@pam!setupvibe' --roles SetupVibeAcesso
```

Whoever has `Permissions.Modify` on `/` can give any permission, also to itself. Prefer to give it only on the paths you will open.

**Exit code.** `7`.

## Firewall that does not turn on without a management rule

**Symptom.** Turning the firewall on, or changing a rule, an alias or an IP set, ends with `SetupVibe and the web interface of Proxmox may become unreachable`.

**Cause.** No rule surely accepts port 8006 from SetupVibe. Proxmox accepts it by itself from the IP set `management` and from the local network of the node, but who comes from another network, such as Tailscale, needs a rule.

**Command.** Create the rule, check the line `Port 8006` and only then turn it on:

```bash
{{bin}} proxmox firewall rule add --direction in --action ACCEPT --proto tcp --dport 8006 --source 10.0.0.0/24 --yes
{{bin}} proxmox firewall show
{{bin}} proxmox firewall options set --enable --yes
```

When the message says that the address SetupVibe connects from is not known, check yourself that the source of the rule has that address and go on with `--allow-lockout`. Keep the console of the node at hand.

**Exit code.** `2`.

## Firewall rule that is not in effect

**Symptom.** The rule is in the list, but the port stays open or closed.

**Cause.** The firewall of the datacenter, of the node or of the machine is off; the card of the machine does not have the option `firewall`; the rule is `off`; or another rule, further up, matches first.

**Command.** Read the warnings with `!`, check the order and the state of the rules and turn on what is missing:

```bash
{{bin}} proxmox firewall show --guest 100
{{bin}} proxmox firewall rule list --guest 100
{{bin}} proxmox guest nic set 100 --nic net0 --firewall true --yes
{{bin}} proxmox firewall options set --guest 100 --enable --yes
```

The firewall of the datacenter turns every level on. Before turning it on, cover the management.

**Exit code.** None: `show` exits with `0`.

## List of rules that changed

**Symptom.** `rule set`, `move` or `remove` ends with `changed since they were read, so nothing was sent`.

**Cause.** The position is what identifies a rule. Somebody changed the list after you read it, and the number may be of another rule. The `digest` identifies the list, and `--expect` says which one you read.

**Command.** Read again, find the present position and repeat with the new `digest`:

```bash
{{bin}} proxmox firewall rule list --json
{{bin}} proxmox firewall rule remove 3 --expect <digest> --yes
```

**Exit code.** `2`.

## Port or macro the rule does not take

**Symptom.** The rule ends with `--dport needs --proto`, `which has no ports` or `already define in macro`.

**Cause.** A port only exists in a protocol such as `tcp` or `udp`. A macro already has its protocol and ports, and Proxmox refuses another value for them.

**Command.** Use the protocol with the port, or only the macro. To replace the macro of a rule, take it out in the same command:

```bash
{{bin}} proxmox firewall rule add --direction in --action ACCEPT --proto tcp --dport 443 --dry-run
{{bin}} proxmox firewall rule add --direction in --action ACCEPT --macro HTTPS --dry-run
{{bin}} proxmox firewall rule set 2 --macro= --proto tcp --dport 8443 --dry-run
```

A range takes a colon, `8000:8100`, and a rule takes up to 15 ports.

**Exit code.** `2`, when SetupVibe refuses; `5`, when Proxmox does.

## Group, alias or IP set in use

**Symptom.** `group remove`, `alias remove` or `ipset remove` ends with `is in use`, or says that a place could not be read.

**Cause.** A rule or an IP set still names it, or a node that is down may name it.

**Command.** See the places, change or remove each rule and try again:

```bash
{{bin}} proxmox firewall group list
{{bin}} proxmox firewall rule list --guest 100
{{bin}} proxmox firewall rule remove 0 --guest 100 --yes
{{bin}} proxmox firewall group remove web --yes
```

If a node was not read, wait for it to come back. No option forces this removal.

**Exit code.** `2`.

## IP set with entries

**Symptom.** `ipset remove` ends with `has 2 entries. To remove it with them, pass --force`.

**Cause.** The IP set still has addresses, and Proxmox only removes an empty one without a confirmation.

**Command.** Check the addresses and remove it with `--force`:

```bash
{{bin}} proxmox firewall ipset show gerencia
{{bin}} proxmox firewall ipset remove gerencia --force --yes
```

**Exit code.** `2`.

## Node without policies of its own

**Symptom.** `options set` with `--node` and `--policy-in` or `--policy-out` ends with `a node has no policy of its own`.

**Cause.** Proxmox uses the policies of the datacenter on a node.

**Command.** Change the policy in the datacenter, or create a rule on the node:

```bash
{{bin}} proxmox firewall options set --policy-in DROP --dry-run
{{bin}} proxmox firewall rule add --node pve1 --direction in --action DROP --source 203.0.113.0/24 --dry-run
```

**Exit code.** `2`.

## Firewall change refused by the MCP

**Symptom.** The agent shows the plan, but the tool does not run the change.

**Cause.** The change may close port 8006. An agent that loses the access cannot open it again, so the tool does not have the field that allows it.

**Command.** Ask the agent for the management rule first, or make the change yourself:

```bash
{{bin}} proxmox firewall show
{{bin}} proxmox firewall options set --enable --dry-run
```

**Exit code.** `2`.

## I lost the access after changing the firewall

**Symptom.** SetupVibe and the web interface of Proxmox stopped answering right after the change.

**Cause.** The firewall is on and no rule accepts your address on port 8006.

**Command.** Get into the console of the node, with its own keyboard and screen or through the remote access of the provider, and stop the firewall as root:

```bash
pve-firewall stop
```

This takes the rules out of the node until the service starts again. Before that, open `/etc/pve/firewall/cluster.fw` and put `enable: 0` in the section `[OPTIONS]`, which turns the firewall off in the whole cluster. Run `pve-firewall start`, create the management rule and turn it on again with `proxmox firewall options set --enable`.

**Exit code.** `5` in the commands that cannot reach the server.

## Token that does not reach the firewall

**Symptom.** Reading or changing the firewall ends with a missing permission, with the name of the privilege.

**Cause.** The datacenter, the groups, the aliases and the IP sets need `Sys.Audit` on `/` to read and `Sys.Modify` on `/` to change. A node needs the same ones on `/nodes/<node>`, and its log, `Sys.Syslog`. A machine needs `VM.Audit` to read, `VM.Config.Network` to change and `VM.Console` for the log, on `/vms/<vmid>`.

**Command.** See what the connection can do and add what is missing to the role of the token, on the node:

```bash
{{bin}} proxmox access permissions --path /
pveum role modify SetupVibe --append 1 --privs "Sys.Modify Sys.Syslog VM.Console"
```

This example uses the role `SetupVibe` of the concept page. `Sys.Modify` on `/` also allows changing the network of the nodes and the backup jobs.

**Exit code.** `7`.

## Cluster a token does not create or change

**Symptom.** Creating a cluster or removing a node ends with `refuses every API token`, and the message has a `pvecm`.

**Cause.** Proxmox only takes these two operations from the user `root@pam` in person. A token of `root@pam` is refused too, and no privilege changes that.

**Command.** Run the `pvecm` of the message on the node, as root, or install SetupVibe on the node and use a local connection:

```bash
{{bin}} proxmox cluster create lab --dry-run
{{bin}} proxmox connection add pve1 --local
{{bin}} proxmox cluster create lab --connection pve1
```

**Exit code.** `2`.

## Entry in a cluster that is not sent

**Symptom.** `proxmox cluster join` refuses and shows a `pvecm add`, even on a local connection.

**Cause.** The entry asks for the `root` password of the other node, and `pvesh` only takes it as an argument, which every user of the machine can read. SetupVibe does not ask for it or send it.

**Command.** Read the data on the connection that is already in the cluster, check the warnings with `--dry-run` on the connection that will join and run the `pvecm add` in the terminal of that node, as root:

```bash
{{bin}} proxmox cluster join-info --connection casa
{{bin}} proxmox cluster join --help
```

**Exit code.** `2`.

## Cluster without quorum

**Symptom.** The readings warn `The cluster has no quorum`, and any change in Proxmox fails.

**Cause.** Less than half plus one of the votes is present. Proxmox makes the configuration read-only, so that two separate parts do not change different things, and the high availability stops. Machines already running stay on in the nodes that do not use the high availability. A node with machines of it may restart by itself.

**Command.** See which nodes are missing, turn them on and check the network between them. Corosync uses the UDP ports 5405 to 5412:

```bash
{{bin}} proxmox cluster status
{{bin}} proxmox ha status
```

In a cluster of two nodes, one missing node is enough to lose the quorum.

**Exit code.** `0` in the readings.

## Node that does not leave the cluster

**Symptom.** The removal ends with `is online: turn it off first`, `a node does not remove itself` or `the cluster would have no quorum`.

**Cause.** The node is on, it is the node of the connection itself, or the ones that stay would not have enough votes.

**Command.** Back up the machines of the node, turn it off and use a local connection on a node that stays. If votes are missing, turn the other nodes on first:

```bash
{{bin}} proxmox cluster status
{{bin}} proxmox cluster node remove pve2 --dry-run
```

After the removal, never turn that node on again in the same network with its present installation.

**Exit code.** `2`.

## Groups the server no longer has

**Symptom.** Creating a group or using `--group` ends with `This server no longer has groups in the high availability`.

**Cause.** Proxmox VE 9 replaced the groups with affinity rules, which SetupVibe does not change.

**Command.** Add the machine without `--group` and create the rule in the Proxmox interface, in Datacenter, HA, Affinity Rules:

```bash
{{bin}} proxmox ha group list
{{bin}} proxmox ha resource add 100 --dry-run
```

**Exit code.** `2` in the changes, `0` in the list.

## Machine in error in the high availability

**Symptom.** The present state of the machine is `error`, and it does not start or change node.

**Cause.** The attempts to start it ran out, on its node and on the others. Proxmox stops touching the machine until somebody asks for `disabled`.

**Command.** Ask for `disabled`, fix the cause, which is often a disk or an ISO that only exists on one node, and ask for `started` again:

```bash
{{bin}} proxmox ha resource set 100 --state disabled
{{bin}} proxmox ha resource show 100
{{bin}} proxmox ha resource set 100 --state started
```

**Exit code.** `0` in the reading.

## Machine the high availability turned off

**Symptom.** The machine stopped right after a change in the high availability.

**Cause.** `--state stopped` and `--state disabled` are requests to turn it off. `relocate` turns it off and starts it on the other node, and a container goes through the same in `migrate`.

**Command.** Ask for `started` to turn it on. To only stop watching it, without turning it off, use `ignored` or take the machine out of the high availability:

```bash
{{bin}} proxmox ha resource set 100 --state started
{{bin}} proxmox ha resource set 100 --state ignored --dry-run
{{bin}} proxmox ha resource remove 100 --dry-run
```

**Exit code.** `0`.

## Group of the high availability in use

**Symptom.** The removal of the group ends with `is used by`, and the list of machines.

**Cause.** Proxmox does not remove a group that a machine uses.

**Command.** Take each machine out of the group and repeat:

```bash
{{bin}} proxmox ha resource set 100 --group=
{{bin}} proxmox ha group remove principal
```

**Exit code.** `2`.

## Target outside the restricted group

**Symptom.** Migrating or relocating ends with `which is restricted to its nodes`.

**Cause.** The group of the machine is restricted, and the target is not in it.

**Command.** Choose a node of the group, or add the target to the list of nodes. The new list replaces the present one:

```bash
{{bin}} proxmox ha group show principal
{{bin}} proxmox ha group set principal --nodes pve1:2,pve2:1 --dry-run
```

**Exit code.** `2`.

## Incomplete options of the datacenter

**Symptom.** The reading warns `Proxmox only gave some of the options`, and `options set` ends with `did not give the present options`.

**Cause.** Without `Sys.Audit` on `/`, Proxmox cuts the list without an error. SetupVibe refuses the change so as not to write over what it did not see.

**Command.** Give the token `Sys.Audit` on `/` and read again:

```bash
{{bin}} proxmox access permissions --path /
{{bin}} proxmox cluster options show
```

**Exit code.** `0` in the reading, `7` in the change.

## Cluster change refused by the MCP

**Symptom.** The agent answers with `This tool creates no cluster`, `This tool joins no cluster` or `This tool removes no node`.

**Cause.** The three operations cannot be undone, and Proxmox only takes them from `root@pam` in person. The tool does not take a password either.

**Command.** Run the `pvecm` the tool showed yourself, on the node, as root. Before that, see the plan in the CLI, the TUI or the web:

```bash
{{bin}} proxmox cluster create lab --dry-run
{{bin}} proxmox cluster node remove pve2 --dry-run
```

**Exit code.** `2`.

## Token that does not reach the cluster

**Symptom.** Reading the cluster, changing the options or changing the high availability ends with `This needs the privilege`.

**Cause.** Reading needs `Sys.Audit` on `/`. Changing the options of the datacenter also needs `Sys.Modify` on `/`, and changing the high availability, `Sys.Console` on `/`. `VM.Audit` on `/vms` shows the machines.

**Command.** See what the connection can do and add what is missing to the role of the token, on the node:

```bash
{{bin}} proxmox access permissions --path /
pveum role modify SetupVibe --append 1 --privs "Sys.Modify Sys.Console"
```

`Sys.Console` on `/` also opens the shell of the nodes, and `Sys.Modify`, the network and the firewall. Give both only to the token that will use them.

**Exit code.** `7`.

## Upload that does not fit in the storage

**Symptom.** `proxmox image upload` ends with `There is not enough free space on storage`.

**Cause.** The file is larger than the free space of the storage. SetupVibe checks this before sending.

**Command.** See the space of each storage, choose another or delete an image without use:

```bash
{{bin}} proxmox image targets --node pve1
{{bin}} proxmox image list --storage local
```

Through the API, Proxmox first keeps the file in `/var/tmp` of the node, which also needs space and is not checked.

**Exit code.** `2`.

## Template that stopped midway

**Symptom.** `proxmox image template` ends with `VM 9000 was created, but is not a template`.

**Cause.** The VM was created, and a later step, growing the disk or the conversion, failed.

**Command.** Do not repeat the command: it would make another VM. Run what the message has in `To finish`, on the node, as root, or delete the VM:

```bash
qm template 9000
{{bin}} proxmox guest remove 9000 --confirm 9000
```

If the step that failed was growing the disk, the message has a `proxmox guest resize` first.

**Exit code.** `5`.

## Cloud-init files that do not show

**Symptom.** `proxmox snippet list` does not show files that exist on the node.

**Cause.** The token does not have `Datastore.Allocate` on the storage. Proxmox hides the files and reports no error. Or no storage takes the `snippets` content.

**Command.** See whether there is a storage with `snippets` and what the token can do on it:

```bash
{{bin}} proxmox image targets
{{bin}} proxmox access permissions --path /storage/local
```

To turn the content on, use `proxmox storage set local --content`, with the whole list and `snippets` at the end.

**Exit code.** `0`.

## Cloud-init content the API does not give

**Symptom.** `proxmox snippet show` or `write` ends with `The API of Proxmox does not give the content of a snippet` or `does not take snippets`.

**Cause.** The connection uses a token, and the Proxmox API neither reads nor writes the content of these files.

**Command.** Run SetupVibe on the node itself, with a local connection:

```bash
{{bin}} proxmox connection add pve1 --local
{{bin}} proxmox snippet write base-user.yaml --storage local --from ./base-user.yaml --connection pve1 --dry-run
```

You can also save the file on the node, in the path the message shows. Listing, removing and using it on a VM work with a token.

**Exit code.** `2`.

## User and keys replaced by an own file

**Symptom.** The VM does not accept the user or the key saved with `--user` and `--ssh-key`.

**Cause.** An own file in the `user` part replaces the user, the password and the keys Proxmox generates.

**Command.** See the `Own file` line. Put the user and the keys in the file or take the file out of the VM:

```bash
{{bin}} proxmox guest cloudinit 100
{{bin}} proxmox guest cloudinit set 100 --custom-user= --yes
```

The new content only reaches the VM after its cloud-init image is made again and it restarts.

**Exit code.** none; the change exits with `0`.

## Cloud-init file in use

**Symptom.** `proxmox snippet remove` ends with `is in use by`, and the list of the VMs.

**Cause.** A VM uses the file. Without it, its cloud-init image is not made, and it may not start.

**Command.** Take the file out of each VM and then delete it:

```bash
{{bin}} proxmox guest cloudinit set 100 --custom-user= --yes
{{bin}} proxmox snippet remove local:snippets/base-user.yaml --yes
```

`--force` deletes it even in use.

**Exit code.** `2`.

## Local connection without permission for the files

**Symptom.** `proxmox image upload` or `proxmox snippet` ends with `This user cannot run install as root, which the files of the node need`.

**Cause.** The `sudo` rule of SetupVibe only allows `pvesh`. The files of the node also need `mkdir`, `install`, `mv` and `rm`, with `cat` to read a cloud-init file and `dd` to receive from the web.

**Command.** Prefer running the Server edition as root on the node, because the others refuse root, or, to send images, using a connection by token. The other way out is a wider rule in `/etc/sudoers.d/`. Check the paths on the node:

```bash
command -v pvesh mkdir install mv rm cat dd
{{bin}} proxmox connection test pve1
```

This rule is the same as giving root to the user, because these programs write to any folder.

**Exit code.** `7`.

## File replacement refused by the MCP

**Symptom.** The agent answers that it does not replace a file that exists nor deletes a cloud-init file in use.

**Cause.** The tool has no field for that, so that a person checks what will be lost.

**Command.** Run it yourself in the CLI, the TUI or the web, and read the plan first:

```bash
{{bin}} proxmox image upload ~/Downloads/debian-13.iso --node pve1 --storage local --overwrite --dry-run
{{bin}} proxmox snippet remove local:snippets/base-user.yaml --force --dry-run
```

**Exit code.** `2`.

## Physical disk in use

**Symptom.** `disk init` or `disk pool create` ends with `is in use` or with `is a disk of the system`.

**Cause.** The disk has data, an owner or the system of the node itself. Only a disk without any use is accepted, and the one of the system is never changed.

**Command.** See what it has and which ones are free:

```bash
{{bin}} proxmox disk show /dev/sdb --node pve1
{{bin}} proxmox disk list --node pve1 --unused
```

If the disk only has what an old use left, wipe it with `disk wipe`, on a local connection. If it is in a pool, remove the pool first.

**Exit code.** `2`.

## Disk wipe refused with a token

**Symptom.** `disk wipe` shows the plan, but the run ends with `Proxmox lets only root@pam itself wipe a disk`.

**Cause.** Proxmox refuses the wipe with any API token, the ones of `root@pam` included.

**Command.** Run SetupVibe on the node, as root, with a local connection:

```bash
{{bin}} proxmox connection add pve1 --local
{{bin}} proxmox disk wipe /dev/sdb --node pve1 --connection pve1 --dry-run
```

After the plan, repeat it with `--confirm /dev/sdb`. The Proxmox interface also wipes the disk, in **Disks** and **Wipe Disk**.

**Exit code.** `2`.

## Disk other than the one of the plan

**Symptom.** The run ends with `is not the disk of the plan` or with `changed after the plan`. Nothing was sent.

**Cause.** The `/dev/sdX` path is now of another disk. That happens when the node restarts or when a disk is replaced.

**Command.** Find the disk by its serial number and make the plan again:

```bash
{{bin}} proxmox disk list --node pve1
{{bin}} proxmox disk pool create tank --kind zfs --device /dev/sdb --device /dev/sdc --raid mirror --node pve1 --dry-run
```

In the run, repeat the numbers the plan has in `expectSerial`, in the same order as the disks.

**Exit code.** `2`.

## Disk without a serial number

**Symptom.** With `--expect-serial`, the command ends with `does not report a serial number`.

**Cause.** The disk does not report its serial, as with virtual disks and some controllers. There is nothing to compare.

**Command.** Check the model, the size and the partitions:

```bash
{{bin}} proxmox disk show /dev/sdb --node pve1
```

Leave `--expect-serial` out only if you are sure it is the right disk.

**Exit code.** `2`.

## Pool name refused

**Symptom.** `disk pool create` ends with `The name is already in use` or with `ZFS keeps the names`.

**Cause.** A pool of the node or a storage of the server, even of another node, already has the name. ZFS also keeps the ones that start with `mirror`, `raidz`, `draid` or `spare`, and the name `log`.

**Command.** See the names in use and choose another one:

```bash
{{bin}} proxmox disk pool list --node pve1
{{bin}} proxmox storage list
```

**Exit code.** `2`.

## Pool with disks of machines

**Symptom.** `disk pool remove` ends with `is not removed: these machines have disks in it`, and the list of the machines.

**Cause.** A machine has a disk in the pool, even when off or only in a snapshot. No option goes over this.

**Command.** Move or remove the disks of each machine and see the plan again:

```bash
{{bin}} proxmox guest disk move 100 --disk scsi0 --storage local-lvm --delete-source --dry-run
{{bin}} proxmox disk pool remove tank --kind zfs --node pve1 --dry-run
```

Also delete the snapshots that have a disk in it, with `proxmox snapshot remove`.

**Exit code.** `2`.

## Pool removal without permission to see everything

**Symptom.** `disk pool remove` tells that the token does not see every storage or every machine.

**Cause.** Proxmox hides what the token may not see. Without that reading, SetupVibe does not know what uses the pool and refuses.

**Command.** In Proxmox, give the token `Datastore.Audit` on `/storage` and `VM.Audit` on `/vms`. Check it and repeat the plan:

```bash
{{bin}} proxmox access permissions --path /storage
{{bin}} proxmox disk pool remove tank --kind zfs --node pve1 --dry-run
```

**Exit code.** `2`.

## Disk without health and wear

**Symptom.** `disk list` has `SMART took too long`, and the health and the wear come empty.

**Cause.** A disk of the node takes long to answer SMART, sometimes because it is asleep or failing. The list was read again without these data.

**Command.** Read one disk at a time to find the slow one:

```bash
{{bin}} proxmox disk show /dev/sdb --node pve1
```

**Exit code.** `0`.

## Wipe or removal refused by the MCP

**Symptom.** The agent answers that it does not wipe a disk or remove a pool.

**Cause.** The data do not come back. The tool does not have these actions, so that a person checks what will be lost.

**Command.** Run it yourself in the CLI, the TUI or the web, and read the plan first:

```bash
{{bin}} proxmox disk wipe /dev/sdb --node pve1 --dry-run
{{bin}} proxmox disk pool remove tank --kind zfs --node pve1 --dry-run
```

**Exit code.** `2`.

## Essential service of the node

**Symptom.** `node service` ends with `SetupVibe never stops` or with `To restart it anyway, pass --allow-essential`.

**Cause.** The connection or the cluster depends on `pveproxy`, `pvedaemon`, `pve-cluster`, `corosync` and `sshd`. Stopping them is always refused, and restarting them may drop the connection for some seconds.

**Command.** To restart, see the plan and accept the drop:

```bash
{{bin}} proxmox node service restart pveproxy --node pve1 --allow-essential --dry-run
{{bin}} proxmox node service restart pveproxy --node pve1 --allow-essential --yes
```

If you really have to stop one of them, use the shell of the node, with `proxmox node console`.

**Exit code.** `2`.

## Service restart without a result

**Symptom.** The restart of an essential service ends with `The connection dropped and its task could not be followed`.

**Cause.** The service that restarted is the one that answers SetupVibe. The request was sent, but the answer did not come back.

**Command.** Wait some seconds and check the state:

```bash
{{bin}} proxmox node service list pve1
```

If the node no longer answers, enter over SSH or at the physical console and see `systemctl status pveproxy`.

**Exit code.** `0`.

## List of packages that does not refresh

**Symptom.** `node update refresh` fails and names the enterprise repository.

**Cause.** The enterprise repository only answers nodes with a subscription, and it comes turned on in the installation of Proxmox.

**Command.** In the interface of Proxmox, open the node, **Updates** and **Repositories**. Turn the enterprise one off with **Disable** and add the **No-Subscription** one with **Add**. Then read the list again:

```bash
{{bin}} proxmox node show pve1
{{bin}} proxmox node update refresh pve1 --yes
```

A repository of Ceph may have the same problem: change it in the same way.

**Exit code.** `5`.

## Power of the node refused by the quorum

**Symptom.** `node power` ends with `the cluster would be without quorum`.

**Cause.** Without this node, fewer votes are left than the cluster needs. The configuration locks, and nodes with high availability may restart by themselves.

**Command.** See which nodes are out, turn them on first and make the plan again:

```bash
{{bin}} proxmox cluster status
{{bin}} proxmox node power reboot pve2 --dry-run
```

In a cluster of two nodes without an extra vote, restarting one takes the quorum away. If this is what you want, add `--allow-quorum-loss`.

**Exit code.** `2`.

## Power of the node without the typed name

**Symptom.** `node power` ends with `To go on, pass --confirm-name pve1`, even with `--yes`.

**Cause.** Every machine of the node goes down with it, so the name has to be typed again.

**Command.** Read the plan and repeat it with the name:

```bash
{{bin}} proxmox node power reboot pve1 --dry-run
{{bin}} proxmox node power reboot pve1 --confirm-name pve1
```

The command does not wait for the node to come back. Follow it with `proxmox nodes`.

**Exit code.** `2`.

## Pending restart that does not go away

**Symptom.** `node show` still has the pending restart after the node restarted.

**Cause.** The node started with a kernel older than the newest one installed. This happens when a kernel was pinned, and the API does not tell it.

**Command.** Compare the running kernel with the newest one:

```bash
{{bin}} proxmox node show pve1 --json
```

In the shell of the node, `proxmox-boot-tool kernel list` shows whether one is pinned. If it was on purpose, ignore the warning.

**Exit code.** `0`.

## Logs of the node without the lines of a service

**Symptom.** `node log --service` brings few lines or none, with `Only the last 5000 lines of the node were searched`.

**Cause.** Without `--since`, the search only looks at the last 5000 lines of the node. On a busy node, they cover little time.

**Command.** Tell how far back to go:

```bash
{{bin}} proxmox node log pve1 --service postfix --since 1d
```

Also check the name of the service with `proxmox node service list`.

**Exit code.** `0`.

## Administration of the node without permission

**Symptom.** A command of `proxmox node` ends with `This needs the privilege`, the name of the privilege and the path. Or `node task list` only brings the tasks of the token itself.

**Cause.** Reading needs `Sys.Audit` on `/nodes/<node>`, and the logs, `Sys.Syslog`. Services, the list and the notes of packages, DNS and time zone need `Sys.Modify`. The power needs `Sys.PowerMgmt` on the node and `Sys.Audit` on `/`.

**Command.** In Proxmox, give the token a role only for this, on the node:

```bash
pveum role add SetupVibeNo --privs "Sys.Audit Sys.Syslog Sys.Modify Sys.PowerMgmt Sys.Console"
pveum acl modify /nodes/pve1 --tokens 'root@pam!setupvibe' --roles SetupVibeNo
```

Take out of the role the privileges you will not use. `Sys.Console` is for opening the shell of the node.

**Exit code.** `7`.

## Node action refused by the MCP

**Symptom.** The agent answers that it does not restart a node, does not shut it down or does not touch a service.

**Cause.** The machines go down with the node, and the connection of the agent itself may drop with it. The tool does not have these actions or the options that allow them.

**Command.** Run it yourself in the CLI, the TUI or the web, and read the plan first:

```bash
{{bin}} proxmox node power reboot pve1 --dry-run
{{bin}} proxmox node service restart pveproxy --node pve1 --allow-essential --dry-run
```

Installing updates stays with you too, with the guide of `proxmox node update plan`.

**Exit code.** `2`.

## History of use without data

**Symptom.** `metrics` shows `There is no data in the period` or a space in the middle of the chart.

**Cause.** Proxmox does not record the use of a guest that is off or of a node that is down. What was just created has no history yet either.

**Command.** See a longer period, which reaches when it was on:

```bash
{{bin}} proxmox metrics guest 100 --timeframe month
```

The empty stretch does not count as zero in the summary.

**Exit code.** `0`.

## Forecast without a number

**Symptom.** `metrics forecast` shows `not enough history`, without a date.

**Cause.** The forecast needs a week of data. A new storage does not have it yet, and `--timeframe hour` and `day` never reach it.

**Command.** Use the default period, of a month, or see the use so far:

```bash
{{bin}} proxmox metrics forecast --storage backups --timeframe month
{{bin}} proxmox metrics storage backups --timeframe month
```

If the storage is new, repeat it after a week.

**Exit code.** `0`.

## Guests missing from the top consumers

**Symptom.** A guest does not show in `metrics top`, and a notice with `!` says `left out`, `Only the first 200` or `did not answer`.

**Cause.** What was left out is a guest without data in the period, one of a node that did not answer or one above the ceiling of 200 reads.

**Command.** Read one node at a time or make the list longer:

```bash
{{bin}} proxmox metrics top --node pve1 --limit 50
```

A guest that does not show in `proxmox guests` either needs `VM.Audit` for the token.

**Exit code.** `0`.

## Storage with the same name on more than one node

**Symptom.** `metrics storage` ends with `Each node has its own` and the names of the nodes.

**Cause.** `local` and `local-lvm` exist on each node, with different spaces.

**Command.** Say which node to read from:

```bash
{{bin}} proxmox metrics storage local-lvm --node pve1
```

**Exit code.** `2`.

## History of use without permission

**Symptom.** `proxmox metrics` ends with `This needs the privilege`, the name of the privilege and the path.

**Cause.** The node needs `Sys.Audit` on `/nodes/<node>`, the guest, `VM.Audit` on `/vms/<vmid>`, and the storage, `Datastore.Audit` on `/storage/<storage>`.

**Command.** In Proxmox, give the token the three read privileges:

```bash
pveum role modify SetupVibe --append 1 --privs "Sys.Audit VM.Audit Datastore.Audit"
```

**Exit code.** `7`.

## Proxmox pools, tags and bulk actions refused

**Symptom.** `proxmox pool remove` refuses with the list of members; `proxmox bulk` refuses with `Selection changed` or HTTP `409` (`plan_mismatch`) in the API; `proxmox node guests start` does not start every guest; or `proxmox bulk start` skips paused guests.

**Cause.** A pool can only be removed when it is empty. For bulk actions (`bulk`) and tag edits (`tag`), the API, the web interface and the TUI act only on the guests of the plan, and the API refuses when the list changed. The CLI selects again when it runs and, in `bulk`, refuses when the count differs from the one typed in `--confirm-count`. In `proxmox node guests start`, Proxmox starts only guests with start at boot (`onboot`) enabled unless `--force` is passed. Paused guests (`paused`) stay out of `start` (use `proxmox guest resume`), and any nonexistent `--vmid` is refused before sending.

**Command.**

```bash
{{bin}} proxmox pool drop producao --vmid 100 --yes
{{bin}} proxmox bulk plan shutdown --pool producao
{{bin}} proxmox node guests start pve1 --force --dry-run
```

**Exit code.** `2` for confirmation or selection mismatch, `6` for unknown pool or VMID, and `7` when `Pool.Audit`, `Pool.Allocate`, `VM.Config.Options`, `VM.PowerMgmt` or `VM.Migrate` is needed.

## Ansible that is not installed

**Symptom.** `Ansible is not installed: the program ... was not found`.

**Cause.** Ansible was not installed, or the terminal does not have `~/.local/bin` in the `PATH` yet.

**What to do.** Run the install command that the message brings and open another terminal.

```bash
{{bin}} install ansible
{{bin}} ansible doctor
```

**Exit code.** `6`.

## Ansible key missing or wrong

**Symptom.** `has no key in the vault` or `does not open`, when you save a secret or a key. In `ansible ping`, `Attempting to decrypt but no vault secrets found`.

**Cause.** The key of the environment is not on this machine, or it is of another environment or from before a change. Nothing is changed.

**What to do.** See the state, import the current copy or save the key that the team uses. Without any copy, the secrets do not open anymore.

```bash
{{bin}} ansible key list
{{bin}} ansible key import ~/production.svkey
```

**Exit code.** `4`; in `ping`, `5`.

## Ansible machine that does not answer

**Symptom.** `ansible ping` shows `refused`, `down` or `failed` and ends with an error, with the result of every machine.

**Cause.** `refused`: the account or the SSH key was not accepted, the sudo password is missing, or the SSH identity changed or is not known. `down`: machine off, wrong address or closed port. `failed`: Python 3 is missing or the temporary folder could not be created.

**What to do.** Read the solution beside the machine. Test with `ssh`, fix the account or the address, and save the sudo password as a secret. If the identity changed, confirm with whoever takes care of the server before forgetting the old one: another one may be in its place.

```bash
{{bin}} ansible ping --limit web-01
{{bin}} ansible host set web-01 --address 10.0.0.15 --user deploy
{{bin}} ansible secret set --as become --host web-01
```

**Exit code.** `5`.

## Swarm that only answers on a manager

**Symptom.** `docker nodes`, `docker secrets` or `docker configs` shows `available: false`, or `docker node show` exits with the message that the machine is not a manager.

**Cause.** Only a Swarm manager reads and changes nodes, secrets and configs. On a worker or outside the Swarm, the lists come empty with the manager addresses, and the read of an item refuses.

**Command.** Run the same command on one of the listed managers:

```bash
{{bin}} docker nodes --json
```

**Exit code.** `0` on the lists; `5` on the read of an item.

## Join token that does not show

**Symptom.** `docker swarm join worker --reveal` exits with a usage error, or the JSON does not carry the token.

**Cause.** The token only shows in an interactive terminal, without `--json`. No other output shows the token: not the TUI, the web, the API or the MCP.

**Command.** Open a terminal on the manager and run:

```bash
{{bin}} docker swarm join worker --reveal
```

If the token may have leaked, change it with `{{bin}} docker swarm rotate worker --yes`.

**Exit code.** `2`.

## Log history empty or with a gap

**Symptom.** `docker logs history read` shows `No saved log lines match this filter.`, or `docker logs history show` lists a gap.

**Cause.** The history only keeps lines from the moment the source was turned on, and only with the SetupVibe service running. When the Engine drops lines before the collection, for example with the service stopped, the period becomes a gap. The `--day` day is in UTC.

**Command.** Check the source, the state of the service and the UTC day:

```bash
{{bin}} docker logs history show service app_web
{{bin}} service status
```

**Exit code.** `0`; `6` when the source has no history.

## Machine with a changed SSH identity

**Symptom.** `machines trust`, `machines status`, `machines keys install` or `machines tailscale use-address` stop with `The SSH identity of <machine> is not the known one` (5), or the machine shows `! refused` with `is not known yet`. **Cause.** The host key the machine presents is not the one in your `~/.ssh/known_hosts`, or it was never confirmed. It can be a reinstall, an address that now points at another machine or someone in the middle. There is no option to ignore it: every `ssh` of the module uses `StrictHostKeyChecking=yes`. **Command.** Confirm the fingerprint with whoever runs the machine, through another channel. If the change is expected, remove the old line and confirm again.

```bash
ssh-keygen -R 192.0.2.10
{{bin}} machines trust vps-1 --dry-run
{{bin}} machines trust vps-1
```

A password-only login also leaves the machine `! refused` in `machines status`: SetupVibe stores no password. Install a key and read again.

```bash
{{bin}} machines keys install vps-1 --key ~/.ssh/deploy.pub
{{bin}} machines status vps-1
```
