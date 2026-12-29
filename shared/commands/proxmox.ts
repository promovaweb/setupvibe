/**
 * `proxmox` commands of the Remote, Omarchy, Linux and Server editions (spec
 * 0090).
 *
 * `proxmox connection list|add|edit|test|remove` keep the servers, reached through
 * the REST API with a token or through `pvesh` on the node. `nodes`, `guests`,
 * `guest show` and `storage` read them. `guest start|shutdown|stop|reboot|
 * suspend|resume` show their plan with `--dry-run`, ask for confirmation
 * (`--yes` in non-interactive runs; `stop`, which cuts the power, always needs
 * `--confirm <vmid>`), follow the Proxmox task and report the new state.
 *
 * `snapshot list|create|rollback|remove`, `guest clone` and `guest remove`
 * (spec 0091) follow the same steps. The ones that delete data (rollback and
 * both removals) always need `--confirm` with the snapshot name or the vmid.
 *
 * `backup list|create|remove|restore` and `guest migrate` (spec 0092) too:
 * `backup remove` needs `--confirm <volume>`, and `backup restore --force`,
 * which replaces a guest, `--confirm <vmid>`.
 *
 * `backup job list|show|create|update|remove`, `backup uncovered` and `backup
 * update` (spec 0093) have no task to follow. `backup job remove` needs
 * `--confirm <id>` and `backup update --protected false`, on a protected backup,
 * `--confirm <volume>`.
 *
 * `image list` and `bridges` read what a new guest needs; `vm create`, `ct
 * create`, `guest set` and `guest resize` (spec 0094) take `--yes`. No option
 * takes a password: a container is reached by its public key or by the console.
 *
 * `image catalog|download|remove`, `guest disk add|remove` and `guest nic
 * add|set|remove` (spec 0095) bring images and change the hardware. `image
 * remove` needs `--confirm <volume>`, and `guest disk remove`, when it deletes
 * the volume, `--confirm <vmid>`.
 *
 * `guest media`, `guest boot`, `guest disk move` and `backup job run` (spec
 * 0096) take `--yes`; `guest boot` without `--order` only reads. `backup job
 * run` sends one backup per node and ends with a failure when one of them fails,
 * with the result of every node.
 *
 * `guest cloudinit` (spec 0097) reads the cloud-init of a VM, `dump` its
 * generated configuration, and `set`, `drive` and `regenerate` take `--yes`.
 * No option takes its password, and no output has it.
 *
 * `network list|show` (spec 0099) read the interfaces of the nodes and what
 * waits to be applied. `network create|set|remove` only save a change; `network
 * apply` puts it in use and `network revert` discards it. The interface the
 * node is reached by is never removed, and `set` and `apply` only touch it with
 * `--allow-management`.
 *
 * `storage` alone is the use per node. `storage list|show` (spec 0100) read
 * the definitions, and `storage create|set|remove` write them, with `--yes`.
 * The password of a CIFS or of a Proxmox Backup Server comes only from
 * `--password-stdin` or `--password-env`; `storage set --force` takes a storage
 * away from machines that are on.
 *
 * `access user|group|role|token|acl` and `access permissions` (spec 0101) read
 * and change who can do what, with `--yes`. The password of a new user has the
 * same two options; Proxmox lets no token change one. The secret of a new token is in the answer once, and in no file,
 * or goes to the vault with `--save-connection`. The user and the token of the
 * connection and root@pam are never removed or turned off, and what else may
 * take the access of the connection away needs `--allow-self`.
 *
 * `firewall` (spec 0102) reads and changes the rules, the security groups, the
 * aliases, the IP sets and the options of the datacenter, of a node (`--node`)
 * or of a machine (`--guest`), with `--yes`. A rule is its position: `--expect`
 * ties a change to the list that was read, and its digest always goes with it.
 * What may close the port SetupVibe uses needs `--allow-lockout`.
 *
 * `cluster` and `ha` (spec 0103) read and change the options of the datacenter
 * and the high availability, with `--yes`. Proxmox lets only root@pam itself
 * create a cluster, join one and remove a node: from an API token, `cluster
 * create|join` and `cluster node remove` show the plan and refuse the rest
 * before any request, with the `pvecm` command that does it. A local connection
 * creates, with `--confirm-name`, and removes, with `--confirm-node`.
 *
 * `image targets|upload|template` and `snippet` (spec 0104) bring files of this
 * machine to the storage, with `--yes`. The API takes an image but no snippet: by
 * token, `snippet show|write` are refused before any request, with the path on
 * the node. The content of a snippet comes only from `--from <file>` and is in no
 * plan, result or log; `snippet show` masks the passwords, and `--reveal` only
 * works in a terminal.
 *
 * `disk` and `disk pool` (spec 0105) read the physical disks, their SMART and the
 * pools over them; `disk init` and `disk pool create` take `--yes`. What destroys
 * data asks for more: `disk wipe` needs `--confirm <path>`, only from a local
 * connection, and `disk pool remove` `--confirm-name <name>`. No option writes to
 * a disk of the system, takes one in use, or removes a pool with the disk of a
 * machine, and each run refuses a disk that is not the one of the plan.
 *
 * `node` (spec 0106) reads a node, its services, updates, DNS, time, certificates,
 * log and tasks, and changes them with `--yes`. A service the connection or the
 * cluster depends on is never stopped, and its restart needs `--allow-essential`.
 * `node power` needs `--confirm-name <node>`, and `--allow-quorum-loss` when the
 * cluster would lose its quorum. `node update plan` only reads. The lines of a log
 * come out with the secrets masked.
 *
 * `metrics` (spec 0107) reads the history of use that Proxmox keeps, of a node, a
 * guest or a storage, the guests that used the most and when each storage fills.
 * It only reads: there is no `--yes` and no `--dry-run`. The forecast is an estimate.
 *
 * The secret of a token comes from an environment variable, from stdin or from
 * the vault, never from an argument, and no output or log carries it. The run
 * log gets the start and end of each change, as NDJSON on stdout with
 * `--json`, as in the `docker` actions.
 *
 * `guest console` and `node console` (spec 0098) attach this terminal to a
 * machine or to a node, so they need a person in it and have no `--json`;
 * `--link` only reads the address of the console. They write no run log.
 *
 * Exit codes: 2 invalid input or missing confirmation, 4 vault or secret
 * missing, 5 the server refused, failed or did not answer, 6 connection or
 * guest not found, 7 the token or this user lacks permission, 130 confirmation
 * declined.
 */
import { error, type AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { confirm, readStdin } from "../core/cli/input.ts";
import { color } from "../core/cli/format.ts";
import type { Command, Context, OptionDefinition, Result } from "../core/cli/registry.ts";
import { alreadyGranted, connectionSaver, effectivePermissions, getRole, getUser, listAcl, listGroups, listRoles, listTokens, listUsers, passwordChangeRefused, planAclGrant, planAclRevoke, planGroupCreate, planGroupRemoval, planGroupSet, planRoleCreate, planRoleRemoval, planRoleSet, planTokenCreate, planTokenRemoval, planTokenSet, planUserCreate, planUserRemoval, planUserSet, requireAllowSelf, runAclGrant, runAclRevoke, runGroupCreate, runGroupRemoval, runGroupSet, runRoleCreate, runRoleRemoval, runRoleSet, runTokenCreate, runTokenRemoval, runTokenSet, runUserCreate, runUserRemoval, runUserSet, subjectText, type AccessToken, type AccessUserDetail, type AclEntry, type AclGrantPlan, type AclRevokePlan, type GroupRemovalPlan, type RoleSetPlan, type UserRemovalPlan, type UserValues } from "../proxmox/access.ts";
import { permissionText as tokenFixText } from "../proxmox/permission-state.ts";
import { markThisMachine, matchOf, requireThisMachine, thisMachineByVmid, thisMachineOf, THIS_MACHINE_OPTION } from "../proxmox/this-machine.ts";
import { ACTION_TIMEOUT_MS, planGuestAction, runGuestAction, type GuestAction, type GuestActionOptions, type GuestActionPlan } from "../proxmox/actions.ts";
import { getBackupJob, JOB_RUN_TIMEOUT_MS, KEEP_RULES, listBackupJobs, listUncoveredGuests, planJobCreation, planJobRemoval, planJobRun, planJobUpdate, retentionText, runJobCreation, runJobRemoval, runJobRun, runJobUpdate, selectionText, type BackupJob, type JobCreateRequest, type JobGuest, type JobNodeResult, type JobOptions, type JobRetention, type JobRunRequest, type JobUpdateRequest } from "../proxmox/backup-jobs.ts";
import { BACKUP_COMPRESSIONS, BACKUP_MODES, COPY_TIMEOUT_MS, listBackups, planBackup, planBackupRemoval, planBackupUpdate, planRestore, runBackup, runBackupRemoval, runBackupUpdate, runRestore, type BackupCreateRequest, type BackupRestoreRequest, type BackupUpdateRequest, type FieldChange, type InstantRequest, type ProxmoxBackup } from "../proxmox/backups.ts";
import { CLOUDINIT_CUSTOM_PARTS, CLOUDINIT_DUMP_TYPES, dumpCloudInit, planCloudInitDrive, planCloudInitRegenerate, planCloudInitSet, readCloudInitWithFiles, runCloudInitDrive, runCloudInitRegenerate, runCloudInitSet, type CloudInitChange, type CloudInitDriveRequest, type CloudInitSetRequest, type CloudInitValue, type CloudInitWithFiles } from "../proxmox/cloudinit.ts";
import { clusterOptionDefault, CONSOLE_VIEWERS, getClusterOptions, getClusterStatus, getHaGroup, getHaResource, getHaStatus, getJoinInfo, groupNodesText, GROUPS_GONE, HA_SHUTDOWN_POLICIES, HA_STATES, joinCommand, listHaGroups, listHaResources, MIGRATION_TYPES, planClusterCreate, planClusterJoin, planClusterOptions, planHaGroupCreate, planHaGroupRemoval, planHaGroupSet, planHaMove, planHaResourceAdd, planHaResourceRemoval, planHaResourceSet, planNodeRemoval, requireClusterCreate, requireClusterJoin, requireNodeRemoval, requireTypedName, runClusterCreate, runClusterOptions, runHaGroupCreate, runHaGroupRemoval, runHaGroupSet, runHaMove, runHaResourceAdd, runHaResourceRemoval, runHaResourceSet, runNodeRemoval, type ClusterJoinPlan, type ClusterOptions, type ClusterOptionValues, type ClusterStatus, type HaGroup, type HaMove, type HaResource, type HaResourceValues, type JoinInfo } from "../proxmox/cluster.ts";
import { asksContainerLogin, attachGuestConsole, attachNodeConsole, containerLoginNote, noTerminalError, requireNode, type ConsoleDeps, type ConsoleEnd, type ConsoleKind, type ConsoleReason, type GuestConsole } from "../proxmox/console.ts";
import { addConnection, addHint, credentialName, editConnection, listConnections, openTransport, planConnection, planConnectionEdit, removeConnection, requireConnection, resolveConnection, testConnection, type AddConnectionInput, type ConnectionChange, type EditConnectionInput, type ProxmoxConnection, type ProxmoxDeps, INSECURE_WARNING } from "../proxmox/connections.ts";
import { listSnippets, listUploadTargets, planImageTemplate, planImageUpload, planSnippetRemoval, planSnippetWrite, readSnippet, requireOverwrite, requireSnippetForce, runImageTemplate, runImageUpload, runSnippetRemoval, runSnippetWrite, snippetsHint, usersText, type ImageTemplateRequest, type ImageUploadRequest, type SnippetRemovalRequest, type SnippetWriteRequest } from "../proxmox/files.ts";
import { DISK_FILESYSTEMS, DISK_POOL_KINDS, DISK_TIMEOUT_MS, diskLabel, listDiskPools, listDisks, planDiskInit, planDiskPoolCreate, planDiskPoolRemoval, planDiskWipe, poolLabel, readDisk, readDiskPool, requireWipeAllowed, runDiskInit, runDiskPoolCreate, runDiskPoolRemoval, runDiskWipe, ZFS_COMPRESSIONS, ZFS_RAID_LEVELS, type DiskDetail, type DiskIdentity, type DiskInfo, type DiskPlan, type DiskPoolCreatePlan, type DiskPoolDetail, type DiskPoolRemovalPlan, type DiskWipePlan, type ZfsDevice } from "../proxmox/disks.ts";
import { getGroup, getIpset, getSummary, GUEST_FILTERS, levelText, listAliases, listGroups as listFirewallGroups, listIpsets, listMacros, listRules, planAliasCreate, planAliasRemoval, planAliasSet, planFirewallOptions, planGroupCreate as planFirewallGroupCreate, planGroupRemoval as planFirewallGroupRemoval, planGroupSet as planFirewallGroupSet, planIpsetAdd, planIpsetCreate, planIpsetDelete, planIpsetRemoval, planRuleAdd, planRuleMove, planRuleRemoval, planRuleSet, readLog, requireAllowLockout, requireExpectedRules, requireIpsetRemoval, requireUnused, RULE_ACTIONS, RULE_DIRECTIONS, RULE_LOG_LEVELS, ruleText, runAliasCreate, runAliasRemoval, runAliasSet, runFirewallOptions, runGroupCreate as runFirewallGroupCreate, runGroupRemoval as runFirewallGroupRemoval, runGroupSet as runFirewallGroupSet, runIpsetAdd, runIpsetCreate, runIpsetDelete, runIpsetRemoval, runRuleAdd, runRuleMove, runRuleRemoval, runRuleSet, type FirewallRule, type FirewallScope, type FirewallSummary, type GuestFilterName, type LockoutPlan, type PortExposure, type RuleMovePlan, type RuleRemovalPlan, type RuleScope, type RuleSetPlan, type RuleValues, type UsePlan } from "../proxmox/firewall.ts";
import { planGuestResize, planGuestSet, runGuestResize, runGuestSet, type GuestResizeRequest, type GuestSetRequest } from "../proxmox/guest-config.ts";
import { DISK_BUSES, DISK_FORMATS, MOVE_TIMEOUT_MS, NIC_MODELS, planDiskAdd, planDiskMove, planDiskRemove, planNicAdd, planNicRemove, planNicSet, runDiskAdd, runDiskMove, runDiskRemove, runNicAdd, runNicRemove, runNicSet, type DiskAddRequest, type DiskMoveRequest, type DiskRemoveRequest, type NicAddRequest, type NicSetRequest } from "../proxmox/guest-hardware.ts";
import { planBootChange, planMediaChange, readBoot, runBootChange, runMediaChange, type MediaChangeRequest } from "../proxmox/guest-media.ts";
import { CHECKSUM_ALGORITHMS, IMAGE_TIMEOUT_MS, listCatalog, planImageDownload, planImageRemoval, runImageDownload, runImageRemoval, type ImageDownloadRequest, type ImageRemovalRequest } from "../proxmox/images.ts";
import { CLONE_TIMEOUT_MS, planClone, planGuestRemoval, runClone, runGuestRemoval, type CloneRequest } from "../proxmox/lifecycle.ts";
import { FORECAST_THRESHOLD, forecastStorage, GUEST_METRICS, METRIC_CONSOLIDATIONS, METRIC_POINTS, METRIC_POINTS_MAX, METRIC_TIMEFRAMES, NODE_METRICS, readGuestMetrics, readNodeMetrics, readStorageMetrics, STORAGE_METRICS, TOP_LIMIT, TOP_LIMIT_MAX, TOP_METRICS, topConsumers, type HistoryRequest, type MetricHistory, type MetricName, type MetricSeries, type MetricTrend, type MetricUnit, type StorageForecast, type TopConsumers } from "../proxmox/metrics.ts";
import { planMigration, requireLocalDisksOption, runMigration, type MigrationRequest } from "../proxmox/migrate.ts";
import { BOND_MODES, EDITABLE_NETWORK_TYPES, getNetworkInterface, listNetwork, NETWORK_TYPES, planNetworkApply, planNetworkCreate, planNetworkRemoval, planNetworkRevert, planNetworkSet, requireExpected, requireManagementPermission, runNetworkApply, runNetworkCreate, runNetworkRemoval, runNetworkRevert, runNetworkSet, type NetworkApplyRequest, type NetworkCreateRequest, type NetworkInterface, type NetworkInterfaceDetail, type NetworkPendingPlan, type NetworkSetRequest, type NetworkUse, type NetworkValues, type NodeNetworkState } from "../proxmox/network.ts";
import { ALL_IMAGE_KINDS, CREATE_TIMEOUT_MS, listBridges, listImages, OS_TYPES, planCtCreate, planVmCreate, runCtCreate, runVmCreate, VM_FIRMWARES, type CreateOptions, type CtCreateRequest, type GuestCreatePlan, type GuestCreateResult, type VmCreateRequest } from "../proxmox/provision.ts";
import { getGuest, GUEST_STATUSES, GUEST_TYPES, listGuests, listNodes, listStorage, type CloudInit, type CloudInitNetwork, type GuestFilter, type ProxmoxGuestDetail } from "../proxmox/resources.ts";
import { listNodeCertificates, listNodeServices, listNodeTasks, listNodeUpdates, LOG_LINES, LOG_LINES_MAX, planNodeDns, planNodePower, planNodeTimezone, planServiceAction, planUpdateRefresh, POWER_ACTIONS, readNode, readNodeDns, readNodeLog, readNodeTask, readNodeTime, readPackageChangelog, readUpdateGuide, REFRESH_TIMEOUT_MS, requirePowerAllowed, requireServiceAllowed, runNodeDns, runNodePower, runNodeTimezone, runServiceAction, runUpdateRefresh, SERVICE_ACTIONS, TASK_LIMIT, TASK_LIMIT_MAX, type NodeCertificate, type NodeDetail, type NodeGuest, type NodeTask, type NodeUpdate, type PowerAction, type PowerPlan, type ServiceAction, type UpdateGuide } from "../proxmox/node.ts";
import { listSnapshots, planSnapshotAction, runSnapshotAction, type SnapshotAction, type SnapshotActionRequest } from "../proxmox/snapshots.ts";
import { EDITABLE_STORAGE_TYPES, getStorage, listStorages, planStorageCreate, planStorageRemoval, planStorageSet, requireStorageForce, runStorageCreate, runStorageRemoval, runStorageSet, SMB_VERSIONS, STORAGE_CONTENTS, STORAGE_TYPES, type StorageCreateRequest, type StorageDefinition, type StorageDetail, type StorageFields, type StorageSetRequest, type StorageUse, type StorageValues } from "../proxmox/storage.ts";
import { ProxmoxError, type ProxmoxTransport } from "../proxmox/transport.ts";
import { openRunLog } from "../state/log.ts";
import { formatDuration } from "../system/info.ts";
import { formatBytes } from "../tailscale/status.ts";
import { DRY_RUN_OPTION } from "./execute.ts";
import { bulkCommand, nodeGuestsCommand, poolCommand, tagCommand } from "./proxmox-groups.ts";

const READ_CODES = [ExitCode.CONFIG, ExitCode.CREDENTIALS, ExitCode.NETWORK_OR_API, ExitCode.NOT_FOUND, ExitCode.PERMISSION];
const ACTION_CODES = [...READ_CODES, ExitCode.INTERRUPTED];

const CONNECTION_OPTION: OptionDefinition = { name: "--connection", aliases: ["-c"], description: "Connection to use; optional when there is only one.", argument: { name: "name" } };
const NODE_OPTION: OptionDefinition = { name: "--node", description: "Show only this node.", argument: { name: "node" } };
const YES_OPTION: OptionDefinition = { name: "--yes", aliases: ["-y"], description: "Do not ask for confirmation." };
/** Taken but never enough where the confirmation is typed: the answer asks for `--confirm` instead of refusing the option. */
const IGNORED_YES_OPTION: OptionDefinition = { ...YES_OPTION, hidden: true };
const timeoutOption = (ms: number): OptionDefinition => ({ name: "--timeout", description: `Seconds to wait for the Proxmox task (default ${ms / 1000}).`, argument: { name: "seconds" } });
const NAME_ARGUMENT = { name: "name", description: "Connection name.", required: true } as const;
const VMID_ARGUMENT = { name: "vmid", description: "Numeric id of the VM or container.", required: true } as const;

/** Exit code of each failure of the module; the API answers with the status of that code. */
export function asAppError(e: unknown): unknown {
  if (!(e instanceof ProxmoxError)) return e;
  const details = { kind: e.kind, ...e.details };
  if (e.kind === "not-found") return error.notFound(e.message, details);
  if (e.kind === "forbidden" || e.kind === "permission") return error.permission(e.message, details);
  return error.network(e.message, details);
}

/** Plain table: one header and one line per row, columns padded to the widest value. */
function table(header: string[], rows: string[][]): string {
  if (!rows.length) return "Nothing to show.";
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)));
  const line = (cells: string[]) => cells.map((c, i) => (i === cells.length - 1 ? c : c.padEnd(widths[i]!))).join("  ").trimEnd();
  return [line(header), ...rows.map(line)].join("\n");
}

const percent = (cpu: number | null) => (cpu === null ? "-" : `${(cpu * 100).toFixed(1)}%`);
const cpuText = (cpu: number | null, cores: number | null) => (cpu === null ? "-" : `${percent(cpu)}${cores === null ? "" : ` of ${cores}`}`);
const bytes = (value: number | null) => (value === null ? "-" : formatBytes(value));
const usageText = (used: number | null, total: number | null) => (used === null && total === null ? "-" : `${bytes(used)} / ${bytes(total)}`);
const uptimeText = (seconds: number | null) => (seconds ? formatDuration(seconds) : "-");

const textOption = (ctx: Context, name: string) => {
  const value = ctx.options[name];
  return typeof value === "string" ? value : undefined;
};

function choice<T extends string>(ctx: Context, name: string, values: readonly T[]): T | undefined {
  const value = textOption(ctx, name);
  if (value === undefined) return undefined;
  if (!(values as readonly string[]).includes(value)) throw error.usage(`Invalid --${name} "${value}". Use ${values.join(", ")}.`, { option: `--${name}` });
  return value as T;
}

/** Checks a vmid given as text. */
export function parseVmid(raw: string): number {
  if (!/^[1-9]\d{2,8}$/.test(raw)) throw error.usage(`Invalid vmid "${raw}". Use the number of the VM or container, 100 or higher.`, { argument: "vmid" });
  return Number(raw);
}

const vmidOf = (ctx: Context) => parseVmid(ctx.args[0] ?? "");

/** Id of a guest to create, given in an option. */
function newIdOf(ctx: Context, name: string): number | undefined {
  const raw = textOption(ctx, name);
  if (raw === undefined) return undefined;
  if (!/^[1-9]\d{2,8}$/.test(raw)) throw error.usage(`Invalid --${name} "${raw}". Use a number from 100 to 999999999.`, { option: `--${name}` });
  return Number(raw);
}

function timeoutOf(ctx: Context, fallback = ACTION_TIMEOUT_MS): number {
  const raw = textOption(ctx, "timeout");
  if (raw === undefined) return fallback;
  if (!/^[1-9]\d{0,4}$/.test(raw)) throw error.usage(`Invalid --timeout "${raw}". Use whole seconds, 1 to 99999.`, { option: "--timeout" });
  return Number(raw) * 1000;
}

/** Writes the start and the end of a change to the run log; `json` also prints them on stdout. */
export async function logged<T>(ctx: Pick<Context, "json">, action: string, item: string, work: (info: (message: string) => void) => Promise<T> | T): Promise<{ value: T; log: string }> {
  const log = openRunLog(`proxmox-${action.replaceAll(" ", "-")}`, { json: ctx.json });
  const started = Date.now();
  log.event({ item, action, status: "start" });
  try {
    const value = await work((message) => { log.event({ item, action, status: "info", message }); });
    log.event({ item, action, status: "ok", durationMs: Date.now() - started });
    return { value, log: log.path };
  } catch (e) {
    log.event({ item, action, status: "fail", durationMs: Date.now() - started, message: e instanceof Error ? e.message : String(e) });
    throw e;
  }
}

/** `run` of a command with the failures of the module turned into exit codes. */
const guarded = (run: (ctx: Context) => Promise<Result>) => async (ctx: Context): Promise<Result> => {
  try {
    return await run(ctx);
  } catch (e) {
    throw asAppError(e);
  }
};

/* ------------------------------------------------------------- Connections */

const connectionLine = (c: ProxmoxConnection) => (c.mode === "local" ? "pvesh on this machine" : `${c.url} with token ${c.tokenId}`);

/** Secret of `--<kind>-env` or `--<kind>-stdin`; undefined without either. */
async function secretFrom(ctx: Context, deps: ProxmoxDeps, kind: "token" | "password" = "token"): Promise<string | undefined> {
  const option = `--${kind}-env`;
  const variable = textOption(ctx, `${kind}-env`);
  const stdin = ctx.options[`${kind}-stdin`] === true;
  if (variable !== undefined && stdin) throw error.usage(`Use ${option} or --${kind}-stdin, not both.`, { option });
  if (variable !== undefined) {
    const value = (deps.env ?? process.env)[variable];
    // The name is not a secret, but someone may paste the secret here: it is not repeated.
    if (!value) throw error.usage(`The variable given in ${option} is not set. Pass the name of an environment variable, not the secret.`, { option });
    return value;
  }
  return stdin ? await (deps.readStdin ?? readStdin)() : undefined;
}

async function runAdd(ctx: Context, deps: ProxmoxDeps): Promise<Result> {
  const input: AddConnectionInput = {
    name: ctx.args[0]!,
    local: ctx.options.local === true,
    url: textOption(ctx, "url"),
    tokenId: textOption(ctx, "token-id"),
    secret: await secretFrom(ctx, deps),
    insecure: ctx.options.insecure === true,
  };
  const { connection } = planConnection(input, deps);
  const warning = connection.warning ? `\n! ${connection.warning}: the certificate of the server is not checked.` : "";
  if (ctx.options["dry-run"]) {
    const steps = [
      { id: "proxmox-connection-add", description: `Add connection ${connection.name}: ${connectionLine(connection)}` },
      ...(input.secret === undefined ? [] : [{ id: "proxmox-credential-save", description: `Save the token secret in the vault as ${credentialName(connection.name)}` }]),
    ];
    return { data: { dryRun: true, connection, steps }, text: steps.map((s) => `• ${s.description}`).join("\n") + warning };
  }
  const { value, log } = await logged(ctx, "connection add", connection.name, () => addConnection(input, deps));
  return {
    data: { connection: value, log },
    text: `✓ Added connection ${value.name}: ${connectionLine(value)}.${warning}\nCheck it with: ${manifest.bin} ${manifest.edition} proxmox connection test ${value.name}`,
  };
}

const EDIT_LABEL: Record<ConnectionChange["field"], string> = { url: "Address", tokenId: "Token id", tlsVerify: "Certificate check", secret: "Token secret" };
const changeValue = (field: ConnectionChange["field"], value: ConnectionChange["from"]) => (field === "tlsVerify" ? (value ? "on" : "off") : String(value ?? "-"));
const changeLine = (c: ConnectionChange) => `${EDIT_LABEL[c.field]}: ${changeValue(c.field, c.from)} → ${changeValue(c.field, c.to)}`;
/** Review of a new address: the stored token is sent to it from now on (spec 0120, FR-003). */
export const tokenGoesText = (url: string) => `! The stored token will be sent to ${url}.`;

async function runEdit(ctx: Context, deps: ProxmoxDeps): Promise<Result> {
  if (ctx.options.insecure === true && ctx.options.verify === true) throw error.usage("Use --insecure or --verify, not both.", { option: "--verify" });
  const input: EditConnectionInput = {
    name: ctx.args[0]!,
    url: textOption(ctx, "url"),
    tokenId: textOption(ctx, "token-id"),
    secret: await secretFrom(ctx, deps),
    insecure: ctx.options.insecure === true ? true : ctx.options.verify === true ? false : undefined,
  };
  const plan = planConnectionEdit(input, deps);
  const lines = plan.changes.map((c) => `• ${changeLine(c)}`);
  const review = [...(plan.tokenGoesTo ? [tokenGoesText(plan.tokenGoesTo)] : []), ...(plan.after.tlsVerify ? [] : plan.before.tlsVerify ? [`! ${INSECURE_WARNING}: the certificate of the server will not be checked.`] : [])];
  if (!plan.changed) return { data: { name: plan.before.name, changed: false, connection: plan.before }, text: `Nothing to change in connection ${plan.before.name}: the values given are the ones it has.` };
  const test = ctx.options["no-test"] !== true;
  if (ctx.options["dry-run"]) {
    const steps = [
      ...(test ? [{ id: "proxmox-connection-test", description: `Test the new data of ${plan.after.name}: read the version and the nodes of ${plan.after.url}` }] : []),
      { id: "proxmox-connection-edit", description: `Save connection ${plan.after.name}: ${plan.changes.map(changeLine).join("; ")}` },
    ];
    return {
      data: { dryRun: true, name: plan.before.name, changes: plan.changes, before: plan.before, after: plan.after, ...(plan.tokenGoesTo ? { tokenGoesTo: plan.tokenGoesTo } : {}), steps },
      text: [`Edit connection ${plan.before.name}:`, ...lines, ...review, ...(test ? ["The new data is tested before it is saved."] : ["! Saved without a test: the last test and the version are cleared."])].join("\n"),
    };
  }
  const { value, log } = await logged(ctx, "connection edit", plan.before.name, () => editConnection(input, { test }, deps));
  return {
    data: { ...value, log },
    text: [
      `✓ Saved connection ${value.connection.name}: ${connectionLine(value.connection)}.`,
      ...lines,
      ...review,
      value.tested ? `Tested: Proxmox VE ${value.tested.version}, ${value.tested.nodes} ${value.tested.nodes === 1 ? "node" : "nodes"}.` : `Not tested. Check it with: ${manifest.bin} ${manifest.edition} proxmox connection test ${value.connection.name}`,
    ].join("\n"),
  };
}

async function runRemove(ctx: Context, deps: ProxmoxDeps): Promise<Result> {
  const { name, mode } = requireConnection(ctx.args[0]!, deps);
  if (ctx.options["dry-run"]) {
    const steps = [
      { id: "proxmox-connection-remove", description: `Remove connection ${name}; the Proxmox server is not changed` },
      ...(mode === "api" ? [{ id: "proxmox-credential-remove", description: `Delete the credential ${credentialName(name)} from the vault` }] : []),
    ];
    return { data: { dryRun: true, name, steps }, text: steps.map((s) => `• ${s.description}`).join("\n") };
  }
  if (textOption(ctx, "confirm") !== name) throw error.usage(`Removing a connection needs its exact name: pass --confirm ${name}.`, { option: "--confirm" });
  const { log } = await logged(ctx, "connection remove", name, () => removeConnection(name, deps));
  return { data: { name, removed: true, log }, text: `✓ Removed connection ${name}. The Proxmox server was not changed.` };
}

function connectionCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox connection`;
  return {
    name: "connection",
    description: "List, add, edit, test or remove the registered Proxmox servers.",
    subcommands: [
      {
        name: "list",
        description: "Registered connections with address, token id, last test and version.",
        exitCodes: [ExitCode.CONFIG],
        examples: [`${bin} list`, `${bin} list --json`],
        run: guarded(async () => {
          const connections = listConnections(deps);
          return {
            data: { connections },
            text: connections.length
              ? table(["NAME", "MODE", "ADDRESS", "TOKEN", "VERSION", "TESTED", "WARNING"], connections.map((c) => [c.name, c.mode, c.url ?? "-", c.tokenId ?? "-", c.version ?? "-", c.testedAt ?? "never", c.warning ?? "-"]))
              : `No Proxmox connection yet. Add one with: ${addHint()}`,
          };
        }),
      },
      {
        name: "add",
        description: "Add a server by its API and a token, or this machine when it is a Proxmox node.",
        longDescription: "The token secret is read from an environment variable, from stdin or from the credential proxmox.<name> already in the vault, never from an argument. It is saved only in the encrypted vault.",
        arguments: [{ name: "name", description: "Name of the connection: lower-case letters, digits and hyphens, up to 32.", required: true }],
        options: [
          { name: "--url", description: "Address of the server, https://host[:port]; the default port is 8006.", argument: { name: "url" } },
          { name: "--token-id", description: "API token identifier, user@realm!id.", argument: { name: "id" } },
          { name: "--token-env", description: "Environment variable that holds the token secret.", argument: { name: "variable" } },
          { name: "--token-stdin", description: "Read the token secret from stdin." },
          { name: "--insecure", description: "Do not check the TLS certificate, for a self-signed one; the connection keeps a warning." },
          { name: "--local", description: "Use pvesh on this machine instead of the API; it must be a Proxmox node." },
          DRY_RUN_OPTION,
        ],
        exitCodes: [ExitCode.CONFIG, ExitCode.CREDENTIALS, ExitCode.NOT_FOUND, ExitCode.PERMISSION],
        examples: [
          `${bin} add home --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN`,
          `printf '%s' "$PVE_TOKEN" | ${bin} add home --url https://192.0.2.10 --token-id 'root@pam!setupvibe' --token-stdin --insecure`,
          `${bin} add node --local --dry-run`,
        ],
        run: guarded((ctx) => runAdd(ctx, deps)),
      },
      {
        name: "edit",
        description: "Change the address, the token or the certificate check of a connection.",
        longDescription: "Only what is given changes. The name does not change: it is the key of the history, of the addresses of the web and of the credential proxmox.<name> in the vault; to use another name, add a new connection. A local connection has nothing to edit. The new data is tested first, reading the version and the nodes; when the test fails nothing is saved, and --no-test saves anyway, clearing the last test. A new address means the stored token is sent to it, so check it. The token secret is read from an environment variable or from stdin, never from an argument, and goes only to the encrypted vault.",
        arguments: [NAME_ARGUMENT],
        options: [
          { name: "--url", description: "New address of the server, https://host[:port]; the default port is 8006.", argument: { name: "url" } },
          { name: "--token-id", description: "New API token identifier, user@realm!id.", argument: { name: "id" } },
          { name: "--token-env", description: "Environment variable that holds the new token secret.", argument: { name: "variable" } },
          { name: "--token-stdin", description: "Read the new token secret from stdin." },
          { name: "--insecure", description: "Stop checking the TLS certificate, for a self-signed or expired one; the connection keeps a warning." },
          { name: "--verify", description: "Check the TLS certificate again." },
          { name: "--no-test", description: "Save without testing the new data first; the last test and the version are cleared." },
          DRY_RUN_OPTION,
        ],
        exitCodes: [ExitCode.CONFIG, ExitCode.CREDENTIALS, ExitCode.NETWORK_OR_API, ExitCode.NOT_FOUND, ExitCode.PERMISSION],
        examples: [
          `${bin} edit home --url https://pve.example.com:8006 --dry-run`,
          `${bin} edit home --token-id 'root@pam!setupvibe2' --token-env PVE_TOKEN`,
          `${bin} edit home --insecure`,
          `${bin} edit home --verify --no-test`,
        ],
        run: guarded((ctx) => runEdit(ctx, deps)),
      },
      {
        name: "test",
        description: "Read the version and the nodes of a connection.",
        arguments: [NAME_ARGUMENT],
        exitCodes: READ_CODES,
        examples: [`${bin} test home`, `${bin} test home --json`],
        run: guarded(async (ctx) => {
          const tested = await testConnection(ctx.args[0]!, deps);
          const line = `${tested.connection}: Proxmox VE ${tested.version}, ${tested.nodes} ${tested.nodes === 1 ? "node" : "nodes"}`;
          // Spec 0121: a token that signs in without permission is not "connected" with zero VMs.
          if (tested.state === "no-permission") return { data: tested, text: `! ${line}, but the token has no permission to see what is there.\n${tokenFixText(tested.access!)}` };
          return { data: tested, text: `✓ ${line}.${tested.access?.checked === false ? "\n  The permissions of the token could not be read." : ""}` };
        }),
      },
      {
        name: "remove",
        description: "Remove a connection and its token secret; the server is not changed.",
        arguments: [NAME_ARGUMENT],
        options: [{ name: "--confirm", description: "Exact name of the connection to remove.", argument: { name: "name" } }, DRY_RUN_OPTION],
        exitCodes: [ExitCode.CONFIG, ExitCode.CREDENTIALS, ExitCode.NOT_FOUND, ExitCode.PERMISSION],
        examples: [`${bin} remove home --dry-run`, `${bin} remove home --confirm home`],
        run: guarded((ctx) => runRemove(ctx, deps)),
      },
    ],
  };
}

/* ------------------------------------------------------------------- Reads */

/** Command that reads one connection: chooses it and opens its transport. */
function readCommand(deps: ProxmoxDeps, definition: Omit<Command, "run" | "exitCodes">, read: (transport: ProxmoxTransport, connection: string, ctx: Context) => Promise<Result>): Command {
  return {
    ...definition,
    options: [CONNECTION_OPTION, ...(definition.options ?? [])],
    exitCodes: READ_CODES,
    run: guarded(async (ctx) => {
      const connection = resolveConnection(textOption(ctx, "connection"), deps);
      return read(openTransport(connection, deps), connection.name, ctx);
    }),
  };
}

const bootText = (order: string[]) => order.join(", ") || "the default of Proxmox";

const keyCount = (count: number) => `${count} SSH ${count === 1 ? "key" : "keys"}`;

/** Line of the cloud-init in the detail; null on a guest that does not use it. */
function cloudInitLine(c: CloudInit | null): string | null {
  if (!c) return null;
  const set = c.user !== null || c.passwordSet || c.sshKeys.length > 0 || c.networks.some((n) => n.configured) || c.nameserver !== null || c.searchdomain !== null || !c.upgrade || c.type !== null || c.custom !== null;
  return c.drive || set ? `${c.drive?.id ?? "no drive"}, ${c.user === null ? "default user" : `user ${c.user}`}, ${keyCount(c.sshKeys.length)}` : null;
}

const CONSOLE_KIND_TEXT: Record<ConsoleKind, string> = { container: "container", serial: "serial port and graphical", graphical: "graphical" };
const CONSOLE_REASON_TEXT: Record<ConsoleReason, string> = { stopped: "it is not running", template: "it is a template", "no-serial": "it has no serial port" };

const consoleText = ({ kind, reason }: GuestConsole) => `${CONSOLE_KIND_TEXT[kind]}, ${reason === null ? "text console available" : `no text console: ${CONSOLE_REASON_TEXT[reason]}`}`;

function guestText(g: ProxmoxGuestDetail): string {
  const indent = (block: string) => block.split("\n").map((l) => `  ${l}`).join("\n");
  const cloudInit = cloudInitLine(g.cloudInit);
  return [
    `${g.type === "vm" ? "VM" : "Container"} ${g.vmid} ${g.name}${g.template ? " (template)" : ""}`,
    `Status   ${g.status}`,
    `Node     ${g.node}`,
    `System   ${g.os ?? "-"}`,
    `CPU      ${percent(g.cpu)} of ${g.cores ?? "all"} cores`,
    `Memory   ${usageText(g.memUsedBytes, g.memTotalBytes)}`,
    `Uptime   ${uptimeText(g.uptimeSeconds)}`,
    `On boot  ${g.onBoot ? "yes" : "no"}`,
    ...(g.bootOrder ? [`Boot     ${bootText(g.bootOrder)}`] : []),
    ...(cloudInit === null ? [] : [`Cloud-init ${cloudInit}`]),
    `Console  ${consoleText(g.console)}`,
    `Tags     ${g.tags.join(", ") || "-"}`,
    "Disks",
    indent(table(["ID", "SOURCE", "SIZE", "MOUNT"], [
      ...g.disks.map((d) => [d.id, d.source, bytes(d.sizeBytes), d.cdrom ? "cdrom" : (d.mountPoint ?? "-")]),
      // A detached volume still takes space: it is listed so it can be found and removed.
      ...g.unusedDisks.map((d) => [d.id, d.volume, "-", "unused"]),
    ])),
    "Networks",
    indent(table(["ID", "MODEL", "MAC", "BRIDGE", "VLAN", "IP"], g.networks.map((n) => [n.id, n.model ?? "-", n.mac ?? "-", n.bridge ?? "-", n.vlan === null ? "-" : String(n.vlan), n.ip ?? n.ip6 ?? "-"]))),
  ].join("\n");
}

/* ----------------------------------------------------------------- Actions */

const ACTION_TEXT: Record<GuestAction, { verb: string; description: string }> = {
  start: { verb: "Start", description: "Start a VM or container." },
  shutdown: { verb: "Shut down", description: "Ask the guest system to shut down cleanly." },
  stop: { verb: "Stop", description: "Cut the power of a VM or container at once; unsaved data is lost." },
  reboot: { verb: "Reboot", description: "Reboot a VM or container cleanly." },
  suspend: { verb: "Suspend", description: "Pause a VM in memory." },
  resume: { verb: "Resume", description: "Resume a paused VM." },
};

/** Actions that take this machine down when it is the guest (spec 0121). */
const GUARDED_ACTIONS: readonly GuestAction[] = ["shutdown", "stop", "reboot", "suspend"];

const targetText = (p: GuestActionPlan) => `${p.type} ${p.vmid} (${p.name || "no name"})`;

async function runAction(ctx: Context, deps: ProxmoxDeps, action: GuestAction): Promise<Result> {
  const vmid = vmidOf(ctx);
  const timeoutMs = timeoutOf(ctx);
  const connection = resolveConnection(textOption(ctx, "connection"), deps);
  const transport = openTransport(connection, deps, { writeTimeoutMs: timeoutMs });
  const request = { connection: connection.name, vmid, action };
  const found = await planGuestAction(transport, request);
  // Spec 0121: the VM where SetupVibe runs is recognised by its MAC before an action that takes it down.
  const mac = GUARDED_ACTIONS.includes(action) && !found.noop ? await thisMachineOf(transport, found) : null;
  const plan = mac ? { ...found, thisMachine: true, mac } : found;
  const { verb } = ACTION_TEXT[action];
  const unchanged = `${targetText(plan)} is already ${plan.status}: nothing to do.`;

  if (ctx.options["dry-run"]) {
    const steps = plan.noop ? [] : [{ id: `proxmox-guest-${action}`, description: `${verb} ${targetText(plan)} on node ${plan.node}` }];
    const lines = [
      plan.noop ? `• ${unchanged}` : `• ${steps[0]!.description}`,
      `  Connection  ${plan.connection}`,
      `  Node        ${plan.node}`,
      `  Status      ${plan.status}`,
      `  Request     ${plan.method} ${plan.path}`,
      ...(mac ? [`! This is this machine, the VM where SetupVibe runs (card ${mac}): the panel goes down. The run asks its name with --this-machine.`] : []),
    ];
    return { data: { dryRun: true, plan, steps }, text: lines.join("\n") };
  }
  if (mac) requireThisMachine({ vmid, name: plan.name, type: plan.type, mac }, action, textOption(ctx, "this-machine"));
  if (plan.noop) return { data: { plan, changed: false, upid: null, exitStatus: null, status: plan.status }, text: `• ${unchanged}` };

  if (action === "stop") {
    if (textOption(ctx, "confirm") !== String(vmid)) throw error.usage(`stop cuts the power of ${targetText(plan)} on ${plan.node}: pass --confirm ${vmid}, or use shutdown.`, { option: "--confirm" });
  } else if (!ctx.options.yes) {
    if (!ctx.interactive) throw error.usage(`${verb} ${targetText(plan)} needs confirmation. Pass --yes in non-interactive runs.`, { option: "--yes" });
    if (!(await confirm(`${verb} ${targetText(plan)}, now ${plan.status}, on node ${plan.node} of ${plan.connection}?`))) return { code: ExitCode.INTERRUPTED, data: {}, text: "Cancelled." };
  }

  const { value: result, log } = await logged(ctx, `guest ${action}`, `${plan.connection}/${vmid}`, (info) => runGuestAction(transport, request, {
    timeoutMs, now: deps.clock, sleep: deps.sleep,
    onTask: (upid) => {
      info(`Task ${upid}`);
      if (!ctx.json) ctx.stderr(`Task ${upid} started; waiting up to ${timeoutMs / 1000} s.`);
    },
  }));
  if (!result.changed) return { data: { ...result, log }, text: `• ${targetText(result.plan)} is already ${result.status}: nothing to do.` };
  return { data: { ...result, log }, text: `✓ ${verb} ${targetText(plan)}: ${result.exitStatus}, now ${result.status}.\n  Task ${result.upid}` };
}

function actionCommand(deps: ProxmoxDeps, action: GuestAction): Command {
  const bin = `${manifest.bin} proxmox guest ${action} 100`;
  const confirmation: OptionDefinition = action === "stop"
    ? { name: "--confirm", description: "The vmid again, to confirm the forced stop.", argument: { name: "vmid" } }
    : YES_OPTION;
  return {
    name: action,
    description: ACTION_TEXT[action].description,
    arguments: [VMID_ARGUMENT],
    options: [CONNECTION_OPTION, timeoutOption(ACTION_TIMEOUT_MS), confirmation, ...(GUARDED_ACTIONS.includes(action) ? [THIS_MACHINE_OPTION] : []), DRY_RUN_OPTION],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} ${action === "stop" ? "--confirm 100" : "--yes"} --json`, ...(action === "shutdown" ? [`${bin} --yes --this-machine painel`] : [])],
    run: guarded((ctx) => runAction(ctx, deps, action)),
  };
}

/* ----------------------------------------------------------------- Console */

const LINK_OPTION: OptionDefinition = { name: "--link", description: "Show the address in the web interface of Proxmox instead of opening a session; with --json, as data." };

/** Lines of `--link`: the address, or why there is none, and the command of the text session. */
const linkLines = (url: string | null, command: string | null) => [
  `Address  ${url ?? "-"}`,
  ...(command === null ? [] : [`Terminal ${command}`]),
  url === null ? "! There is no address: this connection is local and Proxmox did not tell the one of the node." : "The web interface of Proxmox asks for its own login.",
];

function sessionResult(target: string, end: ConsoleEnd): Result {
  // The machine may have left the cursor in the middle of a line.
  if (end.ended === "error") return { code: (end.exitCode ?? ExitCode.NETWORK_OR_API) as ExitCode, data: end, text: `\n✗ The console of ${target} failed: ${end.message}.` };
  if (end.ended === "not-needed") return { data: end, text: `• This terminal is already on ${target}: no session was opened.` };
  return { data: end, text: `\n✓ ${end.ended === "escape" ? `Left the console of ${target}.` : `The console of ${target} was closed by the other side, or the connection dropped.`}` };
}

/**
 * A console command: `--link` only reads, and without it the terminal is
 * attached. The session writes no run log and is not an operation: what goes
 * through it, and its ticket, belong to the person in the terminal.
 */
function consoleCommand(deps: ProxmoxDeps & ConsoleDeps, definition: Omit<Command, "run" | "exitCodes" | "interactive" | "options">, link: (transport: ProxmoxTransport, connection: string, ctx: Context) => Promise<Result>, session: (connection: ProxmoxConnection, ctx: Context) => Promise<Result>): Command {
  return {
    ...definition,
    options: [CONNECTION_OPTION, LINK_OPTION],
    interactive: true,
    exitCodes: READ_CODES,
    run: guarded(async (ctx) => {
      const linked = ctx.options.link === true;
      if (!linked && ctx.json) throw error.usage("A console session has no JSON output. Use --link --json to get its address as data.", { option: "--json" });
      if (!linked && !ctx.interactive) throw noTerminalError();
      const connection = resolveConnection(textOption(ctx, "connection"), deps);
      return linked ? link(openTransport(connection, deps), connection.name, ctx) : session(connection, ctx);
    }),
  };
}

function guestConsoleCommand(deps: ProxmoxDeps & ConsoleDeps): Command {
  const bin = `${manifest.bin} proxmox guest console`;
  return consoleCommand(deps, {
    name: "console",
    description: "Open the text console of a container, or of a VM with a serial port, in this terminal, or show the address of its console.",
    longDescription: "Through the API, Ctrl+] leaves the session. On the node itself, qm terminal and pct console run with their own keys, which are shown first, and a container in the shell console mode leaves with exit. A container in the other modes asks for its login. A VM without a serial port only has the graphical console: use --link.",
    arguments: [VMID_ARGUMENT],
    examples: [`${bin} 200`, `${bin} 100 --link`, `${bin} 100 --link --json`],
  }, async (transport, connection, ctx) => {
    const { vmid, name, type, node, console: access } = await getGuest(transport, connection, vmidOf(ctx));
    return {
      data: { connection, vmid, name, node, console: access },
      text: [`${type === "vm" ? "VM" : "Container"} ${vmid} ${name}`, `Console  ${consoleText(access)}`, ...linkLines(access.url, access.command), ...(asksContainerLogin(access) ? [containerLoginNote(vmid)] : [])].join("\n"),
    };
  }, async (connection, ctx) => {
    const vmid = vmidOf(ctx);
    return sessionResult(`guest ${vmid}`, await attachGuestConsole(connection, vmid, deps));
  });
}

function nodeConsoleCommand(deps: ProxmoxDeps & ConsoleDeps): Command {
  const bin = `${manifest.bin} proxmox node console`;
  return consoleCommand(deps, {
    name: "console",
    description: "Open the shell of a node in this terminal, or show the address of its shell.",
    longDescription: "The session goes through the API, and Ctrl+] leaves it. With an API token, the node asks for the login of one of its users. A local connection is already on its node.",
    arguments: [{ name: "node", description: "Name of the node.", required: true }],
    examples: [`${bin} pve1`, `${bin} pve1 --link`, `${bin} pve1 --link --json`],
  }, async (transport, connection, ctx) => {
    const node = await requireNode(transport, connection, ctx.args[0]!);
    return { data: { connection, node: node.name, console: node.console }, text: [`Node     ${node.name}, ${node.status}`, ...linkLines(node.console.url, node.console.command)].join("\n") };
  }, async (connection, ctx) => {
    const name = ctx.args[0]!;
    return sessionResult(`node ${name}`, await attachNodeConsole(connection, name, deps));
  });
}

/* -------------------------- Snapshots, clone, removal, backups, migration */

/**
 * What every plan of these writes has; `vmid` is null on a backup of an unknown
 * guest and, with `node`, absent on a backup job, which belongs to the cluster.
 * The run of a job has one request per node, in `runs`.
 */
type ChangePlan = (InstantRequest | { runs: InstantRequest[] }) & { connection: string; node?: string | null; vmid?: number | null; warning?: string | null };

/** What every result of these writes has; without a task there is no `upid`. */
interface WriteResult {
  changed: boolean;
  upid?: string;
  exitStatus?: string;
}

/** One write of specs 0091 to 0096: how it is planned, shown, confirmed, run and reported. */
interface Change<P extends ChangePlan, R extends WriteResult> {
  /** Command path after `proxmox`, such as `snapshot create`. */
  action: string;
  /** Limit of the Proxmox task; absent on a write that has none. */
  timeoutMs?: number;
  /** What the run log names, when it is not the guest. */
  item?: string;
  plan(transport: ProxmoxTransport, connection: string): Promise<P>;
  /** Refuses a plan that can be shown but not run. */
  check?(plan: P): void;
  /** Says that nothing would change; null when something would. */
  unchanged?(plan: P): string | null;
  /** One line with the whole action. */
  describe(plan: P): string;
  /** Lines of the plan, label and value. */
  details(plan: P): Array<[string, string]>;
  /** What a person has to see before the question, when it does not fit in it. */
  preview?(plan: P): string;
  /** Text that must come in `--confirm`, for what deletes data; without it the action takes `--yes`. */
  typed?: string | ((plan: P) => string | undefined);
  /** Option that brings it, when it is not `--confirm`. */
  typedOption?: "--confirm-name";
  /** Spec 0121: the guarded action when the plan would take down the VM where SetupVibe runs; null when it would not. */
  thisMachine?(plan: P): string | null;
  /** `shown` is the plan the person accepted at the prompt. */
  run(transport: ProxmoxTransport, connection: string, options: GuestActionOptions, shown?: P): Promise<R>;
  /** Exit code and text of a result where a part failed; undefined when all of it worked. */
  failure?(result: R): { code: ExitCode; text: string } | undefined;
  done(result: R): string;
}

async function runChange<P extends ChangePlan, R extends WriteResult>(ctx: Context, deps: ProxmoxDeps, change: Change<P, R>): Promise<Result> {
  const { action, timeoutMs } = change;
  const connection = resolveConnection(textOption(ctx, "connection"), deps);
  const transport = openTransport(connection, deps, { writeTimeoutMs: timeoutMs });
  const planned = await change.plan(transport, connection.name);
  const guard = change.thisMachine?.(planned) ?? null;
  const mine = guard && planned.vmid != null ? await thisMachineByVmid(transport, connection.name, planned.vmid) : null;
  const plan: P = mine ? { ...planned, thisMachine: true, mac: mine.mac } : planned;
  const description = change.describe(plan);
  const typed = typeof change.typed === "function" ? change.typed(plan) : change.typed;
  const unchanged = change.unchanged?.(plan);
  if (unchanged) {
    return { data: ctx.options["dry-run"] ? { dryRun: true, plan, steps: [] } : { plan, changed: false }, text: `• ${unchanged}` };
  }

  if (ctx.options["dry-run"]) {
    const sent: ChangePlan = plan;
    const requests = "runs" in sent ? sent.runs : [sent];
    const details: Array<[string, string]> = [["Connection", plan.connection], ...(plan.node ? [["Node", plan.node] as [string, string]] : []), ...change.details(plan), ...requests.map((r): [string, string] => ["Request", `${r.method} ${r.path}`])];
    const lines = [`• ${description}`, ...details.map(([label, value]) => `  ${label.padEnd(11)} ${value}`), ...(plan.warning ? [`! ${plan.warning}`] : []), ...(mine ? [`! This is this machine, the VM where SetupVibe runs (card ${mine.mac}): the panel goes down. The run asks its name with --this-machine.`] : [])];
    return { data: { dryRun: true, plan, steps: [{ id: `proxmox-${action.replaceAll(" ", "-")}`, description }] }, text: lines.join("\n") };
  }

  change.check?.(plan);
  if (mine) requireThisMachine(mine, guard!, textOption(ctx, "this-machine"));
  let shown: P | undefined;
  if (typed !== undefined) {
    const option = change.typedOption ?? "--confirm";
    if (textOption(ctx, option.slice(2)) !== typed) throw error.usage(`${description}. ${plan.warning ?? ""} To go on, pass ${option} ${typed}.`, { option });
  } else if (!ctx.options.yes) {
    if (!ctx.interactive) throw error.usage(`${description} needs confirmation. Pass --yes in non-interactive runs.`, { option: "--yes" });
    if (change.preview) ctx.stderr(change.preview(plan));
    if (!(await confirm(`${description}, on ${plan.node ? `node ${plan.node} of ` : ""}${plan.connection}?${plan.warning ? ` ${plan.warning}` : ""}`))) return { code: ExitCode.INTERRUPTED, data: {}, text: "Cancelled." };
    shown = plan;
  }

  const { value: result, log } = await logged(ctx, action, `${plan.connection}/${change.item ?? plan.vmid ?? "backup"}`, async (info) => {
    const value = await change.run(transport, connection.name, {
      timeoutMs, now: deps.clock, sleep: deps.sleep,
      onTask: (upid) => {
        info(`Task ${upid}`);
        if (!ctx.json) ctx.stderr(`Task ${upid} started; waiting up to ${(timeoutMs ?? ACTION_TIMEOUT_MS) / 1000} s.`);
      },
    }, shown);
    const failure = change.failure?.(value);
    if (failure) info(failure.text);
    return value;
  });
  const failure = change.failure?.(result);
  if (failure) return { code: failure.code, data: { ...result, log }, text: `✗ ${failure.text}` };
  // A change that was ahead in the queue may have done the same.
  if (!result.changed) return { data: { ...result, log }, text: `• ${description}: it already was as asked, so nothing was sent.` };
  return { data: { ...result, log }, text: `✓ ${change.done(result)}${result.upid ? `\n  Task ${result.upid}: ${result.exitStatus}` : ""}` };
}

const guestLabel = (type: string, vmid: number, name: string) => `${type} ${vmid} (${name || "no name"})`;

const SNAPSHOT_TEXT: Record<SnapshotAction, { verb: string; done: string; description: string }> = {
  create: { verb: "Create snapshot", done: "Created snapshot", description: "Take a snapshot of a VM or container." },
  rollback: { verb: "Roll back to snapshot", done: "Rolled back to snapshot", description: "Take a VM or container back to a snapshot; what changed after it is lost." },
  remove: { verb: "Remove snapshot", done: "Removed snapshot", description: "Delete a snapshot; the VM or container keeps its present state." },
};

function runSnapshot(ctx: Context, deps: ProxmoxDeps, action: SnapshotAction): Promise<Result> {
  const vmid = vmidOf(ctx);
  const name = ctx.args[1] ?? "";
  const { verb, done } = SNAPSHOT_TEXT[action];
  const request = (connection: string): SnapshotActionRequest => ({ connection, vmid, action, name, description: textOption(ctx, "description"), vmstate: ctx.options.vmstate === true });
  return runChange(ctx, deps, {
    action: `snapshot ${action}`,
    timeoutMs: timeoutOf(ctx),
    plan: (transport, connection) => planSnapshotAction(transport, request(connection)),
    describe: (p) => `${verb} ${p.name} of ${guestLabel(p.type, p.vmid, p.guestName)}`,
    details: (p) => [
      ["Status", p.status],
      ...(action === "create" ? [["Description", p.description ?? "-"], ["Memory", p.vmstate ? "kept" : "not kept"]] as Array<[string, string]> : []),
    ],
    typed: action === "create" ? undefined : name,
    thisMachine: (p) => (action === "rollback" && p.status === "running" ? "rollback" : null),
    run: (transport, connection, options) => runSnapshotAction(transport, request(connection), options),
    done: ({ plan, status }) => `${done} ${plan.name} of ${guestLabel(plan.type, plan.vmid, plan.guestName)}${status ? `, now ${status}` : ""}.`,
  });
}

function snapshotActionCommand(deps: ProxmoxDeps, action: SnapshotAction): Command {
  const bin = `${manifest.bin} proxmox snapshot ${action} 100 before-upgrade`;
  const create = action === "create";
  return {
    name: action,
    description: SNAPSHOT_TEXT[action].description,
    arguments: [VMID_ARGUMENT, { name: "name", description: create ? "Name of the snapshot: starts with a letter; letters, digits, hyphens and underscores, 2 to 40." : "Name of the snapshot.", required: true }],
    options: [
      CONNECTION_OPTION,
      ...(create ? [
        { name: "--description", description: "Text kept with the snapshot.", argument: { name: "text" } },
        { name: "--vmstate", description: "Also keep the memory; only for a running VM." },
      ] : []),
      timeoutOption(ACTION_TIMEOUT_MS),
      ...(create ? [YES_OPTION] : [{ name: "--confirm", description: "The snapshot name again, to confirm; --yes does not replace it.", argument: { name: "name" } }, IGNORED_YES_OPTION]),
      ...(action === "rollback" ? [THIS_MACHINE_OPTION] : []),
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} ${create ? "--description 'before the upgrade' --yes" : "--confirm before-upgrade"} --json`],
    run: guarded((ctx) => runSnapshot(ctx, deps, action)),
  };
}

function snapshotCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox snapshot`;
  return {
    name: "snapshot",
    description: "List, create, go back to or remove snapshots of a VM or container.",
    subcommands: [
      readCommand(deps, {
        name: "list",
        description: "Snapshots with description, date, parent and whether they keep the memory, newest first.",
        arguments: [VMID_ARGUMENT],
        examples: [`${bin} list 100`, `${bin} list 100 --json`],
      }, async (transport, connection, ctx) => {
        const vmid = vmidOf(ctx);
        const snapshots = await listSnapshots(transport, connection, vmid);
        return {
          data: { connection, vmid, snapshots },
          text: snapshots.length
            ? table(["NAME", "CREATED", "PARENT", "MEMORY", "DESCRIPTION"], snapshots.map((s) => [s.name, s.createdAt ?? "-", s.parent ?? "-", s.vmstate ? "yes" : "no", s.description?.replace(/\s+/g, " ") ?? "-"]))
            : `No snapshot of ${vmid} yet.`,
        };
      }),
      ...(Object.keys(SNAPSHOT_TEXT) as SnapshotAction[]).map((action) => snapshotActionCommand(deps, action)),
    ],
  };
}

function cloneCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox guest clone`;
  return {
    name: "clone",
    description: "Copy a VM, container or template to a new one.",
    longDescription: "A linked clone shares the disks of its template and is the default for one; any other guest gets a full copy.",
    arguments: [VMID_ARGUMENT],
    options: [
      CONNECTION_OPTION,
      { name: "--name", description: "Name of the new guest: letters, digits, hyphens and dots.", argument: { name: "name" }, required: true },
      { name: "--newid", description: "Id of the new guest, 100 to 999999999; the next free one by default.", argument: { name: "vmid" } },
      { name: "--full", description: "Copy the disks; the default outside a template." },
      { name: "--linked", description: "Share the disks of the template; only from a template, where it is the default." },
      { name: "--target", description: "Node of the new guest; the node of the source by default.", argument: { name: "node" } },
      { name: "--storage", description: "Storage of the copied disks, only with a full clone.", argument: { name: "storage" } },
      timeoutOption(CLONE_TIMEOUT_MS),
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} 9000 --name web-02 --dry-run`, `${bin} 100 --name web-copy --newid 120 --full --target pve2 --storage local-lvm --yes`],
    run: guarded(async (ctx) => {
      const vmid = vmidOf(ctx);
      const name = textOption(ctx, "name");
      if (name === undefined) throw error.usage("Give the name of the new guest with --name.", { option: "--name" });
      const newid = newIdOf(ctx, "newid");
      if (ctx.options.full && ctx.options.linked) throw error.usage("Use --full or --linked, not both.", { option: "--linked" });
      const request = (connection: string): CloneRequest => ({
        connection, vmid, name, newid,
        mode: ctx.options.full ? "full" : ctx.options.linked ? "linked" : undefined,
        target: textOption(ctx, "target"), storage: textOption(ctx, "storage"),
      });
      return runChange(ctx, deps, {
        action: "guest clone",
        timeoutMs: timeoutOf(ctx, CLONE_TIMEOUT_MS),
        plan: (transport, connection) => planClone(transport, request(connection)),
        describe: (p) => `Clone ${guestLabel(p.type, p.vmid, p.name)} to ${p.newid} (${p.newName}), ${p.mode}`,
        details: (p) => [["Source", `${p.vmid}${p.template ? " (template)" : ""}`], ["New id", String(p.newid)], ["New name", p.newName], ["Mode", p.mode], ["Target", p.target], ["Storage", p.storage ?? "same as the source"]],
        // The id accepted at the prompt is the one used, even if a lower one became free.
        run: (transport, connection, options, shown) => runClone(transport, { ...request(connection), ...(shown ? { newid: shown.newid } : {}) }, options),
        done: ({ plan, guest }) => `Cloned ${guestLabel(plan.type, plan.vmid, plan.name)} to ${guestLabel(guest.type, guest.vmid, guest.name)} on node ${guest.node}, now ${guest.status}.`,
      });
    }),
  };
}

function guestRemoveCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox guest remove 102`;
  return {
    name: "remove",
    description: "Delete a stopped VM or container with its disks; it cannot be undone.",
    arguments: [VMID_ARGUMENT],
    options: [
      CONNECTION_OPTION,
      { name: "--purge", description: "Also clean backup jobs, replication and disks without a reference." },
      timeoutOption(ACTION_TIMEOUT_MS),
      { name: "--confirm", description: "The vmid again, to confirm; --yes does not replace it.", argument: { name: "vmid" } },
      IGNORED_YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --purge --confirm 102 --json`],
    run: guarded(async (ctx) => {
      const vmid = vmidOf(ctx);
      const request = (connection: string) => ({ connection, vmid, purge: ctx.options.purge === true });
      return runChange(ctx, deps, {
        action: "guest remove",
        timeoutMs: timeoutOf(ctx),
        plan: (transport, connection) => planGuestRemoval(transport, request(connection)),
        describe: (p) => `Remove ${guestLabel(p.type, p.vmid, p.name)}${p.template ? ", a template" : ""}`,
        details: (p) => [
          ["Status", p.status],
          ...(p.disks.length ? p.disks.map((d): [string, string] => ["Disk", `${d.id} ${d.source}${d.sizeBytes === null ? "" : ` (${bytes(d.sizeBytes)})`}`]) : [["Disk", "none"] as [string, string]]),
          ...(p.purge ? [["Purge", "backup jobs, replication and disks without a reference"] as [string, string]] : []),
        ],
        typed: String(vmid),
        run: (transport, connection, options) => runGuestRemoval(transport, request(connection), options),
        done: ({ plan }) => `Removed ${guestLabel(plan.type, plan.vmid, plan.name)} from node ${plan.node}.`,
      });
    }),
  };
}

function migrateCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox guest migrate 100`;
  return {
    name: "migrate",
    description: "Move a VM or container to another node of the cluster.",
    longDescription: "A running VM moves online. A running container is stopped, moved and started again.",
    arguments: [VMID_ARGUMENT],
    options: [
      CONNECTION_OPTION,
      { name: "--target", description: "Node that receives the guest.", argument: { name: "node" }, required: true },
      { name: "--with-local-disks", description: "Copy the disks that only exist on the present node; only for VMs." },
      { name: "--target-storage", description: "Storage of the disks on the target; the same as now by default.", argument: { name: "storage" } },
      timeoutOption(COPY_TIMEOUT_MS),
      YES_OPTION,
      THIS_MACHINE_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --target pve2 --dry-run`, `${bin} --target pve2 --with-local-disks --target-storage local-lvm --yes --json`],
    run: guarded(async (ctx) => {
      const vmid = vmidOf(ctx);
      const target = textOption(ctx, "target");
      if (!target) throw error.usage("Give the node that receives the guest with --target.", { option: "--target" });
      const request = (connection: string): MigrationRequest => ({ connection, vmid, target, withLocalDisks: ctx.options["with-local-disks"] === true, targetStorage: textOption(ctx, "target-storage") });
      return runChange(ctx, deps, {
        action: "guest migrate",
        timeoutMs: timeoutOf(ctx, COPY_TIMEOUT_MS),
        plan: (transport, connection) => planMigration(transport, request(connection)),
        check: requireLocalDisksOption,
        // An online migration keeps the VM running; a container restarts on the way.
        thisMachine: (p) => (p.mode === "restart" ? "migrate" : null),
        describe: (p) => `Migrate ${guestLabel(p.type, p.vmid, p.name)} from ${p.node} to ${p.target}, ${p.mode}`,
        details: (p) => [
          ["Status", p.status], ["Target", p.target], ["Mode", p.mode], ["Storage", p.targetStorage ?? "same as the source"],
          ...(p.localDisks === null ? [] : p.localDisks.length ? p.localDisks.map((d): [string, string] => ["Local disk", `${d.volid}${d.sizeBytes === null ? "" : ` (${bytes(d.sizeBytes)})`}, copied to ${p.target}`]) : [["Local disks", "none"] as [string, string]]),
        ],
        run: (transport, connection, options) => runMigration(transport, request(connection), options),
        done: ({ plan, node }) => node === plan.target
          ? `Migrated ${guestLabel(plan.type, plan.vmid, plan.name)} from ${plan.node} to ${node}.`
          : `Asked Proxmox to migrate ${guestLabel(plan.type, plan.vmid, plan.name)} to ${plan.target}; it is still on node ${node}, as happens under high availability.`,
      });
    }),
  };
}

/* -------------------------------------------------- Creation and resources */

const sizeOption = (name: string, description: string, argument = "MiB"): OptionDefinition => ({ name, description, argument: { name: argument } });

const createOptions = (ctx: Context) => ({
  node: textOption(ctx, "node"), storage: textOption(ctx, "storage"), disk: textOption(ctx, "disk"), vmid: newIdOf(ctx, "vmid"),
  cores: textOption(ctx, "cores"), memory: textOption(ctx, "memory"), bridge: textOption(ctx, "bridge"),
  onboot: ctx.options.onboot === true, start: ctx.options.start === true,
});

/** Options of both creations; `identity` comes after the node and `own` after the network. */
const createOptionDefinitions = (kind: string, defaults: { cores: number; memory: number }, identity: OptionDefinition[], own: OptionDefinition[]): OptionDefinition[] => [
  CONNECTION_OPTION,
  { name: "--node", description: `Node of the new ${kind}.`, argument: { name: "node" }, required: true },
  ...identity,
  { name: "--storage", description: `Storage of the disk, one that takes ${kind} disks.`, argument: { name: "storage" }, required: true },
  { ...sizeOption("--disk", "Size of the disk in whole GiB.", "GiB"), required: true },
  { name: "--vmid", description: `Id of the new ${kind}, 100 to 999999999; the next free one by default.`, argument: { name: "vmid" } },
  { name: "--cores", description: `CPU cores (default ${defaults.cores}).`, argument: { name: "n" } },
  sizeOption("--memory", `Memory in MiB, 16 or more (default ${defaults.memory}).`),
  { name: "--bridge", description: "Network bridge of the node (default vmbr0), as shown by `proxmox bridges`.", argument: { name: "bridge" } },
  ...own,
  { name: "--onboot", description: "Start it when the node boots." },
  { name: "--start", description: "Start it as soon as it is created." },
  timeoutOption(CREATE_TIMEOUT_MS),
  YES_OPTION,
  DRY_RUN_OPTION,
];

/** The steps that both creations share. */
function runCreation<P extends GuestCreatePlan, Q extends CreateOptions>(ctx: Context, deps: ProxmoxDeps, creation: {
  action: string;
  request(connection: string): Q;
  plan(transport: ProxmoxTransport, request: Q): Promise<P>;
  run(transport: ProxmoxTransport, request: Q, options: GuestActionOptions): Promise<GuestCreateResult<P>>;
  /** Lines that only this kind of guest has. */
  own(plan: P): Array<[string, string]>;
}): Promise<Result> {
  return runChange<P, GuestCreateResult<P>>(ctx, deps, {
    action: creation.action,
    timeoutMs: timeoutOf(ctx, CREATE_TIMEOUT_MS),
    plan: (transport, connection) => creation.plan(transport, creation.request(connection)),
    describe: (p) => `Create ${guestLabel(p.type, p.vmid, p.name)}`,
    details: (p) => [
      ["New id", String(p.vmid)], ["Name", p.name], ["Cores", String(p.cores)], ["Memory", `${p.memoryMiB} MiB`], ["Disk", `${p.diskGiB} GiB on ${p.storage}`], ["Bridge", p.bridge],
      ...creation.own(p),
      ["On boot", p.onBoot ? "yes" : "no"], ["Start now", p.start ? "yes" : "no"],
    ],
    // The id accepted at the prompt is the one used, even if a lower one became free.
    run: (transport, connection, options, shown) => creation.run(transport, { ...creation.request(connection), ...(shown ? { vmid: shown.vmid } : {}) }, options),
    done: ({ guest }) => `Created ${guestLabel(guest.type, guest.vmid, guest.name)} on node ${guest.node}, now ${guest.status}.`,
  });
}

function vmCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox vm create --node pve1 --name web01 --storage local-lvm --disk 32`;
  return {
    name: "vm",
    description: "Create a VM.",
    subcommands: [{
      name: "create",
      description: "Create a VM with a new disk, and an ISO to install from.",
      longDescription: "The ISO is one that `proxmox image list` shows. Without it the VM has no installation media. With --bios ovmf the EFI disk goes to the storage of the main one.",
      options: createOptionDefinitions("VM", { cores: 2, memory: 2048 }, [
        { name: "--name", description: "Name of the VM: letters, digits, hyphens and dots, up to 63.", argument: { name: "name" }, required: true },
      ], [
        { name: "--iso", description: "Volume of the installation ISO, such as local:iso/debian-13.iso.", argument: { name: "volume" } },
        { name: "--ostype", description: "Guest system (default l26, a present Linux).", argument: { name: "type", values: OS_TYPES } },
        { name: "--bios", description: "Firmware (default seabios); ovmf is UEFI.", argument: { name: "firmware", values: VM_FIRMWARES } },
        { name: "--agent", description: "Turn on the QEMU guest agent, which is installed inside the VM." },
        { name: "--description", description: "Text kept with the VM.", argument: { name: "text" } },
      ]),
      exitCodes: ACTION_CODES,
      examples: [`${bin} --iso local:iso/debian-13.iso --dry-run`, `${bin} --iso local:iso/debian-13.iso --cores 4 --memory 8192 --bios ovmf --agent --start --yes --json`],
      run: guarded(async (ctx) => {
        const options = { ...createOptions(ctx), name: textOption(ctx, "name"), iso: textOption(ctx, "iso"), ostype: choice(ctx, "ostype", OS_TYPES), bios: choice(ctx, "bios", VM_FIRMWARES), agent: ctx.options.agent === true, description: textOption(ctx, "description") };
        return runCreation(ctx, deps, {
          action: "vm create",
          request: (connection): VmCreateRequest => ({ connection, ...options }),
          plan: planVmCreate, run: runVmCreate,
          own: (p) => [["ISO", p.iso ?? "none"], ["System", p.ostype], ["Firmware", p.bios], ["Agent", p.agent ? "yes" : "no"], ["Description", p.description ?? "-"]],
        });
      }),
    }],
  };
}

function ctCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox ct create --node pve1 --hostname app01 --template local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst --storage local-lvm --disk 8`;
  return {
    name: "ct",
    description: "Create a container.",
    subcommands: [{
      name: "create",
      description: "Create a container from a template.",
      longDescription: "The template is one that `proxmox image list` shows. SetupVibe sets no password: the way in is the public key, or the console of the node.",
      options: createOptionDefinitions("container", { cores: 1, memory: 512 }, [
        { name: "--hostname", description: "Name of the container: letters, digits, hyphens and dots, up to 63.", argument: { name: "name" }, required: true },
        { name: "--template", description: "Volume of the container template, such as local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst.", argument: { name: "volume" }, required: true },
      ], [
        { name: "--ip", description: "Address: dhcp (default) or a fixed IPv4 with its mask, such as 192.168.1.50/24.", argument: { name: "address" } },
        { name: "--gateway", description: "IPv4 of the gateway, only with a fixed address.", argument: { name: "address" } },
        sizeOption("--swap", "Swap in MiB (default 512); 0 for none."),
        { name: "--ssh-public-key", description: "Public key of root, in the OpenSSH format.", argument: { name: "key" } },
        { name: "--privileged", description: "Root of the container is root of the node; it is unprivileged by default." },
        { name: "--nesting", description: "Allow containers inside it, as Docker needs." },
      ]),
      exitCodes: ACTION_CODES,
      examples: [`${bin} --dry-run`, `${bin} --ip 192.168.1.50/24 --gateway 192.168.1.1 --ssh-public-key "$(cat ~/.ssh/id_ed25519.pub)" --start --yes --json`],
      run: guarded(async (ctx) => {
        const options = {
          ...createOptions(ctx), name: textOption(ctx, "hostname"), template: textOption(ctx, "template"), swap: textOption(ctx, "swap"), ip: textOption(ctx, "ip"), gateway: textOption(ctx, "gateway"),
          sshPublicKey: textOption(ctx, "ssh-public-key"), privileged: ctx.options.privileged === true, nesting: ctx.options.nesting === true,
        };
        return runCreation(ctx, deps, {
          action: "ct create",
          request: (connection): CtCreateRequest => ({ connection, ...options }),
          plan: planCtCreate, run: runCtCreate,
          own: (p) => [
            ["Template", p.template], ["Swap", `${p.swapMiB} MiB`], ["Address", p.ip], ["Gateway", p.gateway ?? "-"], ["Public key", p.sshPublicKey ?? "none"],
            ["Isolation", p.unprivileged ? "unprivileged" : "privileged"], ["Nesting", p.nesting ? "yes" : "no"],
          ],
        });
      }),
    }],
  };
}

function guestSetCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox guest set 100`;
  return {
    name: "set",
    description: "Change cores, memory, name, description or start on boot of a VM or container; only what is different is sent.",
    arguments: [VMID_ARGUMENT],
    options: [
      CONNECTION_OPTION,
      { name: "--cores", description: "CPU cores.", argument: { name: "n" } },
      sizeOption("--memory", "Memory in MiB, 16 or more."),
      sizeOption("--swap", "Swap in MiB, only for containers; 0 for none."),
      { name: "--name", description: "Name of the VM, or hostname of the container.", argument: { name: "name" } },
      { name: "--description", description: "Text kept with the guest; an empty text erases it.", argument: { name: "text" } },
      { name: "--onboot", description: "Whether it starts when the node boots.", argument: { name: "state", values: ["true", "false"] } },
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --cores 4 --memory 4096 --dry-run`, `${bin} --name web02 --onboot true --yes --json`],
    run: guarded(async (ctx) => {
      const vmid = vmidOf(ctx);
      const onboot = choice(ctx, "onboot", ["true", "false"]);
      const request = (connection: string): GuestSetRequest => ({
        connection, vmid, cores: textOption(ctx, "cores"), memory: textOption(ctx, "memory"), swap: textOption(ctx, "swap"),
        name: textOption(ctx, "name"), description: textOption(ctx, "description"), onboot: onboot === undefined ? undefined : onboot === "true",
      });
      return runChange(ctx, deps, {
        action: "guest set",
        plan: (transport, connection) => planGuestSet(transport, request(connection)),
        unchanged: (p) => (p.changes.length ? null : `${guestLabel(p.type, p.vmid, p.name)} already has these values: nothing to do.`),
        describe: (p) => `Update ${guestLabel(p.type, p.vmid, p.name)}`,
        details: (p) => [["Status", p.status], ...changeLines(p.changes)],
        run: (transport, connection) => runGuestSet(transport, request(connection)),
        done: ({ plan }) => `Updated ${guestLabel(plan.type, plan.vmid, plan.name)}: ${changeLines(plan.changes).map(([label, value]) => `${label.toLowerCase()} ${value}`).join("; ")}.`,
      });
    }),
  };
}

function guestResizeCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox guest resize 100 --disk scsi0`;
  return {
    name: "resize",
    description: "Make a disk of a VM or container larger; it cannot be made smaller afterwards.",
    longDescription: "In a VM, the partition and the file system inside it are made larger apart. In a container, Proxmox does it.",
    arguments: [VMID_ARGUMENT],
    options: [
      CONNECTION_OPTION,
      { name: "--disk", description: "Disk, as shown by `guest show`: scsi0, rootfs.", argument: { name: "disk" }, required: true },
      // The parser repeats this name when the value looks like an option, as -5G does.
      { name: "--size", description: "Final size in whole GiB, such as 50G, or how much to add, such as +10G.", argument: { name: "50G|+10G" }, required: true },
      timeoutOption(ACTION_TIMEOUT_MS),
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --size +10G --dry-run`, `${bin} --size 50G --yes --json`],
    run: guarded(async (ctx) => {
      const vmid = vmidOf(ctx);
      const request = (connection: string): GuestResizeRequest => ({ connection, vmid, disk: textOption(ctx, "disk"), size: textOption(ctx, "size") });
      return runChange(ctx, deps, {
        action: "guest resize",
        timeoutMs: timeoutOf(ctx),
        plan: (transport, connection) => planGuestResize(transport, request(connection)),
        describe: (p) => `Resize ${p.disk} of ${guestLabel(p.type, p.vmid, p.name)}`,
        details: (p) => [["Status", p.status], ["Disk", p.disk], ["Size", `${p.currentGiB} → ${p.nextGiB} GiB`]],
        run: (transport, connection, options) => runGuestResize(transport, request(connection), options),
        done: ({ plan, disk }) => `Resized ${plan.disk} of ${guestLabel(plan.type, plan.vmid, plan.name)}${disk ? `, now ${bytes(disk.sizeBytes)}` : ""}.`,
      });
    }),
  };
}

/* ---------------------------------------------- Disks, network cards, images */

function diskAddCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox guest disk add`;
  return {
    name: "add",
    description: "Add a disk to a VM, or a mount point to a container.",
    longDescription: "The disk goes to the first free position. In a VM, the partition and the file system inside it are made apart.",
    arguments: [VMID_ARGUMENT],
    options: [
      CONNECTION_OPTION,
      { name: "--storage", description: "Storage of the disk, one that takes disks of this kind of guest.", argument: { name: "storage" }, required: true },
      { ...sizeOption("--size", "Size of the disk in whole GiB.", "GiB"), required: true },
      { name: "--bus", description: "Bus of the disk, only for VMs (default scsi).", argument: { name: "bus", values: DISK_BUSES } },
      { name: "--ssd", description: "Tell the system that it is a solid state disk; only for VMs, on scsi or sata." },
      { name: "--discard", description: "Give the space that the system frees back to the storage; only for VMs." },
      { name: "--path", description: "Where the disk is mounted, such as /data; only for containers, which need it.", argument: { name: "path" } },
      { name: "--no-backup", description: "Leave the disk out of the backups; only for containers." },
      timeoutOption(CREATE_TIMEOUT_MS),
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} 100 --storage local-lvm --size 50 --dry-run`, `${bin} 100 --storage local-lvm --size 50 --ssd --discard --yes`, `${bin} 102 --storage local-lvm --size 8 --path /data --yes --json`],
    run: guarded(async (ctx) => {
      const vmid = vmidOf(ctx);
      const bus = choice(ctx, "bus", DISK_BUSES);
      const request = (connection: string): DiskAddRequest => ({
        connection, vmid, storage: textOption(ctx, "storage"), size: textOption(ctx, "size"), bus, path: textOption(ctx, "path"),
        ssd: ctx.options.ssd === true, discard: ctx.options.discard === true, noBackup: ctx.options["no-backup"] === true,
      });
      return runChange(ctx, deps, {
        action: "guest disk add",
        timeoutMs: timeoutOf(ctx, CREATE_TIMEOUT_MS),
        plan: (transport, connection) => planDiskAdd(transport, request(connection)),
        describe: (p) => `Add the disk ${p.disk} to ${guestLabel(p.type, p.vmid, p.name)}`,
        details: (p) => [
          ["Status", p.status], ["Disk", p.disk], ["Storage", p.storage], ["Size", `${p.sizeGiB} GiB`],
          ...(p.mountPath === null
            ? [["SSD", p.ssd ? "yes" : "no"], ["Discard", p.discard ? "yes" : "no"]] as Array<[string, string]>
            : [["Path", p.mountPath], ["Backup", p.backup ? "yes" : "no"]] as Array<[string, string]>),
        ],
        run: (transport, connection, options) => runDiskAdd(transport, request(connection), options),
        done: ({ plan }) => `Added the disk ${plan.disk} to ${guestLabel(plan.type, plan.vmid, plan.name)}: ${plan.sizeGiB} GiB on ${plan.storage}${plan.mountPath === null ? "" : `, at ${plan.mountPath}`}.`,
      });
    }),
  };
}

function diskRemoveCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox guest disk remove 100`;
  return {
    name: "remove",
    description: "Detach a disk of a VM or container and keep its volume, or delete it too.",
    longDescription: "The volume of a detached disk stays with the guest as an unused disk, such as unused0. With --destroy, or on an unused disk, the volume is deleted, which cannot be undone.",
    arguments: [VMID_ARGUMENT],
    options: [
      CONNECTION_OPTION,
      { name: "--disk", description: "Disk to remove, such as scsi1, mp0 or unused0; without it, the answer lists the disks.", argument: { name: "disk" } },
      { name: "--destroy", description: "Also delete the volume." },
      YES_OPTION,
      { name: "--confirm", description: "The vmid again, to confirm that the volume is deleted; --yes does not replace it.", argument: { name: "vmid" } },
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --disk scsi1 --dry-run`, `${bin} --disk scsi1 --yes`, `${bin} --disk scsi1 --destroy --confirm 100 --json`],
    run: guarded(async (ctx) => {
      const vmid = vmidOf(ctx);
      const request = (connection: string): DiskRemoveRequest => ({ connection, vmid, disk: textOption(ctx, "disk"), destroy: ctx.options.destroy === true });
      return runChange(ctx, deps, {
        action: "guest disk remove",
        timeoutMs: ACTION_TIMEOUT_MS,
        plan: (transport, connection) => planDiskRemove(transport, request(connection)),
        describe: (p) => `${p.destroy ? "Delete" : "Detach"} the disk ${p.disk} of ${guestLabel(p.type, p.vmid, p.name)}`,
        details: (p) => [["Status", p.status], ["Disk", p.disk], [p.storage === null ? "Source" : "Volume", p.volume], ["Size", bytes(p.sizeBytes)]],
        typed: (p) => (p.destroy ? String(vmid) : undefined),
        run: (transport, connection, options) => runDiskRemove(transport, request(connection), options),
        done: ({ plan, destroyed, unused }) => {
          const { disk, volume, storage } = plan;
          const guest = guestLabel(plan.type, plan.vmid, plan.name);
          if (destroyed) return `Removed the disk ${disk} of ${guest}; its volume ${volume} was deleted.`;
          if (storage === null) return `Removed the disk ${disk} of ${guest}; ${volume} on the node was not changed.`;
          if (unused === null) return `Asked Proxmox to detach the disk ${disk} of ${guest}. Its volume ${volume} is kept, but does not show as an unused disk yet: the change may be pending until a restart.`;
          return `Detached the disk ${disk} of ${guest}; its volume ${volume} is kept as ${unused}. To delete it: ${manifest.bin} ${manifest.edition} proxmox guest disk remove ${vmid} --disk ${unused} --confirm ${vmid}`;
        },
      });
    }),
  };
}

function diskMoveCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox guest disk move`;
  return {
    name: "move",
    description: "Move a disk of a VM or container to another storage of the same node.",
    longDescription: "The old volume stays with the guest as an unused disk, unless --delete-source asks to delete it after the copy. A VM can be running; a container has to be shut down.",
    arguments: [VMID_ARGUMENT],
    options: [
      CONNECTION_OPTION,
      { name: "--disk", description: "Disk to move, such as scsi1, rootfs or mp0; without it, the answer lists the disks.", argument: { name: "disk" } },
      { name: "--storage", description: "Storage that receives the disk, one that takes disks of this kind of guest.", argument: { name: "storage" } },
      { name: "--delete-source", description: "Delete the old volume after the copy." },
      { name: "--format", description: "Format of the new volume, only for VMs; Proxmox chooses by default.", argument: { name: "format", values: DISK_FORMATS } },
      timeoutOption(MOVE_TIMEOUT_MS),
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} 100 --disk scsi1 --storage ssd --dry-run`, `${bin} 100 --disk scsi1 --storage ssd --format qcow2 --delete-source --yes`, `${bin} 102 --disk mp0 --storage ssd --yes --json`],
    run: guarded(async (ctx) => {
      const vmid = vmidOf(ctx);
      const format = choice(ctx, "format", DISK_FORMATS);
      const request = (connection: string): DiskMoveRequest => ({ connection, vmid, disk: textOption(ctx, "disk"), storage: textOption(ctx, "storage"), deleteSource: ctx.options["delete-source"] === true, format });
      return runChange(ctx, deps, {
        action: "guest disk move",
        timeoutMs: timeoutOf(ctx, MOVE_TIMEOUT_MS),
        plan: (transport, connection) => planDiskMove(transport, request(connection)),
        describe: (p) => `Move the disk ${p.disk} of ${guestLabel(p.type, p.vmid, p.name)} to ${p.target}`,
        details: (p) => [
          ["Status", p.status], ["Disk", p.disk], ["Volume", p.volume], ["Size", bytes(p.sizeBytes)], ["Storage", `${p.source} → ${p.target}`],
          ...(p.format === null ? [] : [["Format", p.format] as [string, string]]), ["Old volume", p.deleteSource ? "deleted after the copy" : "kept as an unused disk"],
        ],
        run: (transport, connection, options) => runDiskMove(transport, request(connection), options),
        done: ({ plan, disk, unused }) => {
          const { volume } = plan;
          const moved = `Moved the disk ${plan.disk} of ${guestLabel(plan.type, plan.vmid, plan.name)} to ${disk?.source ?? plan.target}`;
          const removal = `To delete it: ${manifest.bin} ${manifest.edition} proxmox guest disk remove ${vmid} --disk ${unused} --confirm ${vmid}`;
          if (unused !== null) return plan.deleteSource ? `${moved}, but Proxmox did not delete the old volume ${volume}, kept as ${unused}. ${removal}` : `${moved}; the old volume ${volume} is kept as ${unused}. ${removal}`;
          return plan.deleteSource ? `${moved}; the old volume ${volume} was deleted.` : `${moved}; the old volume ${volume} is kept as an unused disk.`;
        },
      });
    }),
  };
}

function guestDiskCommand(deps: ProxmoxDeps): Command {
  return { name: "disk", description: "Add, move or remove disks of a VM or container.", subcommands: [diskAddCommand(deps), diskMoveCommand(deps), diskRemoveCommand(deps)] };
}

const mediaText = (media: string | null) => media ?? "empty";

function guestMediaCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox guest media 100`;
  return {
    name: "media",
    description: "Put an ISO in the CD drive of a VM, or eject it.",
    longDescription: "Without --drive it uses the first CD drive of the VM, and makes ide2 when there is none. The cloud-init drive is never used.",
    arguments: [VMID_ARGUMENT],
    options: [
      CONNECTION_OPTION,
      { name: "--iso", description: "Volume of the ISO, such as local:iso/debian-13.iso, as shown by `image list`.", argument: { name: "volume" } },
      { name: "--eject", description: "Leave the drive empty." },
      { name: "--drive", description: "CD drive to change, such as ide2; on a VM without one, the free position of the new drive.", argument: { name: "drive" } },
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --iso local:iso/debian-13.iso --dry-run`, `${bin} --eject --yes`, `${bin} --iso local:iso/debian-13.iso --drive sata1 --yes --json`],
    run: guarded(async (ctx) => {
      const vmid = vmidOf(ctx);
      const request = (connection: string): MediaChangeRequest => ({ connection, vmid, iso: textOption(ctx, "iso"), eject: ctx.options.eject === true, drive: textOption(ctx, "drive") });
      return runChange(ctx, deps, {
        action: "guest media",
        timeoutMs: ACTION_TIMEOUT_MS,
        plan: (transport, connection) => planMediaChange(transport, request(connection)),
        unchanged: (p) => {
          if (p.changes) return null;
          return `${p.drive} of ${guestLabel(p.type, p.vmid, p.name)} ${p.next === null ? "has no media" : `already has ${p.next}`}: nothing to do.`;
        },
        describe: (p) => (p.next === null ? `Eject the media of ${p.drive} of ${guestLabel(p.type, p.vmid, p.name)}` : `Put ${p.next} in ${p.drive} of ${guestLabel(p.type, p.vmid, p.name)}`),
        details: (p) => [["Status", p.status], ["Drive", p.creates ? `${p.drive}, which is created` : p.drive], ["Media", `${mediaText(p.current)} → ${mediaText(p.next)}`]],
        run: (transport, connection, options) => runMediaChange(transport, request(connection), options),
        done: ({ plan }) => {
          const guest = guestLabel(plan.type, plan.vmid, plan.name);
          return plan.next === null ? `Ejected ${plan.current} from ${plan.drive} of ${guest}.` : `Put ${plan.next} in ${plan.drive} of ${guest}.`;
        },
      });
    }),
  };
}

function guestBootCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox guest boot 100`;
  return {
    name: "boot",
    description: "Show the boot order of a VM or, with --order, change it.",
    longDescription: "Without --order it only reads: the present order and the devices that can be in it. A device that is not in --order leaves the boot order. On a running VM the new order applies at its next start.",
    arguments: [VMID_ARGUMENT],
    options: [
      CONNECTION_OPTION,
      { name: "--order", description: "New order, devices separated by commas, such as scsi0,ide2,net0.", argument: { name: "devices" } },
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [bin, `${bin} --order scsi0,ide2 --dry-run`, `${bin} --order scsi0,ide2 --yes --json`],
    run: guarded(async (ctx) => {
      const vmid = vmidOf(ctx);
      const asked = textOption(ctx, "order");
      if (asked === undefined) {
        const connection = resolveConnection(textOption(ctx, "connection"), deps);
        const boot = await readBoot(openTransport(connection, deps), connection.name, vmid);
        return {
          data: { connection: connection.name, vmid, ...boot },
          text: [`Boot order of vm ${vmid}: ${bootText(boot.order)}`, table(["DEVICE", "KIND", "CONTENT"], boot.devices.map((d) => [d.id, d.kind, d.label]))].join("\n"),
        };
      }
      const order = asked.split(",");
      return runChange(ctx, deps, {
        action: "guest boot",
        timeoutMs: ACTION_TIMEOUT_MS,
        plan: (transport, connection) => planBootChange(transport, { connection, vmid, order }),
        unchanged: (p) => (p.changes ? null : `${guestLabel(p.type, p.vmid, p.name)} already has the boot order ${bootText(p.next)}: nothing to do.`),
        describe: (p) => `Change the boot order of ${guestLabel(p.type, p.vmid, p.name)}`,
        details: (p) => [["Status", p.status], ["Order", `${bootText(p.current)} → ${bootText(p.next)}`]],
        run: (transport, connection, options) => runBootChange(transport, { connection, vmid, order }, options),
        done: ({ plan, order: next }) => `Changed the boot order of ${guestLabel(plan.type, plan.vmid, plan.name)} to ${bootText(next)}${plan.status === "stopped" ? "" : ", from its next start on"}.`,
      });
    }),
  };
}

const NIC_OPTION: OptionDefinition = { name: "--nic", description: "Network card, such as net0; without it, the answer lists the cards.", argument: { name: "nic" } };
const NIC_MODEL_OPTION: OptionDefinition = { name: "--model", description: "Model of the card, only for VMs (virtio on a new one).", argument: { name: "model", values: NIC_MODELS } };
const NIC_ADDRESS_OPTIONS: OptionDefinition[] = [
  { name: "--ip", description: "Address, only for containers: dhcp (as on a new card) or a fixed IPv4 with its mask, such as 192.168.1.50/24.", argument: { name: "address" } },
  { name: "--gateway", description: "IPv4 of the gateway, only for containers with a fixed address.", argument: { name: "address" } },
];

const nicOptions = (ctx: Context) => ({
  bridge: textOption(ctx, "bridge"), vlan: textOption(ctx, "vlan"), model: choice(ctx, "model", NIC_MODELS), ip: textOption(ctx, "ip"), gateway: textOption(ctx, "gateway"),
});

function nicAddCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox guest nic add`;
  return {
    name: "add",
    description: "Add a network card to a VM or container.",
    arguments: [VMID_ARGUMENT],
    options: [
      CONNECTION_OPTION,
      { name: "--bridge", description: "Network bridge of the node, as shown by `proxmox bridges`.", argument: { name: "bridge" }, required: true },
      { name: "--vlan", description: "VLAN tag, 1 to 4094.", argument: { name: "tag" } },
      { name: "--firewall", description: "Use the firewall of Proxmox on this card.", argument: { name: "state", values: ["true", "false"], optional: true } },
      NIC_MODEL_OPTION,
      ...NIC_ADDRESS_OPTIONS,
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} 100 --bridge vmbr1 --dry-run`, `${bin} 100 --bridge vmbr1 --vlan 20 --firewall true --yes`, `${bin} 102 --bridge vmbr1 --ip 10.0.0.5/24 --gateway 10.0.0.1 --yes --json`],
    run: guarded(async (ctx) => {
      const vmid = vmidOf(ctx);
      const options = { ...nicOptions(ctx), firewall: ctx.options.firewall === true || ctx.options.firewall === "true" };
      const request = (connection: string): NicAddRequest => ({ connection, vmid, ...options });
      return runChange(ctx, deps, {
        action: "guest nic add",
        plan: (transport, connection) => planNicAdd(transport, request(connection)),
        describe: (p) => `Add the network card ${p.nic} to ${guestLabel(p.type, p.vmid, p.name)}`,
        details: (p) => [
          ["Status", p.status], ["Card", p.nic], ["Bridge", p.bridge], ["VLAN", p.vlan === null ? "none" : String(p.vlan)], ["Firewall", p.firewall ? "yes" : "no"],
          ...(p.model === null ? [["Address", p.ip ?? "-"], ["Gateway", p.gateway ?? "-"]] as Array<[string, string]> : [["Model", p.model] as [string, string]]),
        ],
        run: (transport, connection) => runNicAdd(transport, request(connection)),
        done: ({ plan, nic }) => `Added the network card ${plan.nic} to ${guestLabel(plan.type, plan.vmid, plan.name)}, on ${plan.bridge}${nic?.mac ? ` with the MAC ${nic.mac}` : ""}.`,
      });
    }),
  };
}

function nicSetCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox guest nic set 100 --nic net0`;
  return {
    name: "set",
    description: "Change a network card of a VM or container; the MAC and what is not mentioned stay.",
    longDescription: "In a container, --ip dhcp also takes the gateway out.",
    arguments: [VMID_ARGUMENT],
    options: [
      CONNECTION_OPTION,
      NIC_OPTION,
      { name: "--bridge", description: "Network bridge of the node, as shown by `proxmox bridges`.", argument: { name: "bridge" } },
      { name: "--vlan", description: "VLAN tag, 1 to 4094, or none to take it out.", argument: { name: "tag|none" } },
      { name: "--firewall", description: "Whether the card uses the firewall of Proxmox.", argument: { name: "state", values: ["true", "false"] } },
      NIC_MODEL_OPTION,
      ...NIC_ADDRESS_OPTIONS,
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --bridge vmbr1 --vlan 30 --dry-run`, `${bin} --vlan none --firewall false --yes --json`],
    run: guarded(async (ctx) => {
      const vmid = vmidOf(ctx);
      const firewall = choice(ctx, "firewall", ["true", "false"]);
      const options = { ...nicOptions(ctx), nic: textOption(ctx, "nic"), firewall: firewall === undefined ? undefined : firewall === "true" };
      const request = (connection: string): NicSetRequest => ({ connection, vmid, ...options });
      return runChange(ctx, deps, {
        action: "guest nic set",
        plan: (transport, connection) => planNicSet(transport, request(connection)),
        unchanged: (p) => (p.changes.length ? null : `${p.nic} of ${guestLabel(p.type, p.vmid, p.name)} already has these values: nothing to do.`),
        describe: (p) => `Update the network card ${p.nic} of ${guestLabel(p.type, p.vmid, p.name)}`,
        details: (p) => [["Status", p.status], ["Card", p.nic], ...changeLines(p.changes)],
        run: (transport, connection) => runNicSet(transport, request(connection)),
        done: ({ plan }) => `Updated the network card ${plan.nic} of ${guestLabel(plan.type, plan.vmid, plan.name)}: ${changeLines(plan.changes).map(([label, value]) => `${label} ${value}`).join("; ")}.`,
      });
    }),
  };
}

function nicRemoveCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox guest nic remove 100 --nic net1`;
  return {
    name: "remove",
    description: "Remove a network card of a VM or container.",
    arguments: [VMID_ARGUMENT],
    options: [CONNECTION_OPTION, NIC_OPTION, YES_OPTION, DRY_RUN_OPTION],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --yes --json`],
    run: guarded(async (ctx) => {
      const vmid = vmidOf(ctx);
      const request = (connection: string) => ({ connection, vmid, nic: textOption(ctx, "nic") });
      return runChange(ctx, deps, {
        action: "guest nic remove",
        plan: (transport, connection) => planNicRemove(transport, request(connection)),
        describe: (p) => `Remove the network card ${p.nic} of ${guestLabel(p.type, p.vmid, p.name)}`,
        details: (p) => [["Status", p.status], ["Card", p.nic], ["Bridge", p.card.bridge ?? "-"], ["MAC", p.card.mac ?? "-"]],
        run: (transport, connection) => runNicRemove(transport, request(connection)),
        done: ({ plan }) => `Removed the network card ${plan.nic} of ${guestLabel(plan.type, plan.vmid, plan.name)}.`,
      });
    }),
  };
}

function guestNicCommand(deps: ProxmoxDeps): Command {
  return { name: "nic", description: "Add, change or remove network cards of a VM or container.", subcommands: [nicAddCommand(deps), nicSetCommand(deps), nicRemoveCommand(deps)] };
}

/* -------------------------------------------------------------- Cloud-init */

/** Full command to repeat in a terminal. */
const cloudInitHint = (rest: string) => `${manifest.bin} ${manifest.edition} proxmox guest cloudinit ${rest}`;

function cloudNetworkText({ configured, ip, gateway, ip6, gateway6 }: CloudInitNetwork): string {
  if (!configured) return "not configured";
  const side = (address: string | null, gw: string | null) => (address === null ? [] : [`${address}${gw === null ? "" : `, gateway ${gw}`}`]);
  return [...side(ip, gateway), ...side(ip6 === null ? null : `IPv6 ${ip6}`, gateway6)].join("; ") || "-";
}

const customFileText = ({ volume, exists }: { volume: string; exists: boolean | null }) => `${volume}${exists === null ? " (not known whether it exists)" : exists ? "" : " (does not exist)"}`;

function cloudInitText(vmid: number, c: CloudInitWithFiles): string {
  const line = (label: string, value: string) => `${label.padEnd(11)} ${value}`;
  const rows = (header: string[], lines: string[][]) => table(header, lines).split("\n").map((l) => `  ${l}`);
  return [
    line("Drive", c.drive ? `${c.drive.id} (${c.drive.volume})` : "none"),
    line("User", c.user ?? "the default of the image"),
    line("Password", c.passwordSet ? "set" : "not set"),
    line("Nameserver", c.nameserver ?? "the ones of the node"),
    line("Domain", c.searchdomain ?? "the one of the node"),
    line("Upgrade", c.upgrade ? "yes" : "no"),
    ...(c.type === null ? [] : [line("Type", c.type)]),
    ...CLOUDINIT_CUSTOM_PARTS.flatMap((part) => (c.custom?.[part] ? [line("Own file", `${part}: ${customFileText(c.custom[part])}`)] : [])),
    line("Pending", c.pending === null ? "unknown" : c.pending.join(", ") || "nothing"),
    "SSH keys",
    ...(c.sshKeys.length ? rows(["TYPE", "FINGERPRINT", "COMMENT"], c.sshKeys.map((k) => [k.type, k.fingerprint ?? "cannot be read", k.comment ?? "-"])) : ["  None."]),
    "Networks",
    ...(c.networks.length ? rows(["CARD", "BRIDGE", "ADDRESS"], c.networks.map((n) => [n.net, n.bridge ?? "-", cloudNetworkText(n)])) : ["  None."]),
    ...(c.drive ? [] : [`! vm ${vmid} has no cloud-init drive, so the fields do not reach its system. Add one with: ${cloudInitHint(`drive ${vmid} --storage <storage>`)}`]),
    ...(c.warning === null ? [] : [`! ${c.warning}`]),
  ].join("\n");
}

const CLOUD_FIELDS: Record<string, string> = { user: "User", password: "Password", sshKeys: "SSH keys", nameserver: "Nameserver", searchdomain: "Domain", upgrade: "Upgrade", ...Object.fromEntries(CLOUDINIT_CUSTOM_PARTS.map((part) => [`custom:${part}`, `Own ${part}`])) };

function cloudValueText(field: string, value: CloudInitValue): string {
  if (value === null) return "none";
  if (typeof value === "string") return value;
  if (typeof value === "boolean") return field === "password" ? (value ? "set" : "not set") : value ? "yes" : "no";
  return value.count ? `${value.count} (${value.fingerprints.map((f) => f ?? "cannot be read").join(", ")})` : "none";
}

const cloudChangeLines = (changes: CloudInitChange[]) => changes.map(({ field, from, to }): [string, string] => [CLOUD_FIELDS[field] ?? field.replace("network:", "Network "), `${cloudValueText(field, from)} → ${cloudValueText(field, to)}`]);

/** Values of a repeated `<card>=<value>`, by card. */
function byCard(ctx: Context, name: "ip" | "ip6"): Record<string, string> | undefined {
  const raw = textOption(ctx, name);
  if (raw === undefined) return undefined;
  const option = `--${name}`;
  const cards: Record<string, string> = {};
  for (const line of raw.split("\n")) {
    const [, card, value] = line.trim().match(/^(net\d+)=(.*)$/) ?? [];
    if (card === undefined || value === undefined) throw error.usage(`Invalid ${option} "${line}". Use <card>=<value>, such as net0=dhcp.`, { option });
    if (card in cards) throw error.usage(`${card} is in ${option} twice.`, { option });
    cards[card] = value;
  }
  return cards;
}

function cloudInitSetCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox guest cloudinit set 100`;
  return {
    name: "set",
    description: "Change the user, SSH keys, addresses and DNS that cloud-init gives to a VM.",
    longDescription: "What is not mentioned stays, and an empty value takes the field out. The image is made again after the change, and the system of the VM reads it at the next start. No option takes a password: the access is by public key. A --custom file is a snippet that replaces the whole part that Proxmox generates, so the fields of that part stop being used.",
    arguments: [VMID_ARGUMENT],
    options: [
      CONNECTION_OPTION,
      { name: "--user", description: "User that receives the keys; empty for the default of the image.", argument: { name: "name" } },
      { name: "--ssh-key", description: "Public key, the text of a .pub file. Repeat it for more keys: together they replace the present ones.", argument: { name: "key" }, repeatable: true },
      { name: "--no-ssh-keys", description: "Take all the keys out." },
      { name: "--ip", description: "IPv4 of a card, such as net0=dhcp or net0=192.168.1.20/24,gw=192.168.1.1; net0= takes it out. Repeat it for more cards.", argument: { name: "card=value" }, repeatable: true },
      { name: "--ip6", description: "IPv6 of a card, such as net0=auto, net0=dhcp or net0=2001:db8::5/64,gw=2001:db8::1; net0= takes it out. Repeat it for more cards.", argument: { name: "card=value" }, repeatable: true },
      { name: "--nameserver", description: "DNS servers, addresses separated by commas or spaces; empty for the ones of the node.", argument: { name: "addresses" } },
      { name: "--searchdomain", description: "DNS search domain; empty for the one of the node.", argument: { name: "domain" } },
      { name: "--upgrade", description: "Whether the packages are upgraded at the first start.", argument: { name: "state", values: ["on", "off"] } },
      { name: "--clear-password", description: "Take out the password that is stored in Proxmox." },
      { name: "--custom-user", description: "Snippet with the user data, such as local:snippets/user.yaml; it replaces the user, the password and the keys. Empty takes it out.", argument: { name: "volume" } },
      { name: "--custom-network", description: "Snippet with the network data; it replaces the addresses and the DNS. Empty takes it out.", argument: { name: "volume" } },
      { name: "--custom-meta", description: "Snippet with the meta data. Empty takes it out.", argument: { name: "volume" } },
      { name: "--custom-vendor", description: "Snippet with the vendor data. Empty takes it out.", argument: { name: "volume" } },
      { name: "--no-regenerate", description: "Leave the image as it is; `guest cloudinit regenerate` makes it later." },
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [
      `${bin} --user admin --ssh-key "$(cat ~/.ssh/id_ed25519.pub)" --ip net0=dhcp --dry-run`,
      `${bin} --ip net0=192.168.1.20/24,gw=192.168.1.1 --ip6 net0=auto --nameserver 1.1.1.1 --yes`,
      `${bin} --clear-password --upgrade off --yes --json`,
      `${bin} --custom-user local:snippets/user.yaml --yes`,
    ],
    run: guarded(async (ctx) => {
      const vmid = vmidOf(ctx);
      const upgrade = choice(ctx, "upgrade", ["on", "off"]);
      const keys = textOption(ctx, "ssh-key");
      const options = {
        user: textOption(ctx, "user"), sshKeys: keys === undefined ? undefined : [keys], noSshKeys: ctx.options["no-ssh-keys"] === true,
        ip: byCard(ctx, "ip"), ip6: byCard(ctx, "ip6"), nameserver: textOption(ctx, "nameserver"), searchdomain: textOption(ctx, "searchdomain"),
        upgrade: upgrade === undefined ? undefined : upgrade === "on", clearPassword: ctx.options["clear-password"] === true,
        custom: Object.fromEntries(CLOUDINIT_CUSTOM_PARTS.map((part) => [part, textOption(ctx, `custom-${part}`)])),
        regenerate: ctx.options["no-regenerate"] !== true,
      };
      const request = (connection: string): CloudInitSetRequest => ({ connection, vmid, ...options });
      return runChange(ctx, deps, {
        action: "guest cloudinit set",
        timeoutMs: ACTION_TIMEOUT_MS,
        plan: (transport, connection) => planCloudInitSet(transport, request(connection)),
        unchanged: (p) => (p.changes.length ? null : `The cloud-init of ${guestLabel(p.type, p.vmid, p.name)} already has these values: nothing to do.`),
        describe: (p) => `Update the cloud-init of ${guestLabel(p.type, p.vmid, p.name)}`,
        details: (p) => [["Status", p.status], ...cloudChangeLines(p.changes), ["Image", p.regenerates ? "regenerated after the change" : "not regenerated"]],
        run: (transport, connection, opts) => runCloudInitSet(transport, request(connection), opts),
        done: ({ plan, regenerated, cloudInit }) => {
          const changed = `Updated the cloud-init of ${guestLabel(plan.type, plan.vmid, plan.name)}: ${cloudChangeLines(plan.changes).map(([label, value]) => `${label} ${value}`).join("; ")}.`;
          if (regenerated) return `${changed} The image was regenerated.${plan.warning ? `\n! ${plan.warning}` : ""}`;
          if (plan.warning?.includes("no cloud-init drive") || cloudInit?.drive === null) return `${changed}\n! ${plan.warning} Add it with: ${cloudInitHint(`drive ${vmid} --storage <storage>`)}`;
          return `${changed}\n! The image still has the old values. Regenerate it with: ${cloudInitHint(`regenerate ${vmid} --yes`)}`;
        },
      });
    }),
  };
}

function cloudInitDriveCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox guest cloudinit drive`;
  return {
    name: "drive",
    description: "Add the cloud-init drive to a VM, or remove it with its volume.",
    longDescription: "The drive holds the image that the system of the VM reads. The removal deletes the volume, and the fields stay in the configuration of the VM.",
    arguments: [VMID_ARGUMENT],
    options: [
      CONNECTION_OPTION,
      { name: "--storage", description: "Storage of the new drive, one that takes disks of VMs.", argument: { name: "storage" } },
      { name: "--drive", description: "Free position of the new drive, ideN, sataN or scsiN; ide2, or the next free one, by default.", argument: { name: "position" } },
      { name: "--remove", description: "Remove the drive and delete its volume." },
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} 110 --storage local-lvm --dry-run`, `${bin} 110 --storage local-lvm --drive scsi1 --yes`, `${bin} 100 --remove --yes --json`],
    run: guarded(async (ctx) => {
      const vmid = vmidOf(ctx);
      const request = (connection: string): CloudInitDriveRequest => ({ connection, vmid, storage: textOption(ctx, "storage"), drive: textOption(ctx, "drive"), remove: ctx.options.remove === true });
      return runChange(ctx, deps, {
        action: "guest cloudinit drive",
        timeoutMs: ACTION_TIMEOUT_MS,
        plan: (transport, connection) => planCloudInitDrive(transport, request(connection)),
        describe: (p) => (p.action === "create" ? `Add the cloud-init drive ${p.drive} to ${guestLabel(p.type, p.vmid, p.name)}` : `Remove the cloud-init drive ${p.drive} of ${guestLabel(p.type, p.vmid, p.name)}`),
        details: (p) => [["Status", p.status], ["Drive", p.drive], ["Storage", p.storage ?? "-"], ...(p.volume === null ? [] : [["Volume", p.volume] as [string, string]])],
        run: (transport, connection, options) => runCloudInitDrive(transport, request(connection), options),
        done: ({ plan, drive, destroyed }) => {
          const guest = guestLabel(plan.type, plan.vmid, plan.name);
          if (plan.action === "create") return `Added the cloud-init drive ${plan.drive} to ${guest}: ${drive?.volume ?? `on ${plan.storage}`}.`;
          return `Removed the cloud-init drive ${plan.drive} of ${guest}; ${destroyed ? `its volume ${plan.volume} was deleted` : `its volume ${plan.volume} may stay until the VM stops`}. The saved fields stay.`;
        },
      });
    }),
  };
}

function cloudInitRegenerateCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox guest cloudinit regenerate 100`;
  return {
    name: "regenerate",
    description: "Make the cloud-init image of a VM again, from the saved fields.",
    arguments: [VMID_ARGUMENT],
    options: [CONNECTION_OPTION, YES_OPTION, DRY_RUN_OPTION],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --yes --json`],
    run: guarded(async (ctx) => {
      const vmid = vmidOf(ctx);
      return runChange(ctx, deps, {
        action: "guest cloudinit regenerate",
        plan: (transport, connection) => planCloudInitRegenerate(transport, { connection, vmid }),
        describe: (p) => `Regenerate the cloud-init image of ${guestLabel(p.type, p.vmid, p.name)}`,
        details: (p) => [["Status", p.status], ["Drive", p.drive], ["Pending", p.pending === null ? "unknown" : p.pending.join(", ") || "nothing"]],
        run: (transport, connection) => runCloudInitRegenerate(transport, { connection, vmid }),
        done: ({ plan, hadPending }) => `Regenerated the cloud-init image of ${guestLabel(plan.type, plan.vmid, plan.name)}${hadPending ? `, now with ${plan.pending!.join(", ")}` : hadPending === false ? "; there was no pending change" : ""}.`,
      });
    }),
  };
}

function guestCloudInitCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox guest cloudinit`;
  return {
    ...readCommand(deps, {
      name: "cloudinit",
      description: "Show the cloud-init of a VM: drive, user, SSH keys, addresses, DNS and what is not in the image yet.",
      longDescription: "With only the vmid it reads. The subcommands change the fields, add or remove the drive, make the image again and show the generated configuration. The password is never shown, only whether there is one.",
      arguments: [VMID_ARGUMENT],
      examples: [`${bin} 100`, `${bin} 100 --json`],
    }, async (transport, connection, ctx) => {
      const vmid = vmidOf(ctx);
      const cloudInit = await readCloudInitWithFiles(transport, connection, vmid);
      return { data: { connection, vmid, ...cloudInit }, text: cloudInitText(vmid, cloudInit) };
    }),
    subcommands: [
      cloudInitSetCommand(deps),
      cloudInitDriveCommand(deps),
      cloudInitRegenerateCommand(deps),
      readCommand(deps, {
        name: "dump",
        description: "Show the configuration that cloud-init gives to a VM, with the password masked.",
        arguments: [VMID_ARGUMENT],
        options: [{ name: "--type", description: "Part to show (default user).", argument: { name: "type", values: CLOUDINIT_DUMP_TYPES } }],
        examples: [`${bin} dump 100`, `${bin} dump 100 --type network --json`],
      }, async (transport, connection, ctx) => {
        const vmid = vmidOf(ctx);
        const dump = await dumpCloudInit(transport, connection, vmid, choice(ctx, "type", CLOUDINIT_DUMP_TYPES));
        return { data: { connection, vmid, ...dump }, text: dump.text };
      }),
    ],
  };
}

function imageCatalogCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox image catalog`;
  return readCommand(deps, {
    name: "catalog",
    description: "Container templates that Proxmox offers to download, with version, section, system and where each one already is.",
    options: [
      { name: "--node", description: "Node to read the catalog from; the first one online by default.", argument: { name: "node" } },
      { name: "--section", description: "Show only this section, such as system or turnkeylinux.", argument: { name: "section" } },
      { name: "--search", description: "Show only the templates with this text in the name or headline.", argument: { name: "text" } },
    ],
    examples: [bin, `${bin} --section system`, `${bin} --node pve1 --search debian --json`],
  }, async (transport, connection, ctx) => {
    const { node, total, templates } = await listCatalog(transport, { node: textOption(ctx, "node"), section: textOption(ctx, "section"), search: textOption(ctx, "search") });
    return {
      data: { connection, node, total, templates },
      text: templates.length
        ? table(["TEMPLATE", "SECTION", "VERSION", "SYSTEM", "VOLUME", "HEADLINE"], templates.map((t) => [t.template, t.section ?? "-", t.version ?? "-", t.os ?? "-", t.volume ?? "-", t.headline?.replace(/\s+/g, " ") ?? "-"]))
        : total ? "No template of the catalog matches these filters." : `The catalog of node ${node} is empty: load it by running "pveam update" on the node.`,
    };
  });
}

function imageDownloadCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox image download --node pve1 --storage local`;
  const url = "https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.1.0-amd64-netinst.iso";
  return {
    name: "download",
    description: "Have a node download an ISO, a disk image or a container template, by URL or from the catalog.",
    longDescription: "The file goes straight from the address to the storage of the node. The kind comes from the extension: .iso and .img are ISOs; .tar.gz, .tar.xz and .tar.zst are container templates; .qcow2, .raw and .vmdk are disk images. For an .img that is a disk, use --kind disk and give the name with the extension of its format in --filename.",
    options: [
      CONNECTION_OPTION,
      { name: "--node", description: "Node that downloads the file.", argument: { name: "node" }, required: true },
      { name: "--storage", description: "Storage that receives it, one that takes the kind of the file.", argument: { name: "storage" }, required: true },
      { name: "--url", description: "Address of the file, http:// or https://, without a user or a password.", argument: { name: "url" } },
      { name: "--template", description: "Template of the catalog, as shown by `proxmox image catalog`, instead of --url.", argument: { name: "name" } },
      { name: "--filename", description: "Name of the file on the storage; the last part of the URL by default.", argument: { name: "name" } },
      { name: "--kind", description: "Kind of image; it has to match the extension.", argument: { name: "kind", values: ALL_IMAGE_KINDS } },
      { name: "--checksum", description: "Checksum that the file must have; goes with --checksum-algorithm.", argument: { name: "value" } },
      { name: "--checksum-algorithm", description: "Algorithm of the checksum.", argument: { name: "algorithm", values: CHECKSUM_ALGORITHMS } },
      timeoutOption(IMAGE_TIMEOUT_MS),
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --url ${url} --dry-run`, `${bin} --template debian-13-standard_13.0-1_amd64.tar.zst --yes --json`],
    run: guarded(async (ctx) => {
      const options = {
        node: textOption(ctx, "node"), storage: textOption(ctx, "storage"), url: textOption(ctx, "url"), template: textOption(ctx, "template"), filename: textOption(ctx, "filename"),
        kind: choice(ctx, "kind", ALL_IMAGE_KINDS), checksum: textOption(ctx, "checksum"), checksumAlgorithm: choice(ctx, "checksum-algorithm", CHECKSUM_ALGORITHMS),
      };
      const request = (connection: string): ImageDownloadRequest => ({ connection, ...options });
      return runChange(ctx, deps, {
        action: "image download",
        item: options.storage,
        timeoutMs: timeoutOf(ctx, IMAGE_TIMEOUT_MS),
        plan: (transport, connection) => planImageDownload(transport, request(connection)),
        describe: (p) => `Download ${p.filename} to ${p.storage}`,
        details: (p) => [
          ["Storage", p.storage], ["Kind", p.kind], ["File", p.filename], ["Volume", p.volume], ["From", p.url ?? "the catalog of Proxmox"],
          ...(p.checksum === null ? [] : [["Checksum", `${p.checksumAlgorithm} ${p.checksum}`] as [string, string]]),
        ],
        run: (transport, connection, runOptions) => runImageDownload(transport, request(connection), runOptions),
        done: ({ plan, volume }) => `Downloaded ${volume} on node ${plan.node}.`,
      });
    }),
  };
}

/** Lines of an upload to stderr, one at each tenth of the file; undefined with `--json`, which only has the result. */
function uploadProgress(ctx: Context): ((sent: number, total: number) => void) | undefined {
  if (ctx.json) return undefined;
  let shown = 0;
  return (sent, total) => {
    const tenth = Math.floor((sent / total) * 10);
    if (tenth <= shown) return;
    shown = tenth;
    ctx.stderr(`Sent ${bytes(sent)} of ${bytes(total)} (${tenth * 10}%).`);
  };
}

function imageTargetsCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox image targets`;
  return readCommand(deps, {
    name: "targets",
    description: "Storages of each node that take files, with what each one takes and the free space.",
    longDescription: "The contents are iso, vztmpl for container templates, import for disk images and snippets. Only a storage that is a folder of the node receives a file.",
    options: [NODE_OPTION],
    examples: [bin, `${bin} --node pve1 --json`],
  }, async (transport, connection, ctx) => {
    const { targets, offlineNodes, nodesNotRead } = await listUploadTargets(transport, { node: textOption(ctx, "node") });
    const lines = [
      targets.length ? table(["NODE", "STORAGE", "TYPE", "TAKES", "FREE", "UPLOAD"], targets.map((t) => [t.node, t.storage, t.type, t.contents.join(","), t.active ? bytes(t.availableBytes) : "not active", t.folderBased ? "yes" : "no"])) : "No storage takes files.",
      ...(offlineNodes.length ? [`! Offline, not read: ${offlineNodes.join(", ")}.`] : []),
      ...(nodesNotRead.length ? [`! Did not answer: ${nodesNotRead.join(", ")}.`] : []),
    ];
    return { data: { connection, targets, offlineNodes, nodesNotRead }, text: lines.join("\n") };
  });
}

function imageUploadCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox image upload`;
  const here = "--node pve1 --storage local";
  return {
    name: "upload",
    description: "Send an ISO, a container template or a disk image of this machine to a storage.",
    longDescription: "The kind comes from the extension: .iso and .img are ISOs; .tar.gz, .tar.xz and .tar.zst are container templates; .qcow2, .raw and .vmdk are disk images. An .img with --kind disk is sent with the extension of its format. By the API, Proxmox keeps the file in /var/tmp of the node that answers until it ends, so that disk needs the space too. On a local connection the file is copied on the node.",
    arguments: [{ name: "file", description: "Path of the file on this machine.", required: true }],
    options: [
      CONNECTION_OPTION,
      { name: "--node", description: "Node of the storage.", argument: { name: "node" }, required: true },
      { name: "--storage", description: "Storage that receives it, one that takes the kind of the file.", argument: { name: "storage" }, required: true },
      { name: "--filename", description: "Name of the file on the storage; the one of the file by default.", argument: { name: "name" } },
      { name: "--kind", description: "Kind of image; it has to match the extension.", argument: { name: "kind", values: ALL_IMAGE_KINDS } },
      { name: "--checksum", description: "Checksum that the file must have; goes with --checksum-algorithm.", argument: { name: "value" } },
      { name: "--checksum-algorithm", description: "Algorithm of the checksum.", argument: { name: "algorithm", values: CHECKSUM_ALGORITHMS } },
      { name: "--overwrite", description: "Replace a file that has the same name." },
      { name: "--timeout", description: `Seconds for the upload, and then for the Proxmox task (default ${IMAGE_TIMEOUT_MS / 1000}).`, argument: { name: "seconds" } },
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} ./debian-13.iso ${here} --dry-run`, `${bin} ./noble.img --kind disk ${here} --yes`, `${bin} ./debian-13.iso ${here} --overwrite --yes --json`],
    run: guarded(async (ctx) => {
      const options = {
        file: ctx.args[0], node: textOption(ctx, "node"), storage: textOption(ctx, "storage"), filename: textOption(ctx, "filename"), kind: choice(ctx, "kind", ALL_IMAGE_KINDS),
        checksum: textOption(ctx, "checksum"), checksumAlgorithm: choice(ctx, "checksum-algorithm", CHECKSUM_ALGORITHMS), overwrite: ctx.options.overwrite === true,
      };
      const request = (connection: string): ImageUploadRequest => ({ connection, ...options });
      return runChange(ctx, deps, {
        action: "image upload",
        item: options.storage,
        timeoutMs: timeoutOf(ctx, IMAGE_TIMEOUT_MS),
        plan: (transport, connection) => planImageUpload(transport, request(connection)),
        check: (p) => requireOverwrite(p),
        describe: (p) => `Upload ${p.filename} to ${p.storage}`,
        details: (p) => [
          ["Storage", p.storage], ["Kind", p.kind], ["File", p.file ?? p.filename], ["Size", bytes(p.sizeBytes)], ["Volume", p.volume], ["Free", bytes(p.availableBytes)],
          ...(p.checksum === null ? [] : [["Checksum", `${p.checksumAlgorithm} ${p.checksum}`] as [string, string]]),
          ...(p.folder === null ? [] : [["Copied to", `${p.folder}/${p.filename}`] as [string, string]]),
        ],
        run: (transport, connection, runOptions) => runImageUpload(transport, request(connection), { ...runOptions, onProgress: uploadProgress(ctx) }),
        done: ({ plan, volume }) => `Uploaded ${volume} to node ${plan.node}.`,
      });
    }),
  };
}

function imageTemplateCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox image template local:import/noble-server-cloudimg-amd64.qcow2 --name ubuntu-24-04 --storage local-lvm`;
  return {
    name: "template",
    description: "Make a VM template from a disk image, with a cloud-init drive and a serial console.",
    longDescription: "It creates the VM with the disk of the image, grows the disk when asked and converts it into a template. If a step fails it stops there, says how to finish and deletes nothing. To use the template, clone it and set its cloud-init.",
    arguments: [{ name: "volume", description: "Disk image, as shown by `image list --kind disk`.", required: true }],
    options: [
      CONNECTION_OPTION,
      { name: "--name", description: "Name of the template.", argument: { name: "name" }, required: true },
      { name: "--storage", description: "Storage of the disk and of the cloud-init drive.", argument: { name: "storage" }, required: true },
      { name: "--vmid", description: "Id of the template; the next free one by default.", argument: { name: "vmid" } },
      { name: "--node", description: "Node of the image; needed when more than one node has the same volume.", argument: { name: "node" } },
      { name: "--memory", description: "Memory in MiB (default 2048).", argument: { name: "MiB" } },
      { name: "--cores", description: "Cores (default 2).", argument: { name: "number" } },
      { name: "--bridge", description: "Bridge of the network card (default vmbr0).", argument: { name: "bridge" } },
      { name: "--disk-size", description: "Size of the disk in whole GiB; it only grows. The one of the image by default.", argument: { name: "GiB" } },
      { name: "--no-agent", description: "Leave the QEMU guest agent off." },
      { name: "--no-template", description: "Leave it as an ordinary VM." },
      timeoutOption(CREATE_TIMEOUT_MS),
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --vmid 9000 --disk-size 20 --yes`, `${bin} --no-template --yes --json`],
    run: guarded(async (ctx) => {
      const options = {
        volume: ctx.args[0] ?? "", vmid: newIdOf(ctx, "vmid"), name: textOption(ctx, "name"), node: textOption(ctx, "node"), storage: textOption(ctx, "storage"), memory: textOption(ctx, "memory"),
        cores: textOption(ctx, "cores"), bridge: textOption(ctx, "bridge"), diskSize: textOption(ctx, "disk-size"), agent: ctx.options["no-agent"] !== true, template: ctx.options["no-template"] !== true,
      };
      const request = (connection: string): ImageTemplateRequest => ({ connection, ...options });
      return runChange(ctx, deps, {
        action: "image template",
        timeoutMs: timeoutOf(ctx, CREATE_TIMEOUT_MS),
        plan: (transport, connection) => planImageTemplate(transport, request(connection)),
        describe: (p) => `Make the ${p.template ? "template" : "VM"} ${p.vmid} (${p.name}) from ${p.volume}`,
        details: (p) => [
          ["Storage", p.storage], ["Memory", `${p.memoryMiB} MiB`], ["Cores", String(p.cores)], ["Bridge", p.bridge],
          ["Disk", p.diskGiB === null ? `${bytes(p.imageDiskBytes)}, the size of the image` : `${p.diskGiB} GiB`], ["Agent", p.agent ? "on" : "off"],
          ...p.steps.map((s, i): [string, string] => [`${i + 1}.`, s.description]),
        ],
        run: (transport, connection, runOptions) => runImageTemplate(transport, request(connection), runOptions),
        failure: ({ plan, failure }) => failure === null ? undefined : {
          code: ExitCode.NETWORK_OR_API,
          text: [
            `VM ${plan.vmid} was created, but ${plan.template ? "is not a template" : "its disk did not grow"}: ${failure.message}`,
            "  To finish:", ...failure.finish.flatMap((command) => [...(failure.finishNode && command.startsWith("qm ") ? [`    On node ${failure.finishNode}, as root:`] : []), `    ${command}`]), "  Or to delete it:", `    ${failure.remove}`,
          ].join("\n"),
        },
        done: ({ plan }) => `Made the ${plan.template ? "template" : "VM"} ${plan.vmid} (${plan.name}) on node ${plan.node}.`,
      });
    }),
  };
}

function imageRemoveCommand(deps: ProxmoxDeps): Command {
  const volume = "local:iso/debian-13.iso";
  const bin = `${manifest.bin} proxmox image remove ${volume}`;
  return {
    name: "remove",
    description: "Delete an ISO, a disk image or a container template; it cannot be undone.",
    arguments: [{ name: "volume", description: "Volume of the image, as shown by `image list`.", required: true }],
    options: [
      CONNECTION_OPTION,
      { name: "--node", description: "Node of the image; needed when more than one node has the same volume.", argument: { name: "node" } },
      { name: "--confirm", description: "The volume again, to confirm; --yes does not replace it.", argument: { name: "volume" } },
      IGNORED_YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --confirm ${volume} --json`, `${bin} --node pve2 --confirm ${volume}`],
    run: guarded(async (ctx) => {
      const target = ctx.args[0] ?? "";
      const request = (connection: string): ImageRemovalRequest => ({ connection, volume: target, node: textOption(ctx, "node") });
      return runChange(ctx, deps, {
        action: "image remove",
        item: target,
        timeoutMs: ACTION_TIMEOUT_MS,
        plan: (transport, connection) => planImageRemoval(transport, request(connection)),
        describe: (p) => `Remove the image ${p.volume}`,
        details: (p) => [
          ["Volume", p.volume], ["Kind", p.kind], ["Storage", p.storage], ["Size", bytes(p.sizeBytes)],
          ...(p.kind === "iso" ? [["Used by", p.usedBy.length ? p.usedBy.map((id) => `VM ${id}`).join(", ") : "no VM"] as [string, string]] : []),
          ...(p.templates ? [["Templates", p.templates.length ? p.templates.map((id) => `VM ${id}`).join(", ") : "none made from it"] as [string, string]] : []),
        ],
        typed: target,
        run: (transport, connection, options) => runImageRemoval(transport, request(connection), options),
        done: ({ plan }) => `Removed the image ${plan.volume} from node ${plan.node}.`,
      });
    }),
  };
}

/* ---------------------------------------------------------------- Snippets */

const SNIPPET_ARGUMENT = { name: "volume", description: "Volume of the snippet, as shown by `snippet list`.", required: true } as const;

function snippetListCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox snippet list`;
  return readCommand(deps, {
    name: "list",
    description: "Snippets with volume, storage, node, size and the VMs that use each one.",
    options: [{ name: "--storage", description: "Read only this storage.", argument: { name: "storage" } }, NODE_OPTION],
    examples: [bin, `${bin} --storage local --json`],
  }, async (transport, connection, ctx) => {
    const { snippets, configured, offlineNodes, unchecked } = await listSnippets(transport, { storage: textOption(ctx, "storage"), node: textOption(ctx, "node") });
    let empty = `No snippet found.${transport.nodeCommand ? "" : " An API token only sees them with the privilege Datastore.Allocate on the storage."}`;
    if (!configured) empty = `No storage takes snippets. Turn the content on in a storage of files, such as with: ${(await snippetsHint(transport)) ?? "proxmox storage set <storage> --content <contents>,snippets"}`;
    const lines = [
      snippets.length ? table(["VOLUME", "STORAGE", "NODE", "SIZE", "USED BY"], snippets.map((s) => [s.volume, s.storage, s.node, bytes(s.sizeBytes), usersText(s.usedBy) || "-"])) : empty,
      ...(unchecked.length ? [`! Configuration not read, may use one too: VM ${unchecked.join(", ")}.`] : []),
      ...(offlineNodes.length ? [`! Offline, not read: ${offlineNodes.join(", ")}.`] : []),
    ];
    return { data: { connection, snippets, offlineNodes, unchecked }, text: lines.join("\n") };
  });
}

function snippetShowCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox snippet show local:snippets/user.yaml`;
  return readCommand(deps, {
    name: "show",
    description: "Content of a snippet, with the passwords masked; only on the node, by a local connection.",
    longDescription: "The API of Proxmox does not give the content of a snippet: by a token, this says where the file is on the node.",
    arguments: [SNIPPET_ARGUMENT],
    options: [NODE_OPTION, { name: "--reveal", description: "Show the passwords too; only in a terminal, and not with --json." }],
    examples: [bin, `${bin} --reveal`, `${bin} --json`],
  }, async (transport, connection, ctx) => {
    const reveal = ctx.options.reveal === true;
    if (reveal && (ctx.json || !ctx.interactive)) throw error.usage("--reveal shows passwords, so it only works in a terminal and without --json.", { option: "--reveal" });
    const snippet = await readSnippet(transport, ctx.args[0] ?? "", { node: textOption(ctx, "node"), reveal });
    return { data: { connection, snippet }, text: snippet.content };
  });
}

function snippetWriteCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox snippet write user.yaml --storage local --from ./user.yaml`;
  return {
    name: "write",
    description: "Save a file as a snippet of cloud-init; only on the node, by a local connection.",
    longDescription: "The content comes only from the file in --from, because it may have a password, and it is in no plan, answer or log. The file is readable only by root on the node.",
    arguments: [{ name: "name", description: "Name of the snippet, ending in .yaml, .yml or .json.", required: true }],
    options: [
      CONNECTION_OPTION,
      { name: "--storage", description: "Storage that receives it, one that takes snippets.", argument: { name: "storage" }, required: true },
      { name: "--from", description: "File with the content on this machine, up to 1 MiB.", argument: { name: "file" }, required: true },
      { name: "--node", description: "Node of the storage; only the one of the connection.", argument: { name: "node" } },
      { name: "--overwrite", description: "Replace a snippet that has the same name." },
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --yes`, `${bin} --overwrite --yes --json`],
    run: guarded(async (ctx) => {
      const options = { name: ctx.args[0] ?? "", storage: textOption(ctx, "storage"), node: textOption(ctx, "node"), from: textOption(ctx, "from"), overwrite: ctx.options.overwrite === true };
      const request = (connection: string): SnippetWriteRequest => ({ connection, ...options });
      return runChange(ctx, deps, {
        action: "snippet write",
        item: options.name,
        plan: (transport, connection) => planSnippetWrite(transport, request(connection)),
        check: (p) => requireOverwrite(p),
        describe: (p) => `Write the snippet ${p.volume}`,
        details: (p) => [["File", p.from ?? "-"], ["Size", bytes(p.sizeBytes)], ["Copied to", p.path], ["Exists", p.exists ? "yes" : "no"], ["Used by", usersText(p.usedBy) || "no VM"]],
        run: (transport, connection) => runSnippetWrite(transport, request(connection)),
        done: ({ plan }) => `Wrote the snippet ${plan.volume} on node ${plan.node}.`,
      });
    }),
  };
}

function snippetRemoveCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox snippet remove local:snippets/user.yaml`;
  return {
    name: "remove",
    description: "Delete a snippet; it cannot be undone.",
    arguments: [SNIPPET_ARGUMENT],
    options: [
      CONNECTION_OPTION,
      { name: "--node", description: "Node of the snippet; needed when more than one node has the same volume.", argument: { name: "node" } },
      { name: "--force", description: "Delete it even when a VM uses it." },
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --yes --json`, `${bin} --force --yes`],
    run: guarded(async (ctx) => {
      const volume = ctx.args[0] ?? "";
      const request = (connection: string): SnippetRemovalRequest => ({ connection, volume, node: textOption(ctx, "node"), force: ctx.options.force === true });
      return runChange(ctx, deps, {
        action: "snippet remove",
        item: volume,
        timeoutMs: ACTION_TIMEOUT_MS,
        plan: (transport, connection) => planSnippetRemoval(transport, request(connection)),
        check: requireSnippetForce,
        describe: (p) => `Remove the snippet ${p.volume}`,
        details: (p) => [["Size", bytes(p.sizeBytes)], ["Used by", usersText(p.usedBy) || "no VM"]],
        run: (transport, connection, options) => runSnippetRemoval(transport, request(connection), options),
        done: ({ plan }) => `Removed the snippet ${plan.volume} from node ${plan.node}.`,
      });
    }),
  };
}

function snippetCommand(deps: ProxmoxDeps): Command {
  return { name: "snippet", description: "List, show, write or remove the snippets that cloud-init uses.", subcommands: [snippetListCommand(deps), snippetShowCommand(deps), snippetWriteCommand(deps), snippetRemoveCommand(deps)] };
}

/* ----------------------------------------------------------------- Backups */

const VOLUME_ARGUMENT = { name: "volume", description: "Volume of the backup, as shown by `backup list`.", required: true } as const;
const backupGuest = (b: ProxmoxBackup) => (b.vmid === null ? "unknown guest" : `${b.type === "qemu" ? "vm" : (b.type ?? "guest")} ${b.vmid}`);
const backupDetails = (b: ProxmoxBackup): Array<[string, string]> => [
  ["Backup", b.volid], ["Guest", backupGuest(b)], ["Created", b.createdAt ?? "-"], ["Size", bytes(b.size)],
  ...(b.notes ? [["Notes", b.notes] as [string, string]] : []),
];

function backupListCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox backup list`;
  return readCommand(deps, {
    name: "list",
    description: "Backups with guest, date, size, storage, protection and notes, newest first.",
    options: [
      { name: "--vmid", description: "Show only the backups of this VM or container.", argument: { name: "vmid" } },
      { name: "--storage", description: "Read only this storage.", argument: { name: "storage" } },
    ],
    examples: [bin, `${bin} --vmid 100`, `${bin} --storage local --json`],
  }, async (transport, connection, ctx) => {
    const vmid = textOption(ctx, "vmid");
    const backups = await listBackups(transport, { vmid: vmid === undefined ? undefined : parseVmid(vmid), storage: textOption(ctx, "storage") });
    return {
      data: { connection, backups },
      text: backups.length
        ? table(["VOLUME", "GUEST", "CREATED", "SIZE", "STORAGE", "NODE", "PROTECTED", "NOTES"], backups.map((b) => [b.volid, backupGuest(b), b.createdAt ?? "-", bytes(b.size), b.storage, b.node, b.protected ? "yes" : "no", b.notes?.replace(/\s+/g, " ") ?? "-"]))
        : "No backup yet.",
    };
  });
}

function backupCreateCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox backup create 100`;
  return {
    name: "create",
    description: "Back up a VM or container.",
    longDescription: "Older backups are kept, whatever the retention of the storage says; when that limit is reached, Proxmox refuses the new one.",
    arguments: [VMID_ARGUMENT],
    options: [
      CONNECTION_OPTION,
      { name: "--storage", description: "Storage of the backup; optional when the node has only one for backups.", argument: { name: "storage" } },
      { name: "--mode", description: "How the guest is copied (default snapshot): stop keeps it off meanwhile.", argument: { name: "mode", values: BACKUP_MODES } },
      { name: "--compress", description: "Compression (default zstd); not used by a Proxmox Backup Server.", argument: { name: "type", values: BACKUP_COMPRESSIONS } },
      { name: "--notes", description: "Text kept with the backup; Proxmox fills in {{guestname}}, {{node}} and {{vmid}}.", argument: { name: "text" } },
      { name: "--protected", description: "Protect the backup against removal." },
      timeoutOption(COPY_TIMEOUT_MS),
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --storage local --notes 'before the upgrade' --protected --yes --json`],
    run: guarded(async (ctx) => {
      const vmid = vmidOf(ctx);
      const mode = choice(ctx, "mode", BACKUP_MODES);
      const compress = choice(ctx, "compress", BACKUP_COMPRESSIONS);
      const request = (connection: string): BackupCreateRequest => ({ connection, vmid, storage: textOption(ctx, "storage"), mode, compress, notes: textOption(ctx, "notes"), protected: ctx.options.protected === true });
      return runChange(ctx, deps, {
        action: "backup create",
        timeoutMs: timeoutOf(ctx, COPY_TIMEOUT_MS),
        plan: (transport, connection) => planBackup(transport, request(connection)),
        describe: (p) => `Back up ${guestLabel(p.type, p.vmid, p.name)} to ${p.storage}, mode ${p.mode}`,
        details: (p) => [
          ["Status", p.status], ["Storage", p.storage], ["Mode", p.mode], ["Compression", p.compress ?? p.compressNote ?? "-"],
          ["Notes", p.notes ?? "-"], ["Protected", p.protected ? "yes" : "no"], ["Retention", "older backups are kept"],
        ],
        run: (transport, connection, options) => runBackup(transport, request(connection), options),
        done: ({ plan, backup }) => `Backed up ${guestLabel(plan.type, plan.vmid, plan.name)} to ${backup ? `${backup.volid} (${bytes(backup.size)})` : plan.storage}.`,
      });
    }),
  };
}

function backupRemoveCommand(deps: ProxmoxDeps): Command {
  const volume = "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst";
  const bin = `${manifest.bin} proxmox backup remove ${volume}`;
  return {
    name: "remove",
    description: "Delete a backup; it cannot be undone.",
    arguments: [VOLUME_ARGUMENT],
    options: [
      CONNECTION_OPTION,
      timeoutOption(ACTION_TIMEOUT_MS),
      { name: "--confirm", description: "The volume again, to confirm; --yes does not replace it.", argument: { name: "volume" } },
      IGNORED_YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --confirm ${volume}`],
    run: guarded(async (ctx) => {
      const request = (connection: string) => ({ connection, volume: ctx.args[0] ?? "" });
      return runChange(ctx, deps, {
        action: "backup remove",
        timeoutMs: timeoutOf(ctx),
        plan: (transport, connection) => planBackupRemoval(transport, request(connection)),
        describe: (p) => `Remove the backup ${p.volume} of ${backupGuest(p.backup)}`,
        details: (p) => backupDetails(p.backup),
        typed: ctx.args[0] ?? "",
        run: (transport, connection, options) => runBackupRemoval(transport, request(connection), options),
        done: ({ plan }) => `Removed the backup ${plan.volume} of ${backupGuest(plan.backup)}.`,
      });
    }),
  };
}

function backupRestoreCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox backup restore local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst`;
  return {
    name: "restore",
    description: "Restore a backup to a new VM or container, or over a stopped one.",
    longDescription: "Without --vmid the backup goes to the next free id. Over an existing guest it needs --force and --confirm with its id, and the present disks are lost.",
    arguments: [VOLUME_ARGUMENT],
    options: [
      CONNECTION_OPTION,
      { name: "--vmid", description: "Id of the restored guest, 100 to 999999999; the next free one by default.", argument: { name: "vmid" } },
      { name: "--storage", description: "Storage of the disks; by default the one in the backup for a VM, and the one Proxmox chooses for a container.", argument: { name: "storage" } },
      { name: "--force", description: "Replace the stopped guest that has the id; its present disks are lost." },
      timeoutOption(COPY_TIMEOUT_MS),
      { name: "--confirm", description: "The vmid again, to confirm --force; --yes does not replace it.", argument: { name: "vmid" } },
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --storage local-lvm --yes`, `${bin} --vmid 100 --force --confirm 100 --json`],
    run: guarded(async (ctx) => {
      const vmid = newIdOf(ctx, "vmid");
      const force = ctx.options.force === true;
      const request = (connection: string): BackupRestoreRequest => ({ connection, volume: ctx.args[0] ?? "", vmid, force, storage: textOption(ctx, "storage") });
      return runChange(ctx, deps, {
        action: "backup restore",
        timeoutMs: timeoutOf(ctx, COPY_TIMEOUT_MS),
        plan: (transport, connection) => planRestore(transport, request(connection)),
        describe: (p) => `Restore ${p.volume} to ${p.replaces ? guestLabel(p.type, p.vmid, p.replaces.name) : `the new ${p.type} ${p.vmid}`}`,
        details: (p) => [
          ...backupDetails(p.backup),
          ["Target id", String(p.vmid)],
          ["Replaces", p.replaces ? `${guestLabel(p.type, p.vmid, p.replaces.name)}, ${p.replaces.status}` : "nothing"],
          ["Storage", p.storage ?? (p.type === "vm" ? "the one in the backup" : "chosen by Proxmox")],
          ["Network", p.unique ? "new MAC addresses, so the copy does not clash with the original" : "as in the backup"],
        ],
        typed: force ? String(vmid) : undefined,
        // The id accepted at the prompt is the one used, even if a lower one became free.
        run: (transport, connection, options, shown) => runRestore(transport, { ...request(connection), ...(shown ? { vmid: shown.vmid } : {}) }, options),
        done: ({ plan, guest }) => `Restored ${plan.volume} to ${guestLabel(guest.type, guest.vmid, guest.name)} on node ${guest.node}, now ${guest.status}.`,
      });
    }),
  };
}

const changeLines = (changes: FieldChange[]): Array<[string, string]> => changes.map((c) => [CHANGE_LABEL[c.field] ?? c.field, `${c.current ?? "not set"} → ${c.next ?? "not set"}${CHANGE_UNIT[c.field] ?? ""}`]);
const CHANGE_UNIT: Record<string, string> = { memory: " MiB", swap: " MiB" };
const CHANGE_LABEL: Record<string, string> = {
  notes: "Notes", protected: "Protected", schedule: "Schedule", storage: "Storage", guests: "Guests", node: "Only node", mode: "Mode",
  compress: "Compression", enabled: "Enabled", retention: "Retention", notesTemplate: "Notes", comment: "Comment",
  cores: "Cores", memory: "Memory", swap: "Swap", name: "Name", description: "Description", onboot: "On boot",
  bridge: "Bridge", vlan: "VLAN", firewall: "Firewall", model: "Model", ip: "Address", gateway: "Gateway",
  address: "Address", address6: "IPv6", gateway6: "Gateway v6", ports: "Ports", vlanAware: "VLAN aware", members: "Members", bondMode: "Mode",
  bondPrimary: "Primary", vlanDevice: "VLAN on", vlanId: "VLAN", mtu: "MTU", autostart: "On boot",
};

function backupUpdateCommand(deps: ProxmoxDeps): Command {
  const volume = "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst";
  const bin = `${manifest.bin} proxmox backup update ${volume}`;
  return {
    name: "update",
    description: "Change the notes or the protection of a backup.",
    longDescription: "Taking the protection off lets the backup be deleted, also by the retention of a backup job, so it needs --confirm with the volume.",
    arguments: [VOLUME_ARGUMENT],
    options: [
      CONNECTION_OPTION,
      { name: "--notes", description: "New notes of the backup; an empty text erases them.", argument: { name: "text" } },
      { name: "--protected", description: "Protect the backup against removal, or take the protection off.", argument: { name: "state", values: ["true", "false"] } },
      { name: "--confirm", description: "The volume again, to take the protection off; --yes does not replace it.", argument: { name: "volume" } },
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --notes 'before the disk swap' --dry-run`, `${bin} --protected true --yes`, `${bin} --protected false --confirm ${volume} --json`],
    run: guarded(async (ctx) => {
      const state = choice(ctx, "protected", ["true", "false"]);
      const request = (connection: string): BackupUpdateRequest => ({ connection, volume: ctx.args[0] ?? "", notes: textOption(ctx, "notes"), protected: state === undefined ? undefined : state === "true" });
      return runChange(ctx, deps, {
        action: "backup update",
        plan: (transport, connection) => planBackupUpdate(transport, request(connection)),
        unchanged: (p) => (p.changes.length ? null : `The backup ${p.volume} ${state === undefined ? "already has these notes" : `is already ${p.backup.protected ? "protected" : "not protected"}`}: nothing to do.`),
        describe: (p) => `Update the backup ${p.volume} of ${backupGuest(p.backup)}`,
        details: (p) => changeLines(p.changes),
        typed: (p) => (p.unprotects ? p.volume : undefined),
        run: (transport, connection) => runBackupUpdate(transport, request(connection), { confirmed: textOption(ctx, "confirm") === ctx.args[0] }),
        done: ({ backup }) => `Updated the backup ${backup.volid} of ${backupGuest(backup)}: ${backup.protected ? "protected" : "not protected"}, notes ${backup.notes ? `"${backup.notes}"` : "empty"}.`,
      });
    }),
  };
}

/* ------------------------------------------------------------- Backup jobs */

const JOB_ARGUMENT = { name: "id", description: "Id of the job, as shown by `backup job list`.", required: true } as const;
const STORAGE_RETENTION = "the retention of the storage";
const retentionLine = (retention: JobRetention | null) => (retention ? retentionText(retention) : STORAGE_RETENTION);
const jobGuestsText = (guests: JobGuest[]) => guests.map((g) => `${g.vmid} (${g.name ?? (g.type ? "no name" : "no longer exists")})`).join(", ") || "none";

function jobDetails(job: Omit<BackupJob, "id" | "nextRun" | "enabled"> & { guests: JobGuest[]; compressNote?: string | null }): Array<[string, string]> {
  return [
    ["Schedule", job.schedule ?? "-"], ["Storage", job.storage ?? "-"], ["Selection", selectionText(job.selection)], ["Guests", jobGuestsText(job.guests)], ["Only node", job.node ?? "any"],
    ["Mode", job.mode], ["Compression", job.compress ?? job.compressNote ?? "-"], ["Retention", retentionLine(job.retention)], ["Notes", job.notesTemplate ?? "-"], ["Comment", job.comment ?? "-"],
  ];
}

const jobOptions = (ctx: Context): JobOptions => ({
  schedule: textOption(ctx, "schedule"), storage: textOption(ctx, "storage"),
  vmid: textOption(ctx, "vmid"), all: ctx.options.all === true, exclude: textOption(ctx, "exclude"), pool: textOption(ctx, "pool"),
  node: textOption(ctx, "node"), mode: textOption(ctx, "mode"), compress: textOption(ctx, "compress"),
  keep: Object.fromEntries(KEEP_RULES.map((rule) => [rule, textOption(ctx, `keep-${rule}`)])), keepAll: ctx.options["keep-all"] === true,
  notesTemplate: textOption(ctx, "notes-template"), comment: textOption(ctx, "comment"),
});

/** Options of the creation and of the update; the defaults only exist in the first. */
const jobOptionDefinitions = (create: boolean): OptionDefinition[] => [
  { name: "--schedule", description: "When it runs, as a calendar event of Proxmox: 'mon..fri 02:00', 'sat 03:00', 'daily'.", argument: { name: "event" } },
  { name: "--storage", description: "Storage of the backups.", argument: { name: "storage" } },
  { name: "--vmid", description: "Back up these guests, ids separated by commas.", argument: { name: "vmids" } },
  { name: "--all", description: "Back up every VM and container, also the ones created later." },
  { name: "--exclude", description: "Ids left out of --all, separated by commas.", argument: { name: "vmids" } },
  { name: "--pool", description: "Back up the guests of this pool.", argument: { name: "pool" } },
  { name: "--node", description: "Run only on this node; the guests of the others are left out.", argument: { name: "node" } },
  { name: "--mode", description: `How the guests are copied${create ? " (default snapshot)" : ""}: stop keeps them off meanwhile.`, argument: { name: "mode", values: BACKUP_MODES } },
  { name: "--compress", description: `Compression${create ? " (default zstd)" : ""}; not used by a Proxmox Backup Server.`, argument: { name: "type", values: BACKUP_COMPRESSIONS } },
  ...KEEP_RULES.map((rule): OptionDefinition => ({ name: `--keep-${rule}`, description: rule === "last" ? "Keep this many of the newest backups of each guest." : `Keep the newest backup of each of this many ${{ hourly: "hours", daily: "days", weekly: "weeks", monthly: "months", yearly: "years" }[rule]}.`, argument: { name: "n" } })),
  { name: "--keep-all", description: "Keep every backup." },
  { name: "--notes-template", description: "Notes of each backup; Proxmox fills in {{guestname}}, {{node}} and {{vmid}}.", argument: { name: "text" } },
  { name: "--comment", description: "Text kept with the job.", argument: { name: "text" } },
];

function jobReadCommands(deps: ProxmoxDeps): Command[] {
  const bin = `${manifest.bin} proxmox backup job`;
  return [
    readCommand(deps, {
      name: "list",
      description: "Backup jobs with schedule, state, storage, guests, retention and next run.",
      examples: [`${bin} list`, `${bin} list --json`],
    }, async (transport, connection) => {
      const jobs = await listBackupJobs(transport);
      return {
        data: { connection, jobs },
        text: jobs.length
          ? table(["ID", "SCHEDULE", "STATE", "STORAGE", "GUESTS", "NODE", "MODE", "COMPRESSION", "RETENTION", "NEXT RUN", "COMMENT"], jobs.map((j) => [
            j.id, j.schedule ?? "-", j.enabled ? "on" : "off", j.storage ?? "-", selectionText(j.selection), j.node ?? "any", j.mode, j.compress ?? "-",
            j.retention ? retentionText(j.retention) : "storage", j.nextRun ?? "-", j.comment?.replace(/\s+/g, " ") ?? "-",
          ]))
          : "No backup job yet.",
      };
    }),
    readCommand(deps, {
      name: "show",
      description: "One backup job with the VMs and containers it covers.",
      arguments: [JOB_ARGUMENT],
      examples: [`${bin} show backup-1a2b3c4d-5e6f`, `${bin} show backup-1a2b3c4d-5e6f --json`],
    }, async (transport, connection, ctx) => {
      const job = await getBackupJob(transport, ctx.args[0] ?? "");
      const lines: Array<[string, string]> = [["State", job.enabled ? "on" : "off"], ...jobDetails(job), ["Next run", job.nextRun ?? "-"]];
      return { data: { connection, job }, text: [`Backup job ${job.id}`, ...lines.map(([label, value]) => `  ${label.padEnd(11)} ${value}`)].join("\n") };
    }),
  ];
}

function jobCreateCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox backup job create`;
  return {
    name: "create",
    description: "Schedule automatic backups of VMs and containers.",
    longDescription: "Choose the guests with --vmid, --all or --pool. Without a --keep option the retention of the storage applies; with one, the backups beyond it are deleted at each run, except the protected ones.",
    options: [CONNECTION_OPTION, ...jobOptionDefinitions(true), { name: "--disabled", description: "Create the job off." }, YES_OPTION, DRY_RUN_OPTION],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --schedule 'mon..fri 02:00' --storage pbs --vmid 100,101 --dry-run`, `${bin} --schedule daily --storage local --all --exclude 105 --keep-daily 7 --keep-weekly 4 --yes --json`],
    run: guarded(async (ctx) => {
      const request = (connection: string): JobCreateRequest => ({ connection, ...jobOptions(ctx), disabled: ctx.options.disabled === true });
      return runChange(ctx, deps, {
        action: "backup job create",
        item: "backup-job",
        plan: (transport, connection) => planJobCreation(transport, request(connection)),
        describe: (p) => `Create a backup job of ${selectionText(p.selection)} to ${p.storage}, ${p.schedule}${p.enabled ? "" : ", off"}`,
        details: (p) => jobDetails(p),
        run: (transport, connection) => runJobCreation(transport, request(connection)),
        done: ({ id, plan, job }) => `Created the backup job ${id}, ${plan.schedule}${plan.enabled ? "" : ", off"}${job?.nextRun ? `; next run ${job.nextRun}` : ""}.`,
      });
    }),
  };
}

function jobUpdateCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox backup job update backup-1a2b3c4d-5e6f`;
  return {
    name: "update",
    description: "Change a backup job, or turn it on or off; only what is different is sent.",
    longDescription: "Another way of choosing the guests replaces the present one. A --keep option changes that rule and leaves the others; --clear retention goes back to the retention of the storage.",
    arguments: [JOB_ARGUMENT],
    options: [
      CONNECTION_OPTION, ...jobOptionDefinitions(false),
      { name: "--enable", description: "Turn the job on." },
      { name: "--disable", description: "Turn the job off; its guests get no automatic backup from it." },
      { name: "--clear", description: "Take options out, separated by commas: retention, comment, notes-template, node.", argument: { name: "options" } },
      YES_OPTION, DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --schedule daily --dry-run`, `${bin} --disable --yes`, `${bin} --all --exclude 105 --clear comment --yes --json`],
    run: guarded(async (ctx) => {
      const request = (connection: string): JobUpdateRequest => ({ connection, id: ctx.args[0] ?? "", ...jobOptions(ctx), enable: ctx.options.enable === true, disable: ctx.options.disable === true, clear: textOption(ctx, "clear") });
      return runChange(ctx, deps, {
        action: "backup job update",
        item: ctx.args[0],
        plan: (transport, connection) => planJobUpdate(transport, request(connection)),
        unchanged: (p) => {
          if (p.changes.length) return null;
          const state = ctx.options.enable || ctx.options.disable ? `is already ${p.job.enabled ? "on" : "off"}` : "already has these values";
          return `The backup job ${p.id} ${state}: nothing to do.${p.compressNote ? ` Note: ${p.compressNote}.` : ""}`;
        },
        describe: (p) => `Update the backup job ${p.id}`,
        details: (p) => [
          ...changeLines(p.changes),
          ...(p.guests ? [["Covers", jobGuestsText(p.guests)] as [string, string]] : []),
          ...(p.compressNote ? [["Compression", p.compressNote] as [string, string]] : []),
        ],
        run: (transport, connection) => runJobUpdate(transport, request(connection)),
        done: ({ id, plan }) => `Updated the backup job ${id}: ${changeLines(plan.changes).map(([label, value]) => `${label.toLowerCase()} ${value}`).join("; ")}.`,
      });
    }),
  };
}

function jobRemoveCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox backup job remove backup-1a2b3c4d-5e6f`;
  return {
    name: "remove",
    description: "Delete a backup job; the backups already made are kept.",
    arguments: [JOB_ARGUMENT],
    options: [CONNECTION_OPTION, { name: "--confirm", description: "The id again, to confirm; --yes does not replace it.", argument: { name: "id" } }, IGNORED_YES_OPTION, DRY_RUN_OPTION],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --confirm backup-1a2b3c4d-5e6f --json`],
    run: guarded(async (ctx) => {
      const id = ctx.args[0] ?? "";
      return runChange(ctx, deps, {
        action: "backup job remove",
        item: id,
        plan: (transport, connection) => planJobRemoval(transport, { connection, id }),
        describe: (p) => `Remove the backup job ${p.id}`,
        details: (p) => jobDetails(p.job),
        typed: id,
        run: (transport, connection) => runJobRemoval(transport, { connection, id }),
        done: ({ confirmed }) => `Removed the backup job ${id}${confirmed ? "" : "; the list could not be read again to check it"}. The backups already made are kept.`,
      });
    }),
  };
}

function jobRunCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox backup job run backup-1a2b3c4d-5e6f`;
  return {
    name: "run",
    description: "Run a backup job now, with one backup per node.",
    longDescription: "Uses the guests, also the templates, and every backup option of the job, such as storage, mode, compression, notes, retention and protection, one node after the other. A node that fails does not stop the next ones, and the command then ends with a failure. The schedule of the job stays as it is.",
    arguments: [JOB_ARGUMENT],
    options: [
      CONNECTION_OPTION,
      { name: "--node", description: "Run only on this node.", argument: { name: "node" } },
      { name: "--timeout", description: `Seconds to wait for the Proxmox task of each node (default ${JOB_RUN_TIMEOUT_MS / 1000}).`, argument: { name: "seconds" } },
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --yes`, `${bin} --node pve1 --yes --json`],
    run: guarded(async (ctx) => {
      const id = ctx.args[0] ?? "";
      const request = (connection: string): JobRunRequest => ({ connection, id, node: textOption(ctx, "node") });
      const nodeLine = (r: JobNodeResult) => `${r.node}: ${r.ok ? `backed up ${r.vmids.join(", ")} (${r.message}). Task: ${r.upid}` : `failed for ${r.vmids.join(", ")}. ${r.message}`}`;
      return runChange(ctx, deps, {
        action: "backup job run",
        item: id,
        timeoutMs: timeoutOf(ctx, JOB_RUN_TIMEOUT_MS),
        plan: (transport, connection) => planJobRun(transport, request(connection)),
        describe: (p) => `Run the backup job ${p.id} now on ${p.runs.map((r) => r.node).join(", ")}`,
        details: (p) => [
          ...p.runs.map((r): [string, string] => ["Guests", `${r.node}: ${jobGuestsText(r.guests)}`]),
          ["Storage", p.storage ?? "-"], ["Mode", p.mode], ["Compression", p.compress ?? "-"], ["Retention", retentionLine(p.retention)], ["Notes", p.notesTemplate ?? "-"],
          ...(Object.keys(p.options).length ? [["Options", Object.entries(p.options).map(([name, value]) => `${name}=${Array.isArray(value) ? value.join(" ") : value}`).join(", ")] as [string, string]] : []),
        ],
        run: (transport, connection, options) => runJobRun(transport, request(connection), options),
        failure: ({ runs }) => {
          const failed = runs.filter((r) => !r.ok);
          const [first] = failed;
          if (!first) return undefined;
          // The code of the first failure, as if it were the only backup.
          const { code } = asAppError(new ProxmoxError(first.errorKind ?? "task-failed", first.message)) as AppError;
          return { code, text: [`The backup job ${id} failed on ${failed.length} of ${runs.length} ${runs.length === 1 ? "node" : "nodes"}.`, ...runs.map((r) => `  ${nodeLine(r)}`)].join("\n") };
        },
        done: ({ runs }) => [`Ran the backup job ${id}.`, ...runs.map((r) => `  ${nodeLine(r)}`)].join("\n"),
      });
    }),
  };
}

function uncoveredCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox backup uncovered`;
  return readCommand(deps, {
    name: "uncovered",
    description: "VMs and containers that are in no backup job.",
    examples: [bin, `${bin} --json`],
  }, async (transport, connection) => {
    const guests = await listUncoveredGuests(transport);
    return {
      data: { connection, guests },
      text: guests.length ? table(["VMID", "NAME", "TYPE"], guests.map((g) => [String(g.vmid), g.name ?? "-", g.type])) : "Every VM and container is in a backup job.",
    };
  });
}

function backupCommand(deps: ProxmoxDeps): Command {
  return {
    name: "backup",
    description: "List, create, update, remove or restore backups of VMs and containers, and schedule them.",
    subcommands: [
      backupListCommand(deps), backupCreateCommand(deps), backupUpdateCommand(deps), backupRemoveCommand(deps), backupRestoreCommand(deps),
      {
        name: "job",
        description: "List, show, create, update, run or remove the backup jobs of the cluster.",
        subcommands: [...jobReadCommands(deps), jobCreateCommand(deps), jobUpdateCommand(deps), jobRunCommand(deps), jobRemoveCommand(deps)],
      },
      uncoveredCommand(deps),
    ],
  };
}

/* ----------------------------------------------------------------- Network */

const INTERFACE_ARGUMENT = { name: "interface", description: "Name of the interface, as shown by `proxmox network list`.", required: true } as const;
const NETWORK_NODE_OPTION: OptionDefinition = { name: "--node", description: "Node of the interface; optional when the connection has only one.", argument: { name: "node" } };
const ALLOW_MANAGEMENT_OPTION: OptionDefinition = { name: "--allow-management", description: "Allow a change of the interface the node is reached by, which may take it off the network." };
const EXPECT_OPTION: OptionDefinition = { name: "--expect", description: "Digest of the plan that was read (pendingDigest of --dry-run --json): go on only if the pending changes are still the same.", argument: { name: "digest" } };
const PENDING_NOTE = "pending until `proxmox network apply`";

const indented = (block: string, by: string) => block.trimEnd().split("\n").map((l) => `${by}${l}`.trimEnd()).join("\n");
const addressText = (i: NetworkInterface) => [i.cidr ?? (i.method === "dhcp" ? "dhcp" : null), i.cidr6 ?? (i.method6 === "dhcp" || i.method6 === "auto" ? `${i.method6} (IPv6)` : null)].filter(Boolean).join(", ") || "-";
const partsText = (i: NetworkInterface) => [...i.ports, ...i.members].join(", ") || (i.vlanDevice === null ? "-" : `${i.vlanDevice}, VLAN ${i.vlanId ?? "-"}`);

function networkUseLines({ guests, guestsNotRead, parent, vlans }: NetworkUse): Array<[string, string]> {
  return [
    ...(parent ? [["In", parent] as [string, string]] : []),
    ...(vlans.length ? [["VLANs on it", vlans.join(", ")] as [string, string]] : []),
    ...(guests.length ? [["Guests", guests.map((g) => `${g.vmid} ${g.name || "no name"} (${g.nic})`).join(", ")] as [string, string]] : []),
    ...(guestsNotRead.length ? [["Not read", guestsNotRead.join(", ")] as [string, string]] : []),
  ];
}

/** Values of an interface; the ones of another type are left out. */
function interfaceLines(i: NetworkInterface): Array<[string, string]> {
  return [
    ["Type", i.type === "other" ? `${i.rawType ?? "unknown"}, only read` : i.type],
    ["Active", i.active ? "yes" : "no"],
    ["On boot", i.autostart ? "yes" : "no"],
    ["Address", addressText(i)],
    ["Gateway", [i.gateway, i.gateway6].filter(Boolean).join(", ") || "-"],
    ...(i.type === "bridge" || i.ports.length ? [["Ports", i.ports.join(", ") || "none"], ["VLAN aware", i.vlanAware ? "yes" : "no"]] as Array<[string, string]> : []),
    ...(i.type === "bond" || i.members.length ? [["Members", i.members.join(", ") || "none"], ["Mode", i.bondMode ?? "-"], ["Primary", i.bondPrimary ?? "-"]] as Array<[string, string]> : []),
    ...(i.type === "vlan" ? [["VLAN", `${i.vlanId ?? "-"} on ${i.vlanDevice ?? "-"}`] as [string, string]] : []),
    ["MTU", i.mtu === null ? "default" : String(i.mtu)],
    ["Comment", i.comment?.replace(/\s+/g, " ") ?? "-"],
  ];
}

function interfaceText(i: NetworkInterfaceDetail): string {
  const { usedBy } = i;
  const lines = [...interfaceLines(i), ...networkUseLines(usedBy)];
  return [
    `Interface ${i.name} of node ${i.node}`,
    ...lines.map(([label, value]) => `${label.padEnd(11)} ${value}`),
    ...(i.management ? [`! Management: node ${i.node} is reached through it.`] : []),
    ...(i.pending ? ["! It has a change that is not applied yet."] : []),
    ...(usedBy.guestsNotRead.length ? [`! The configuration of ${usedBy.guestsNotRead.join(", ")} could not be read, and may use it too.`] : []),
  ].join("\n");
}

/** What waits on one node, and what could not be found out. */
function nodeStateText({ node, pending, pendingKnown, management }: NodeNetworkState, connection: string, only: boolean): string {
  const target = `--node ${node}${only ? "" : ` --connection ${connection}`}`;
  return [
    !pendingKnown ? `! ${node}: what is pending cannot be read through this connection; use one through the API, or run it on that node.`
      : pending === null ? `${node}: no pending changes; the saved configuration is the one in use.`
        : `! ${node}: there are pending changes, not in use yet. Apply them with \`proxmox network apply ${target}\`, or discard them with \`proxmox network revert ${target}\`.\n${indented(pending, "    ")}`,
    ...(management.length ? [] : [`! ${node}: the management interface was not identified.`]),
  ].join("\n");
}

const networkValueDefinitions = (create: boolean): OptionDefinition[] => {
  const clear = create ? "" : "; an empty value takes it out";
  return [
    { name: "--ports", description: `Ports of a bridge, separated by commas${clear}.`, argument: { name: "interfaces" } },
    { name: "--vlan-aware", description: "Let the bridge carry the VLANs of the guests." },
    ...(create ? [] : [{ name: "--no-vlan-aware", description: "Do not carry the VLANs of the guests." }]),
    { name: "--members", description: "Members of a bond, two or more, separated by commas.", argument: { name: "interfaces" } },
    { name: "--bond-mode", description: `Mode of a bond${create ? " (default balance-rr)" : ""}.`, argument: { name: "mode", values: BOND_MODES } },
    { name: "--bond-primary", description: `Member an active-backup bond prefers${clear}.`, argument: { name: "interface" } },
    { name: "--vlan-device", description: "Interface a VLAN with its own name goes on.", argument: { name: "interface" } },
    { name: "--vlan-id", description: "Number of a VLAN with its own name, 1 to 4094.", argument: { name: "number" } },
    { name: "--address", description: `IPv4 address with its mask, such as 10.0.1.1/24${clear}.`, argument: { name: "address" } },
    { name: "--gateway", description: `IPv4 gateway; a node has only one${clear}.`, argument: { name: "address" } },
    { name: "--address6", description: `IPv6 address with its size, such as fd00::1/64${clear}.`, argument: { name: "address" } },
    { name: "--gateway6", description: `IPv6 gateway; a node has only one${clear}.`, argument: { name: "address" } },
    { name: "--mtu", description: `MTU, 1280 to 65520${clear}.`, argument: { name: "bytes" } },
    ...(create ? [] : [{ name: "--autostart", description: "Start it with the node." }]),
    { name: "--no-autostart", description: "Do not start it with the node." },
    { name: "--comment", description: `Comment${clear}.`, argument: { name: "text" } },
  ];
};

/** Two options that say the opposite; undefined without either. */
function switchOf(ctx: Context, name: string): boolean | undefined {
  const [on, off] = [ctx.options[name] === true, ctx.options[`no-${name}`] === true];
  if (on && off) throw error.usage(`Use --${name} or --no-${name}, not both.`, { option: `--${name}` });
  return on || off ? on : undefined;
}

const networkValues = (ctx: Context): NetworkValues => ({
  ports: textOption(ctx, "ports"), vlanAware: switchOf(ctx, "vlan-aware"), members: textOption(ctx, "members"),
  bondMode: textOption(ctx, "bond-mode"), bondPrimary: textOption(ctx, "bond-primary"), vlanDevice: textOption(ctx, "vlan-device"), vlanId: textOption(ctx, "vlan-id"),
  address: textOption(ctx, "address"), gateway: textOption(ctx, "gateway"), address6: textOption(ctx, "address6"), gateway6: textOption(ctx, "gateway6"),
  mtu: textOption(ctx, "mtu"), autostart: switchOf(ctx, "autostart"), comment: textOption(ctx, "comment"),
});

const savedText = (command: string) => `The change is pending and not in use yet. Apply it with: ${command}`;
const warned = (text: string, warning: string | null) => (warning ? `${text}\n! ${warning}` : text);

function networkReadCommands(deps: ProxmoxDeps): Command[] {
  const bin = `${manifest.bin} proxmox network`;
  return [
    readCommand(deps, {
      name: "list",
      description: "Network interfaces of the nodes with type, state, address, ports and start, and the changes not applied yet.",
      options: [NODE_OPTION, { name: "--type", description: "Show only this type; other is what is only read, such as Open vSwitch.", argument: { name: "type", values: NETWORK_TYPES } }],
      examples: [`${bin} list`, `${bin} list --node pve1 --type bridge`, `${bin} list --node pve1 --json`],
    }, async (transport, connection, ctx) => {
      const { interfaces, nodes, offlineNodes } = await listNetwork(transport, { node: textOption(ctx, "node"), type: choice(ctx, "type", NETWORK_TYPES) });
      const marks = (i: NetworkInterface) => [i.management ? "management" : null, i.pending ? "pending" : null].filter(Boolean).join(", ") || "-";
      const text = [
        table(["NAME", "NODE", "TYPE", "ACTIVE", "ON BOOT", "ADDRESS", "GATEWAY", "PORTS", "NOTES", "COMMENT"], interfaces.map((i) => [
          i.name, i.node, i.type === "other" ? (i.rawType ?? "unknown") : i.type, i.active ? "yes" : "no", i.autostart ? "yes" : "no", addressText(i),
          [i.gateway, i.gateway6].filter(Boolean).join(", ") || "-", partsText(i), marks(i), i.comment?.replace(/\s+/g, " ") ?? "-",
        ])),
        ...nodes.map((n) => nodeStateText(n, connection, transport.origin?.only !== false)),
        ...(offlineNodes.length ? [`! Offline, not read: ${offlineNodes.join(", ")}.`] : []),
      ].join("\n");
      return { data: { connection, interfaces, nodes, offlineNodes }, text };
    }),
    readCommand(deps, {
      name: "show",
      description: "One network interface of a node, with the guests, bridges and VLANs that use it.",
      arguments: [INTERFACE_ARGUMENT],
      options: [NETWORK_NODE_OPTION],
      examples: [`${bin} show vmbr0 --node pve1`, `${bin} show eno1 --node pve1 --json`],
    }, async (transport, connection, ctx) => {
      const found = await getNetworkInterface(transport, textOption(ctx, "node"), ctx.args[0] ?? "");
      return { data: { connection, interface: found }, text: interfaceText(found) };
    }),
  ];
}

function networkCreateCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox network create --node pve1`;
  return {
    name: "create",
    description: "Create a bridge, a VLAN or a bond on a node; it is only in use after `proxmox network apply`.",
    longDescription: "A VLAN named after its interface, such as vmbr0.30, needs nothing else; one with its own name needs --vlan-device and --vlan-id. The interface starts with the node unless --no-autostart is given.",
    options: [
      CONNECTION_OPTION,
      NETWORK_NODE_OPTION,
      { name: "--type", description: "Type of the interface.", argument: { name: "type", values: EDITABLE_NETWORK_TYPES } },
      { name: "--name", description: "Name: vmbr1 for a bridge, bond0 for a bond, vmbr0.30 or vlan30 for a VLAN.", argument: { name: "name" } },
      ...networkValueDefinitions(true),
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [
      `${bin} --type bridge --name vmbr1 --ports eno2 --address 10.0.1.1/24 --dry-run`,
      `${bin} --type vlan --name vmbr0.30 --yes`,
      `${bin} --type bond --name bond1 --members eno2,eno3 --bond-mode 802.3ad --yes --json`,
    ],
    run: guarded(async (ctx) => {
      const options = { node: textOption(ctx, "node"), type: choice(ctx, "type", EDITABLE_NETWORK_TYPES), name: textOption(ctx, "name"), ...networkValues(ctx) };
      const request = (connection: string): NetworkCreateRequest => ({ connection, ...options });
      return runChange(ctx, deps, {
        action: "network create",
        item: options.name,
        plan: (transport, connection) => planNetworkCreate(transport, request(connection)),
        describe: (p) => `Create the ${p.type} ${p.name}, ${PENDING_NOTE}`,
        details: (p) => [["Interface", p.name], ["Type", p.type], ...p.values.map(({ field, value }): [string, string] => [CHANGE_LABEL[field] ?? field, value])],
        run: (transport, connection) => runNetworkCreate(transport, request(connection)),
        done: ({ plan, applyCommand }) => warned(`Saved the new ${plan.type} ${plan.name} of node ${plan.node}. ${savedText(applyCommand)}`, plan.warning),
      });
    }),
  };
}

function networkSetCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox network set vmbr1 --node pve1`;
  return {
    name: "set",
    description: "Change a network interface of a node; the change is only in use after `proxmox network apply`.",
    longDescription: "What is not mentioned stays. A physical interface only takes --comment, --mtu, --autostart and --no-autostart.",
    arguments: [INTERFACE_ARGUMENT],
    options: [CONNECTION_OPTION, NETWORK_NODE_OPTION, ...networkValueDefinitions(false), ALLOW_MANAGEMENT_OPTION, YES_OPTION, DRY_RUN_OPTION],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --address 10.0.2.1/24 --comment internal --dry-run`, `${bin} --address= --gateway= --yes`, `${bin} --ports eno2,eno3 --yes --json`],
    run: guarded(async (ctx) => {
      const allowManagement = ctx.options["allow-management"] === true;
      const options = { name: ctx.args[0] ?? "", node: textOption(ctx, "node"), allowManagement, ...networkValues(ctx) };
      const request = (connection: string): NetworkSetRequest => ({ connection, ...options });
      return runChange(ctx, deps, {
        action: "network set",
        item: options.name,
        plan: (transport, connection) => planNetworkSet(transport, request(connection)),
        unchanged: (p) => (p.changes.length ? null : `${p.name} of node ${p.node} already has these values: nothing to do.`),
        check: (p) => requireManagementPermission(p, allowManagement),
        describe: (p) => `Change ${p.name}, ${PENDING_NOTE}`,
        details: (p) => [["Interface", p.name], ["Type", p.type], ...changeLines(p.changes)],
        preview: (p) => changeLines(p.changes).map(([label, value]) => `  ${label.padEnd(11)} ${value}`).join("\n"),
        run: (transport, connection) => runNetworkSet(transport, request(connection)),
        done: ({ plan, applyCommand }) => warned(`Saved the change of ${plan.name} of node ${plan.node}. ${savedText(applyCommand)}`, plan.warning),
      });
    }),
  };
}

function networkRemoveCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox network remove vmbr1 --node pve1`;
  return {
    name: "remove",
    description: "Remove a bridge, a VLAN or a bond of a node; it is only gone after `proxmox network apply`.",
    longDescription: "The interface the node is reached by, its ports and its members are never removed, also with --allow-management.",
    arguments: [INTERFACE_ARGUMENT],
    options: [CONNECTION_OPTION, NETWORK_NODE_OPTION, { ...ALLOW_MANAGEMENT_OPTION, hidden: true }, YES_OPTION, DRY_RUN_OPTION],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --yes --json`],
    run: guarded(async (ctx) => {
      const name = ctx.args[0] ?? "";
      const request = (connection: string) => ({ connection, name, node: textOption(ctx, "node") });
      return runChange(ctx, deps, {
        action: "network remove",
        item: name,
        plan: (transport, connection) => planNetworkRemoval(transport, request(connection)),
        describe: (p) => `Remove the ${p.interface.type} ${p.name}, ${PENDING_NOTE}`,
        details: (p) => [["Interface", p.name], ...interfaceLines(p.interface), ...networkUseLines(p.usedBy)],
        run: (transport, connection) => runNetworkRemoval(transport, request(connection)),
        done: ({ plan, applyCommand }) => warned(`Saved the removal of ${plan.name} of node ${plan.node}. ${savedText(applyCommand)}`, plan.warning),
      });
    }),
  };
}

const nothingPending = (p: NetworkPendingPlan) => (p.pending === null ? `Node ${p.node} has no pending changes: nothing to do.` : null);
const pendingDetails = (p: NetworkPendingPlan): Array<[string, string]> => [["Changes", `\n${indented(p.pending ?? "", "    ")}`], ["Digest", p.pendingDigest ?? "-"]];
const pendingPreview = (p: NetworkPendingPlan) => indented(p.pending ?? "", "  ");

function expectOf(ctx: Context): string | undefined {
  const value = textOption(ctx, "expect");
  if (value !== undefined && !/^[0-9a-f]{64}$/.test(value)) throw error.usage(`Invalid --expect "${value}". Use the pendingDigest of the plan, 64 hexadecimal digits.`, { option: "--expect" });
  return value;
}

/** The plan of a real run is refused when it is not the expected one; a dry run always shows what is pending now. */
async function expectedPlan(ctx: Context, reading: Promise<NetworkPendingPlan>, expect: string | undefined): Promise<NetworkPendingPlan> {
  const plan = await reading;
  if (!ctx.options["dry-run"]) requireExpected(plan, expect);
  return plan;
}

function networkApplyCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox network apply --node pve1`;
  return {
    name: "apply",
    description: "Put the pending network changes of a node in use, reloading its network.",
    longDescription: "Applies everything that is pending on the node, also what was changed in Proxmox itself: the plan shows the whole difference. The node needs ifupdown2; without it, the changes take effect at its next restart.",
    options: [CONNECTION_OPTION, NETWORK_NODE_OPTION, ALLOW_MANAGEMENT_OPTION, EXPECT_OPTION, YES_OPTION, DRY_RUN_OPTION],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --yes`, `${bin} --allow-management --yes --json`],
    run: guarded(async (ctx) => {
      const allowManagement = ctx.options["allow-management"] === true;
      const expect = expectOf(ctx);
      const request = (connection: string): NetworkApplyRequest => ({ connection, node: textOption(ctx, "node"), allowManagement, expect });
      return runChange(ctx, deps, {
        action: "network apply",
        item: textOption(ctx, "node") ?? "network",
        timeoutMs: ACTION_TIMEOUT_MS,
        plan: (transport, connection) => expectedPlan(ctx, planNetworkApply(transport, request(connection)), expect),
        unchanged: nothingPending,
        check: (p) => requireManagementPermission(p, allowManagement),
        describe: (p) => `Apply the pending network changes of node ${p.node}`,
        details: pendingDetails,
        preview: pendingPreview,
        run: (transport, connection, options, shown) => runNetworkApply(transport, request(connection), options, shown),
        done: ({ plan, network }) => `Applied the pending network changes of node ${plan.node}.${network === null ? " The network could not be read afterwards: check that the node answers." : network.pending === null ? "" : " There are new pending changes."}`,
      });
    }),
  };
}

function networkRevertCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox network revert --node pve1`;
  return {
    name: "revert",
    description: "Discard the pending network changes of a node; the network in use stays as it is.",
    longDescription: "Discards everything that is pending on the node, also what was changed in Proxmox itself: the plan shows the whole difference.",
    options: [CONNECTION_OPTION, NETWORK_NODE_OPTION, EXPECT_OPTION, YES_OPTION, DRY_RUN_OPTION],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --yes --json`],
    run: guarded(async (ctx) => {
      const expect = expectOf(ctx);
      const request = (connection: string): NetworkApplyRequest => ({ connection, node: textOption(ctx, "node"), expect });
      return runChange(ctx, deps, {
        action: "network revert",
        item: textOption(ctx, "node") ?? "network",
        plan: (transport, connection) => expectedPlan(ctx, planNetworkRevert(transport, request(connection)), expect),
        unchanged: nothingPending,
        describe: (p) => `Discard the pending network changes of node ${p.node}`,
        details: pendingDetails,
        preview: pendingPreview,
        run: (transport, connection, _options, shown) => runNetworkRevert(transport, request(connection), shown),
        done: ({ plan }) => `Discarded the pending changes of node ${plan.node}. The network in use did not change.`,
      });
    }),
  };
}

function networkCommand(deps: ProxmoxDeps): Command {
  return {
    name: "network",
    description: "Read, create, change or remove the network interfaces of a node, and apply or discard the pending changes.",
    subcommands: [...networkReadCommands(deps), networkCreateCommand(deps), networkSetCommand(deps), networkRemoveCommand(deps), networkApplyCommand(deps), networkRevertCommand(deps)],
  };
}

/* ----------------------------------------------------------------- Storage */

const STORAGE_ARGUMENT = { name: "storage", description: "Name of the storage, as shown by `proxmox storage list`.", required: true } as const;
const STORAGE_LABEL: Record<keyof StorageFields | "content" | "nodes" | "enabled", string> = {
  path: "Path", server: "Server", export: "Export", share: "Share", datastore: "Datastore", namespace: "Namespace", username: "User", domain: "Domain",
  smbVersion: "SMB", fingerprint: "Fingerprint", mountOptions: "Options", vgname: "Group", thinpool: "Thin pool", pool: "Pool", pruneBackups: "Retention",
  content: "Content", nodes: "Nodes", enabled: "Enabled",
};
const storageChangeLines = (changes: FieldChange[]) => changes.map((c): [string, string] => [STORAGE_LABEL[c.field as keyof typeof STORAGE_LABEL], `${c.current ?? "not set"} → ${c.next ?? "not set"}`]);
const storageFieldLines = (fields: StorageFields) => Object.entries(fields).map(([field, value]): [string, string] => [STORAGE_LABEL[field as keyof StorageFields], value ?? "-"]);
const storageTypeText = (s: StorageDefinition) => (s.type === "other" ? `${s.rawType}, only read` : s.type);
const nodesText = (nodes: string[] | null) => nodes?.join(", ") ?? "all";

function storageUseLines({ nodes, guests, jobs }: StorageUse): Array<[string, string]> {
  return [
    ...nodes.map((n): [string, string] => [n.node, `${n.disks} disks, ${n.images} images, ${n.backups} backups, ${n.snippets} snippets`]),
    ...(guests.length ? [["Machines", guests.map((g) => `${g.type} ${g.vmid} ${g.name || "no name"} (${g.status})`).join(", ")] as [string, string]] : []),
    ...(jobs?.length ? [["Backup jobs", jobs.map((j) => `${j.id}${j.enabled ? "" : " (off)"}`).join(", ")] as [string, string]] : []),
  ];
}

function storageLines(s: StorageDetail): Array<[string, string]> {
  return [
    ["Type", storageTypeText(s)],
    ["Content", s.content.join(", ") || "-"],
    ["Nodes", nodesText(s.nodes)],
    ["Shared", s.shared ? "yes" : "no"],
    ["Enabled", s.enabled ? "yes" : "no"],
    ...storageFieldLines(s.fields),
    ...(s.hasPassword ? [["Password", "set, never shown"] as [string, string]] : []),
    ...(s.hasEncryptionKey ? [["Encryption", "key set, never shown"] as [string, string]] : []),
  ];
}

function storageText(s: StorageDetail): string {
  const { usedBy } = s;
  const line = ([label, value]: [string, string]) => `${label.padEnd(11)} ${value}`;
  const uses = storageUseLines(usedBy);
  return [
    `Storage ${s.name}${s.system ? " (of the system)" : ""}`,
    ...storageLines(s).map(line),
    "Usage",
    ...(s.usage.length ? s.usage.map((u) => `  ${line([u.node, u.active ? `${usageText(u.used, u.total)}, ${bytes(u.available)} free` : "inactive"])}`) : ["  None."]),
    "Used by",
    ...(uses.length ? uses.map((u) => `  ${line(u)}`) : ["  Nothing."]),
    ...(usedBy.nodesNotRead.length ? [`! What it has could not be read on ${usedBy.nodesNotRead.join(", ")}.`] : []),
    ...(usedBy.guestsNotRead.length ? [`! The configuration of ${usedBy.guestsNotRead.join(", ")} could not be read, and may use it too.`] : []),
    ...(usedBy.jobs === null ? ["! The backup jobs could not be read: that needs the privilege Sys.Audit."] : []),
  ].join("\n");
}

const PASSWORD_OPTIONS: OptionDefinition[] = [
  { name: "--password-stdin", description: "Read the password of a cifs or pbs storage from stdin." },
  { name: "--password-env", description: "Environment variable that holds the password of a cifs or pbs storage.", argument: { name: "variable" } },
];

/** Options of the values; `fixed` are the ones Proxmox does not change after the creation. */
const storageValueDefinitions = (create: boolean): OptionDefinition[] => {
  const clear = create ? "" : "; an empty value takes it out";
  const fixed = (name: string, description: string, argument: string): OptionDefinition => ({ name, description, argument: { name: argument }, ...(create ? {} : { hidden: true }) });
  return [
    { name: "--content", description: `What it takes, separated by commas: ${STORAGE_CONTENTS.join(", ")}${create ? "; each type has its default" : ""}.`, argument: { name: "list" } },
    { name: "--nodes", description: `Only these nodes, separated by commas${create ? "; all of them by default" : "; an empty value is all of them"}.`, argument: { name: "nodes" } },
    fixed("--path", "Absolute path of the folder of a dir.", "path"),
    fixed("--server", "Address or name of the server of an nfs, cifs or pbs.", "host"),
    fixed("--export", "Path that the NFS server exports.", "path"),
    { name: "--mount-options", description: `Mount options of an nfs or cifs, separated by commas${clear}.`, argument: { name: "options" } },
    fixed("--share", "Share of the CIFS server.", "share"),
    { name: "--username", description: "User of a cifs, or user@realm of a pbs.", argument: { name: "user" } },
    { name: "--domain", description: `Domain of the user of a cifs${clear}.`, argument: { name: "domain" } },
    { name: "--smb-version", description: "Version of the SMB protocol of a cifs.", argument: { name: "version", values: SMB_VERSIONS } },
    fixed("--datastore", "Datastore of the Proxmox Backup Server.", "datastore"),
    { name: "--namespace", description: `Namespace of the datastore, such as lab/web${clear}.`, argument: { name: "namespace" } },
    { name: "--fingerprint", description: `SHA-256 fingerprint of the certificate of a pbs, when it is not a trusted one${clear}.`, argument: { name: "fingerprint" } },
    fixed("--vgname", "Volume group of an lvm or lvmthin.", "group"),
    fixed("--thinpool", "Thin pool of an lvmthin.", "pool"),
    fixed("--pool", "Pool or dataset of a zfspool.", "pool"),
    { name: "--prune-backups", description: `Backups to keep, such as keep-last=3,keep-daily=7, or keep-all=1${clear}.`, argument: { name: "rules" } },
    ...PASSWORD_OPTIONS,
  ];
};

const storageValues = async (ctx: Context, deps: ProxmoxDeps): Promise<StorageValues> => ({
  content: textOption(ctx, "content"), nodes: textOption(ctx, "nodes"), path: textOption(ctx, "path"), server: textOption(ctx, "server"), export: textOption(ctx, "export"),
  mountOptions: textOption(ctx, "mount-options"), share: textOption(ctx, "share"), username: textOption(ctx, "username"), domain: textOption(ctx, "domain"), smbVersion: textOption(ctx, "smb-version"),
  datastore: textOption(ctx, "datastore"), namespace: textOption(ctx, "namespace"), fingerprint: textOption(ctx, "fingerprint"), vgname: textOption(ctx, "vgname"), thinpool: textOption(ctx, "thinpool"),
  pool: textOption(ctx, "pool"), pruneBackups: textOption(ctx, "prune-backups"), password: await secretFrom(ctx, deps, "password"),
});

function storageReadCommands(deps: ProxmoxDeps): Command[] {
  const bin = `${manifest.bin} proxmox storage`;
  return [
    readCommand(deps, {
      name: "list",
      description: "Defined storages with type, content, nodes and state, and the usage on each node.",
      options: [
        { name: "--type", description: "Show only this type; other is what is only read, such as Ceph.", argument: { name: "type", values: STORAGE_TYPES } },
        { name: "--content", description: "Show only the ones that take this content.", argument: { name: "content", values: STORAGE_CONTENTS } },
        NODE_OPTION,
      ],
      examples: [`${bin} list`, `${bin} list --type nfs --content backup`, `${bin} list --node pve1 --json`],
    }, async (transport, connection, ctx) => {
      const { storages, offlineNodes, nodesNotRead } = await listStorages(transport, { type: choice(ctx, "type", STORAGE_TYPES), content: choice(ctx, "content", STORAGE_CONTENTS), node: textOption(ctx, "node") });
      const text = [
        table(["NAME", "TYPE", "STATE", "CONTENT", "NODES", "SHARED", "USAGE"], storages.map((s) => [
          s.name, storageTypeText(s), s.enabled ? "on" : "off", s.content.join(",") || "-", nodesText(s.nodes), s.shared ? "yes" : "no",
          s.usage.map((u) => `${u.node}: ${u.active ? usageText(u.used, u.total) : "inactive"}`).join("; ") || "-",
        ])),
        ...(offlineNodes.length ? [`! Offline, not read: ${offlineNodes.join(", ")}.`] : []),
        ...(nodesNotRead.length ? [`! Could not be read: ${nodesNotRead.join(", ")}.`] : []),
      ].join("\n");
      return { data: { connection, storages, offlineNodes, nodesNotRead }, text };
    }),
    readCommand(deps, {
      name: "show",
      description: "One defined storage with the fields of its type, its usage and what uses it.",
      longDescription: "A password or an encryption key is only said to exist: Proxmox does not give its value, and it is never shown.",
      arguments: [STORAGE_ARGUMENT],
      examples: [`${bin} show local`, `${bin} show nas --json`],
    }, async (transport, connection, ctx) => {
      const storage = await getStorage(transport, ctx.args[0] ?? "");
      return { data: { connection, storage }, text: storageText(storage) };
    }),
  ];
}

function storageCreateCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox storage create`;
  return {
    name: "create",
    description: "Define a storage over a folder, an NFS or CIFS server, a Proxmox Backup Server, LVM, LVM thin or ZFS.",
    longDescription: "A dir needs --path; an nfs, --server and --export; a cifs, --server and --share; a pbs, --server, --datastore and its password; an lvm, --vgname; an lvmthin, --vgname and --thinpool; a zfspool, --pool. The volume group and the pool must already exist: nothing is formatted. No option takes the password as its value, and a local connection does not take one.",
    arguments: [{ name: "storage", description: "Name of the new storage: starts with a letter; letters, digits, hyphens, underscores and dots.", required: true }],
    options: [
      CONNECTION_OPTION,
      { name: "--type", description: "Type of the storage.", argument: { name: "type", values: EDITABLE_STORAGE_TYPES } },
      ...storageValueDefinitions(true),
      { name: "--disable", description: "Create it off." },
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [
      `${bin} nas --type nfs --server 192.0.2.5 --export /volume1/pve --content backup,iso --dry-run`,
      `printf '%s' "$PBS_PASSWORD" | ${bin} pbs --type pbs --server 192.0.2.9 --datastore main --username backup@pbs --password-stdin --yes`,
      `${bin} thin1 --type lvmthin --vgname pve --thinpool data --yes --json`,
    ],
    run: guarded(async (ctx) => {
      const options = { name: ctx.args[0] ?? "", type: choice(ctx, "type", EDITABLE_STORAGE_TYPES), disabled: ctx.options.disable === true, ...(await storageValues(ctx, deps)) };
      const request = (connection: string): StorageCreateRequest => ({ connection, ...options });
      return runChange(ctx, deps, {
        action: "storage create",
        item: options.name,
        plan: (transport, connection) => planStorageCreate(transport, request(connection)),
        describe: (p) => `Create the storage ${p.name} of the type ${p.type}`,
        details: (p) => [
          ["Storage", p.name], ["Type", p.type], ...storageFieldLines(p.fields),
          ["Content", `${p.content.join(", ")}${p.contentDefault ? ` (the default of ${p.type})` : ""}`], ["Nodes", nodesText(p.nodes)], ["Enabled", p.enabled ? "yes" : "no"],
          ...(p.password ? [["Password", p.password] as [string, string]] : []), ...(p.note ? [["Note", p.note] as [string, string]] : []),
        ],
        run: (transport, connection) => runStorageCreate(transport, request(connection)),
        done: ({ plan }) => `Created the storage ${plan.name}. Check that the nodes reach it with: ${manifest.bin} ${manifest.edition} proxmox storage show ${plan.name}`,
      });
    }),
  };
}

function storageSetCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox storage set`;
  return {
    name: "set",
    description: "Change a defined storage, its password or whether it is on.",
    longDescription: "What is not mentioned stays. Proxmox does not change the folder, the server, the export, the share, the datastore, the volume group or the pool: for that, remove the storage, which leaves its data where it is, and create it again.",
    arguments: [STORAGE_ARGUMENT],
    options: [
      CONNECTION_OPTION,
      { name: "--type", description: "Not changed by Proxmox after the creation.", argument: { name: "type" }, hidden: true },
      ...storageValueDefinitions(false),
      { name: "--enable", description: "Turn it on." },
      { name: "--disable", description: "Turn it off; its data stays." },
      { name: "--force", description: "Turn it off, or take it from a node, also when machines that are on have disks in it." },
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} nas --content backup,iso,vztmpl --dry-run`, `${bin} nas --nodes= --yes`, `printf '%s' "$PBS_PASSWORD" | ${bin} pbs --password-stdin --yes --json`],
    run: guarded(async (ctx) => {
      const force = ctx.options.force === true;
      const [on, off] = [ctx.options.enable === true, ctx.options.disable === true];
      if (textOption(ctx, "type") !== undefined) throw error.usage("Proxmox does not change --type of a storage after it is created. Remove the storage, which leaves its data where it is, and create it again.", { option: "--type" });
      if (on && off) throw error.usage("Use --enable or --disable, not both.", { option: "--enable" });
      const options = { name: ctx.args[0] ?? "", force, enabled: on || off ? on : undefined, ...(await storageValues(ctx, deps)) };
      const request = (connection: string): StorageSetRequest => ({ connection, ...options });
      return runChange(ctx, deps, {
        action: "storage set",
        item: options.name,
        plan: (transport, connection) => planStorageSet(transport, request(connection)),
        unchanged: (p) => (p.changes.length || p.password ? null : `${p.name} already has these values: nothing to do.`),
        check: (p) => requireStorageForce(p, force),
        describe: (p) => `Change the storage ${p.name}`,
        details: (p) => [["Storage", p.name], ["Type", p.type], ...storageChangeLines(p.changes), ...(p.password ? [["Password", p.password] as [string, string]] : []), ...(p.needsForce ? [["Needs", "--force"] as [string, string]] : [])],
        preview: (p) => [...storageChangeLines(p.changes), ...(p.password ? [["Password", p.password]] : [])].map(([label, value]) => `  ${label!.padEnd(11)} ${value}`).join("\n"),
        run: (transport, connection) => runStorageSet(transport, request(connection)),
        done: ({ plan }) => warned(`Changed the storage ${plan.name}.`, plan.warning),
      });
    }),
  };
}

function storageRemoveCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox storage remove nas`;
  return {
    name: "remove",
    description: "Take the definition of a storage out of Proxmox; its data stays where it is.",
    longDescription: "local, the storage of the system, and one with disks of machines are never removed.",
    arguments: [STORAGE_ARGUMENT],
    options: [CONNECTION_OPTION, YES_OPTION, DRY_RUN_OPTION],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --yes --json`],
    run: guarded(async (ctx) => {
      const name = ctx.args[0] ?? "";
      return runChange(ctx, deps, {
        action: "storage remove",
        item: name,
        plan: (transport, connection) => planStorageRemoval(transport, { connection, name }),
        describe: (p) => `Remove the definition of the storage ${p.name}`,
        details: (p) => [["Storage", p.name], ...storageLines(p.storage), ...storageUseLines(p.storage.usedBy), ["Note", p.note]],
        preview: (p) => `  ${p.note}`,
        run: (transport, connection) => runStorageRemoval(transport, { connection, name }),
        done: ({ plan }) => warned(`Removed the definition of the storage ${plan.name}. Its data stays where it is.`, plan.warning),
      });
    }),
  };
}

/** Alone it is the use per node (spec 0090); the subcommands are the definitions. */
function storageCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox storage`;
  return {
    ...readCommand(deps, {
      name: "storage",
      description: "Storage of each node with type, content, usage and state; its subcommands read and change the definitions.",
      options: [NODE_OPTION],
      examples: [`${bin}`, `${bin} --node pve1 --json`],
    }, async (transport, connection, ctx) => {
      const storage = await listStorage(transport, { node: textOption(ctx, "node") });
      return {
        data: { connection, storage },
        text: table(["NAME", "NODE", "TYPE", "CONTENT", "USAGE", "ACTIVE", "SHARED"], storage.map((s) => [s.name, s.node, s.type, s.content.join(",") || "-", usageText(s.usedBytes, s.totalBytes), s.active ? "yes" : "no", s.shared ? "yes" : "no"])),
      };
    }),
    subcommands: [...storageReadCommands(deps), storageCreateCommand(deps), storageSetCommand(deps), storageRemoveCommand(deps)],
  };
}

/* ------------------------------------------------------------------ Access */

const accessHint = (rest: string) => `${manifest.bin} ${manifest.edition} proxmox access ${rest}`;
const USER_ARGUMENT = { name: "user", description: "User with its realm, user@realm, such as ana@pve.", required: true } as const;
const GROUP_ARGUMENT = { name: "group", description: "Name of the group, as shown by `proxmox access group list`.", required: true } as const;
const ROLE_ARGUMENT = { name: "role", description: "Name of the role, as shown by `proxmox access role list`.", required: true } as const;
const TOKEN_ARGUMENTS = [USER_ARGUMENT, { name: "token", description: "Name of the token, the part after the ! in user@realm!token.", required: true }] as const;
const ACCESS_LABEL: Record<string, string> = {
  email: "E-mail", firstname: "First name", lastname: "Last name", comment: "Comment", groups: "Groups", expire: "Expires", enabled: "Enabled", privsep: "Privileges",
};
const yesNo = (value: boolean) => (value ? "yes" : "no");
const expireText = (expire: string | null) => expire ?? "never";
const selfText = (self: boolean) => (self ? "this connection" : "-");
const separationText = (privsep: boolean) => (privsep ? "separate" : "the ones of the user");
const oneLine = (value: string | null) => value?.replace(/\s+/g, " ") ?? "-";
const accessChangeLines = (changes: FieldChange[]) => changes.map((c): [string, string] => {
  const empty = c.field === "expire" ? "never" : "not set";
  return [ACCESS_LABEL[c.field] ?? c.field, `${c.current ?? empty} → ${c.next ?? empty}`];
});
const permissionText = (a: AclEntry) => `${a.path}: ${a.roleid} for ${subjectText(a)}${a.propagate ? "" : ", not below it"}`;
const permissionLines = (permissions: AclEntry[]) => permissions.map((a): [string, string] => ["Permission", permissionText(a)]);
const previewLines = (lines: Array<[string, string]>) => lines.map(([label, value]) => `  ${label.padEnd(11)} ${value}`).join("\n");
/** Proxmox cuts a list to what the token may see without an error. */
const partial = (text: string, complete: boolean, needs: string) => (complete ? text : `${text}\n! These may not be all: Proxmox only lists what this token can see. To see all of them it needs ${needs}.`);
const USERS_NEED = "Sys.Audit on /access/groups";
const ACL_NEED = "Sys.Audit on /access";
const aclTable = (acl: AclEntry[]) => table(["PATH", "FOR", "ROLE", "PROPAGATES", "NOTE"], acl.map((a) => [a.path, subjectText(a), a.roleid, yesNo(a.propagate), selfText(a.self)]));
const tokenTable = (tokens: AccessToken[]) => table(["TOKEN", "PRIVILEGES", "EXPIRES", "NOTE", "COMMENT"], tokens.map((t) => [t.tokenid, separationText(t.privsep), expireText(t.expire), selfText(t.self), oneLine(t.comment)]));
const section = (title: string, rows: unknown[], text: string) => [title, rows.length ? indented(text, "  ") : "  None."];

function accessUserText(u: AccessUserDetail): string {
  const lines: Array<[string, string]> = [
    ["Name", [u.firstname, u.lastname].filter(Boolean).join(" ") || "-"], ["E-mail", u.email ?? "-"], ["Comment", oneLine(u.comment)], ["Enabled", yesNo(u.enabled)],
    ["Expires", expireText(u.expire)], ["Groups", u.groups.join(", ") || "-"],
  ];
  const text = [`User ${u.userid}${u.self ? " (of this connection)" : ""}`, ...lines.map(([label, value]) => `${label.padEnd(11)} ${value}`), ...section("Tokens", u.tokens, tokenTable(u.tokens)), ...section("Permissions", u.permissions, aclTable(u.permissions))].join("\n");
  return partial(text, u.complete, ACL_NEED);
}

const EXPIRE_OPTION: OptionDefinition = { name: "--expire", description: "Last date, in UTC, as YYYY-MM-DD, or never; it stops working when that day starts.", argument: { name: "date" } };
const ALLOW_SELF_OPTION: OptionDefinition = { name: "--allow-self", description: "Go on also when SetupVibe may lose its access to the server." };
const allowSelfOf = (ctx: Context) => ctx.options["allow-self"] === true;
const selfLines = (p: { needsAllowSelf: boolean }): Array<[string, string]> => (p.needsAllowSelf ? [["Needs", "--allow-self"]] : []);
const commentOption = (create: boolean): OptionDefinition => ({ name: "--comment", description: `Comment${create ? "" : "; an empty value takes it out"}.`, argument: { name: "text" } });

const userValueDefinitions = (create: boolean): OptionDefinition[] => {
  const clear = create ? "" : "; an empty value takes it out";
  return [
    { name: "--email", description: `E-mail address${clear}.`, argument: { name: "address" } },
    { name: "--firstname", description: `First name${clear}.`, argument: { name: "name" } },
    { name: "--lastname", description: `Last name${clear}.`, argument: { name: "name" } },
    commentOption(create),
    { name: "--groups", description: `Groups of the user, separated by commas${create ? "" : "; they replace the present ones, and an empty value takes it out of all of them"}.`, argument: { name: "groups" } },
    EXPIRE_OPTION,
    { name: "--password-stdin", description: "Read the password of the user from stdin, only in the realm pve.", ...(create ? {} : { hidden: true }) },
    { name: "--password-env", description: "Environment variable that holds the password of the user, only in the realm pve.", argument: { name: "variable" }, ...(create ? {} : { hidden: true }) },
  ];
};

const userValues = (ctx: Context): Omit<UserValues, "password"> => ({
  email: textOption(ctx, "email"), firstname: textOption(ctx, "firstname"), lastname: textOption(ctx, "lastname"), comment: textOption(ctx, "comment"),
  groups: textOption(ctx, "groups"), expire: textOption(ctx, "expire"),
});

function accessUserCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox access user`;
  return {
    name: "user",
    description: "List, show, create, change or remove the users of Proxmox.",
    subcommands: [
      readCommand(deps, {
        name: "list",
        description: "Users with realm, name, e-mail, groups, state, expiration and number of tokens.",
        examples: [`${bin} list`, `${bin} list --json`],
      }, async (transport, connection) => {
        const { users, complete } = await listUsers(transport);
        const text = table(["USER", "REALM", "NAME", "E-MAIL", "GROUPS", "STATE", "EXPIRES", "TOKENS", "NOTE"], users.map((u) => [
          u.userid, u.realm, [u.firstname, u.lastname].filter(Boolean).join(" ") || "-", u.email ?? "-", u.groups.join(",") || "-", u.enabled ? "on" : "off", expireText(u.expire), String(u.tokens), selfText(u.self),
        ]));
        return { data: { connection, users, complete }, text: partial(text, complete, USERS_NEED) };
      }),
      readCommand(deps, {
        name: "show",
        description: "One user with its groups, tokens and the permissions given to it and to its groups.",
        arguments: [USER_ARGUMENT],
        examples: [`${bin} show ana@pve`, `${bin} show root@pam --json`],
      }, async (transport, connection, ctx) => {
        const user = await getUser(transport, ctx.args[0] ?? "");
        return { data: { connection, user }, text: accessUserText(user) };
      }),
      {
        name: "create",
        description: "Create a user, with or without a password.",
        longDescription: "The realm must exist. Only the realm pve keeps the password in Proxmox, with 8 to 64 characters; no option takes it as its value, and a local connection does not take one. A new user can do nothing until it gets a permission, directly or by a group.",
        arguments: [USER_ARGUMENT],
        options: [CONNECTION_OPTION, ...userValueDefinitions(true), { name: "--disable", description: "Create it turned off." }, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} create ana@pve --email ana@example.com --groups admins --dry-run`, `printf '%s' "$ANA_PASS" | ${bin} create ana@pve --password-stdin --yes`, `${bin} create ana@pve --expire 2027-12-31 --yes --json`],
        run: guarded(async (ctx) => {
          const options = { userid: ctx.args[0] ?? "", disabled: ctx.options.disable === true, ...userValues(ctx), password: await secretFrom(ctx, deps, "password") };
          return runChange(ctx, deps, {
            action: "access user create",
            item: options.userid,
            plan: (transport, connection) => planUserCreate(transport, { connection, ...options }),
            describe: (p) => `Create the user ${p.userid}`,
            details: (p) => [
              ["User", p.userid], ["Realm", p.realm], ["Name", [p.firstname, p.lastname].filter(Boolean).join(" ") || "-"], ["E-mail", p.email ?? "-"], ["Comment", p.comment ?? "-"], ["Groups", p.groups.join(", ") || "-"],
              ["Enabled", yesNo(p.enabled)], ["Expires", expireText(p.expire)], ["Password", p.password ?? "not set"], ...(p.note ? [["Note", p.note] as [string, string]] : []),
            ],
            run: (transport, connection) => runUserCreate(transport, { connection, ...options }),
            done: ({ plan }) => `Created the user ${plan.userid}.${plan.groups.length ? "" : ` It can do nothing yet. Give it a role with: ${accessHint(`acl grant --path / --role PVEAuditor --user ${plan.userid}`)}`}`,
          });
        }),
      },
      {
        name: "set",
        description: "Change a user, its groups, its expiration or whether it is on.",
        longDescription: "What is not mentioned stays. The user of the connection and root@pam are never turned off, and taking the user of the connection out of a group with permissions needs --allow-self. Proxmox does not take the change of a password from an API token: use its web interface, or `pveum passwd` on a node.",
        arguments: [USER_ARGUMENT],
        options: [CONNECTION_OPTION, ...userValueDefinitions(false), { name: "--enable", description: "Turn it on." }, { name: "--disable", description: "Turn it off, with its tokens." }, ALLOW_SELF_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} set ana@pve --groups admins,ops --expire 2027-12-31 --dry-run`, `${bin} set ana@pve --comment= --expire never --yes`, `${bin} set ana@pve --disable --yes --json`],
        run: guarded(async (ctx) => {
          // Before stdin or the variable is read: no connection can send it.
          if (ctx.options["password-stdin"] === true || textOption(ctx, "password-env") !== undefined) throw passwordChangeRefused(ctx.args[0] ?? "");
          const [on, off] = [ctx.options.enable === true, ctx.options.disable === true];
          if (on && off) throw error.usage("Use --enable or --disable, not both.", { option: "--enable" });
          const options = { userid: ctx.args[0] ?? "", enabled: on || off ? on : undefined, allowSelf: allowSelfOf(ctx), ...userValues(ctx) };
          return runChange(ctx, deps, {
            action: "access user set",
            item: options.userid,
            plan: (transport, connection) => planUserSet(transport, { connection, ...options }),
            unchanged: (p) => (p.changes.length ? null : `${p.userid} already has these values: nothing to do.`),
            check: (p) => requireAllowSelf(p, options.allowSelf),
            describe: (p) => `Change the user ${p.userid}`,
            details: (p) => [["User", p.userid], ...accessChangeLines(p.changes), ...selfLines(p)],
            preview: (p) => previewLines(accessChangeLines(p.changes)),
            run: (transport, connection) => runUserSet(transport, { connection, ...options }),
            done: ({ plan }) => `Changed the user ${plan.userid}.`,
          });
        }),
      },
      {
        name: "remove",
        description: "Remove a user, with its tokens and permissions.",
        longDescription: "The user of the connection and root@pam are never removed.",
        arguments: [USER_ARGUMENT],
        options: [CONNECTION_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} remove ana@pve --dry-run`, `${bin} remove ana@pve --yes --json`],
        run: guarded(async (ctx) => {
          const userid = ctx.args[0] ?? "";
          const lines = (p: UserRemovalPlan): Array<[string, string]> => [...p.tokens.map((t): [string, string] => ["Token", t]), ...permissionLines(p.permissions)];
          return runChange(ctx, deps, {
            action: "access user remove",
            item: userid,
            plan: (transport, connection) => planUserRemoval(transport, { connection, userid }),
            describe: (p) => `Remove the user ${p.userid}`,
            details: (p) => [["User", p.userid], ["Groups", p.user.groups.join(", ") || "-"], ...lines(p)],
            preview: (p) => previewLines(lines(p)),
            run: (transport, connection) => runUserRemoval(transport, { connection, userid }),
            done: ({ plan }) => `Removed the user ${plan.userid}, with its tokens and permissions.`,
          });
        }),
      },
    ],
  };
}

function accessGroupCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox access group`;
  return {
    name: "group",
    description: "List, create, change or remove the groups of users.",
    subcommands: [
      readCommand(deps, {
        name: "list",
        description: "Groups with their members and comment.",
        examples: [`${bin} list`, `${bin} list --json`],
      }, async (transport, connection) => {
        const { groups, complete } = await listGroups(transport);
        return { data: { connection, groups, complete }, text: partial(table(["GROUP", "MEMBERS", "COMMENT"], groups.map((g) => [g.groupid, g.users.join(",") || "-", oneLine(g.comment)])), complete, USERS_NEED) };
      }),
      {
        name: "create",
        description: "Create an empty group; its members are set in each user.",
        arguments: [{ name: "group", description: "Name of the new group: letters, digits, dots, hyphens and underscores.", required: true }],
        options: [CONNECTION_OPTION, commentOption(true), YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} create ops --comment Operations --dry-run`, `${bin} create ops --yes --json`],
        run: guarded(async (ctx) => {
          const options = { groupid: ctx.args[0] ?? "", comment: textOption(ctx, "comment") };
          return runChange(ctx, deps, {
            action: "access group create",
            item: options.groupid,
            plan: (transport, connection) => planGroupCreate(transport, { connection, ...options }),
            describe: (p) => `Create the group ${p.groupid}`,
            details: (p) => [["Group", p.groupid], ["Comment", p.comment ?? "-"]],
            run: (transport, connection) => runGroupCreate(transport, { connection, ...options }),
            done: ({ plan }) => `Created the group ${plan.groupid}. Put a user in it with: ${accessHint(`user set <user> --groups ${plan.groupid}`)}`,
          });
        }),
      },
      {
        name: "set",
        description: "Change the comment of a group.",
        longDescription: "The members change in each user, with `proxmox access user set --groups`.",
        arguments: [GROUP_ARGUMENT],
        options: [CONNECTION_OPTION, commentOption(false), YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} set ops --comment Operations --dry-run`, `${bin} set ops --comment= --yes --json`],
        run: guarded(async (ctx) => {
          const options = { groupid: ctx.args[0] ?? "", comment: textOption(ctx, "comment") };
          return runChange(ctx, deps, {
            action: "access group set",
            item: options.groupid,
            plan: (transport, connection) => planGroupSet(transport, { connection, ...options }),
            unchanged: (p) => (p.changes.length ? null : `${p.groupid} already has this comment: nothing to do.`),
            describe: (p) => `Change the group ${p.groupid}`,
            details: (p) => [["Group", p.groupid], ...accessChangeLines(p.changes)],
            preview: (p) => previewLines(accessChangeLines(p.changes)),
            run: (transport, connection) => runGroupSet(transport, { connection, ...options }),
            done: ({ plan }) => `Changed the group ${plan.groupid}.`,
          });
        }),
      },
      {
        name: "remove",
        description: "Remove a group and its permissions; its members stay.",
        longDescription: "A group of the user of the connection needs --allow-self.",
        arguments: [GROUP_ARGUMENT],
        options: [CONNECTION_OPTION, ALLOW_SELF_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} remove ops --dry-run`, `${bin} remove ops --yes --json`],
        run: guarded(async (ctx) => {
          const groupid = ctx.args[0] ?? "";
          const lines = (p: GroupRemovalPlan): Array<[string, string]> => [["Members", p.members.join(", ") || "none"], ...permissionLines(p.permissions)];
          return runChange(ctx, deps, {
            action: "access group remove",
            item: groupid,
            plan: (transport, connection) => planGroupRemoval(transport, { connection, groupid }),
            check: (p) => requireAllowSelf(p, allowSelfOf(ctx)),
            describe: (p) => `Remove the group ${p.groupid}`,
            details: (p) => [["Group", p.groupid], ...lines(p), ...selfLines(p)],
            preview: (p) => previewLines(lines(p)),
            run: (transport, connection) => runGroupRemoval(transport, { connection, groupid, allowSelf: allowSelfOf(ctx) }),
            done: ({ plan }) => `Removed the group ${plan.groupid}.`,
          });
        }),
      },
    ],
  };
}

function accessRoleCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox access role`;
  const privileges = (name: string, description: string): OptionDefinition => ({ name, description, argument: { name: "privileges" } });
  return {
    name: "role",
    description: "List, show, create, change or remove the roles, which are sets of privileges.",
    subcommands: [
      readCommand(deps, {
        name: "list",
        description: "Roles with their privileges, and whether they come with Proxmox.",
        examples: [`${bin} list`, `${bin} list --json`],
      }, async (transport, connection) => {
        const { roles, privileges: known } = await listRoles(transport);
        return { data: { connection, roles, privileges: known }, text: table(["ROLE", "FROM", "PRIVILEGES"], roles.map((r) => [r.roleid, r.builtin ? "Proxmox" : "own", r.privs.join(", ") || "none"])) };
      }),
      readCommand(deps, {
        name: "show",
        description: "One role with its privileges, and the paths and who has it there.",
        arguments: [ROLE_ARGUMENT],
        examples: [`${bin} show PVEAuditor`, `${bin} show PVEVMUser --json`],
      }, async (transport, connection, ctx) => {
        const role = await getRole(transport, ctx.args[0] ?? "");
        const text = [`Role ${role.roleid}${role.builtin ? " (comes with Proxmox)" : ""}`, `Privileges  ${role.privs.join(", ") || "none"}`, ...section("Used on", role.usedBy, aclTable(role.usedBy))].join("\n");
        return { data: { connection, role }, text: partial(text, role.complete, ACL_NEED) };
      }),
      {
        name: "create",
        description: "Create a role with the privileges given.",
        longDescription: "The accepted privileges are the ones of the role Administrator, in `proxmox access role show Administrator`. Names that start with PVE are reserved.",
        arguments: [{ name: "role", description: "Name of the new role: letters, digits, dots, hyphens and underscores.", required: true }],
        options: [CONNECTION_OPTION, privileges("--privs", "Privileges of the role, separated by commas."), YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} create Operator --privs VM.Audit,VM.PowerMgmt --dry-run`, `${bin} create Operator --privs VM.Audit,VM.PowerMgmt --yes --json`],
        run: guarded(async (ctx) => {
          const options = { roleid: ctx.args[0] ?? "", privs: textOption(ctx, "privs") };
          return runChange(ctx, deps, {
            action: "access role create",
            item: options.roleid,
            plan: (transport, connection) => planRoleCreate(transport, { connection, ...options }),
            describe: (p) => `Create the role ${p.roleid}`,
            details: (p) => [["Role", p.roleid], ["Privileges", p.privs.join(", ")]],
            run: (transport, connection) => runRoleCreate(transport, { connection, ...options }),
            done: ({ plan }) => `Created the role ${plan.roleid}.`,
          });
        }),
      },
      {
        name: "set",
        description: "Change the privileges of a role, for everyone who has it.",
        longDescription: "--privs replaces every privilege; --add-privs and --remove-privs change only the ones given. A role that comes with Proxmox is never changed, and taking privileges from one that this connection has needs --allow-self.",
        arguments: [ROLE_ARGUMENT],
        options: [
          CONNECTION_OPTION,
          privileges("--privs", "New privileges, separated by commas, in the place of all the present ones."),
          privileges("--add-privs", "Privileges to add, separated by commas."),
          privileges("--remove-privs", "Privileges to take out, separated by commas."),
          ALLOW_SELF_OPTION,
          YES_OPTION,
          DRY_RUN_OPTION,
        ],
        exitCodes: ACTION_CODES,
        examples: [`${bin} set Operator --add-privs VM.Console --dry-run`, `${bin} set Operator --privs VM.Audit --yes --json`],
        run: guarded(async (ctx) => {
          const options = { roleid: ctx.args[0] ?? "", privs: textOption(ctx, "privs"), addPrivs: textOption(ctx, "add-privs"), removePrivs: textOption(ctx, "remove-privs") };
          const lines = (p: RoleSetPlan): Array<[string, string]> => [["Privileges", `${p.current.join(", ") || "none"} → ${p.next.join(", ")}`], ["Added", p.added.join(", ") || "none"], ["Taken out", p.removed.join(", ") || "none"]];
          return runChange(ctx, deps, {
            action: "access role set",
            item: options.roleid,
            plan: (transport, connection) => planRoleSet(transport, { connection, ...options }),
            unchanged: (p) => (p.added.length || p.removed.length ? null : `${p.roleid} already has these privileges: nothing to do.`),
            check: (p) => requireAllowSelf(p, allowSelfOf(ctx)),
            describe: (p) => `Change the role ${p.roleid}`,
            details: (p) => [["Role", p.roleid], ...lines(p), ...permissionLines(p.usedBy), ...selfLines(p)],
            preview: (p) => previewLines(lines(p)),
            run: (transport, connection) => runRoleSet(transport, { connection, ...options, allowSelf: allowSelfOf(ctx) }),
            done: ({ plan }) => `Changed the role ${plan.roleid}.`,
          });
        }),
      },
      {
        name: "remove",
        description: "Remove a role that no permission has.",
        longDescription: "A role that comes with Proxmox, or that is in use, is never removed.",
        arguments: [ROLE_ARGUMENT],
        options: [CONNECTION_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} remove Operator --dry-run`, `${bin} remove Operator --yes --json`],
        run: guarded(async (ctx) => {
          const roleid = ctx.args[0] ?? "";
          return runChange(ctx, deps, {
            action: "access role remove",
            item: roleid,
            plan: (transport, connection) => planRoleRemoval(transport, { connection, roleid }),
            describe: (p) => `Remove the role ${p.roleid}`,
            details: (p) => [["Role", p.roleid], ["Privileges", p.privs.join(", ") || "none"]],
            run: (transport, connection) => runRoleRemoval(transport, { connection, roleid }),
            done: ({ plan }) => `Removed the role ${plan.roleid}.`,
          });
        }),
      },
    ],
  };
}

const tokenOf = (ctx: Context) => ({ userid: ctx.args[0] ?? "", name: ctx.args[1] ?? "", comment: textOption(ctx, "comment"), expire: textOption(ctx, "expire"), privsep: switchOf(ctx, "privsep") });
const NO_PRIVSEP_OPTION: OptionDefinition = { name: "--no-privsep", description: "Give the token every privilege of its user, instead of only the ones given to it." };

function tokenCreateCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox access token create ana@pve painel`;
  return {
    name: "create",
    description: "Create an API token and show its secret once, or save it as a connection.",
    longDescription: "Proxmox gives the secret only now, and SetupVibe writes it nowhere: keep it. With --save-connection it goes straight to the vault, as a new connection to the same server, and is not shown. The privileges are separate by default, so the token can do nothing until it gets a permission.",
    arguments: [...TOKEN_ARGUMENTS],
    options: [
      CONNECTION_OPTION,
      commentOption(true),
      EXPIRE_OPTION,
      NO_PRIVSEP_OPTION,
      { name: "--save-connection", description: "Save the secret in the vault as a new connection with this name.", argument: { name: "name" } },
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --comment SetupVibe --dry-run`, `${bin} --save-connection home2 --yes`, `${bin} --expire 2027-12-31 --no-privsep --yes --json`],
    run: guarded(async (ctx) => {
      const options = tokenOf(ctx);
      const save = textOption(ctx, "save-connection");
      const saver = save === undefined ? undefined : connectionSaver(resolveConnection(textOption(ctx, "connection"), deps), save, deps);
      return runChange(ctx, deps, {
        action: "access token create",
        item: `${options.userid}!${options.name}`,
        plan: (transport, connection) => planTokenCreate(transport, { connection, ...options, saver }),
        describe: (p) => `Create the token ${p.tokenid}`,
        details: (p) => [
          ["User", p.userid], ["Token", p.name], ["Comment", p.comment ?? "-"], ["Expires", expireText(p.expire)], ["Privileges", separationText(p.privsep)],
          ["Secret", p.saveConnection === null ? "shown once, and written nowhere" : `saved in the vault as the connection ${p.saveConnection}, and not shown`],
        ],
        run: (transport, connection) => runTokenCreate(transport, { connection, ...options, saver }),
        done: (r) => [
          `Created the token ${r.tokenid}.`,
          r.secret === null ? `Its secret is in the vault, as the connection ${r.savedConnection}. Check it with: ${manifest.bin} ${manifest.edition} proxmox connection test ${r.savedConnection}` : `  Secret      ${r.secret}\n! Keep it now: it will not be shown again.`,
          ...(r.hint ? [`! ${r.hint}`] : []),
        ].join("\n"),
      });
    }),
  };
}

function accessTokenCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox access token`;
  return {
    name: "token",
    description: "List, create, change or remove the API tokens of the users.",
    subcommands: [
      readCommand(deps, {
        name: "list",
        description: "API tokens of every user, without their secrets, which Proxmox does not give.",
        examples: [`${bin} list`, `${bin} list --json`],
      }, async (transport, connection) => {
        const { tokens, complete } = await listTokens(transport);
        return { data: { connection, tokens, complete }, text: partial(tokenTable(tokens), complete, USERS_NEED) };
      }),
      tokenCreateCommand(deps),
      {
        name: "set",
        description: "Change the comment, the expiration or the separation of the privileges of a token; its secret stays.",
        longDescription: "Separating the privileges of the token of the connection needs --allow-self.",
        arguments: [...TOKEN_ARGUMENTS],
        options: [CONNECTION_OPTION, commentOption(false), EXPIRE_OPTION, { name: "--privsep", description: "Give the token only the privileges given to it." }, NO_PRIVSEP_OPTION, ALLOW_SELF_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} set ana@pve painel --expire 2027-12-31 --dry-run`, `${bin} set ana@pve painel --comment= --privsep --yes --json`],
        run: guarded(async (ctx) => {
          const options = tokenOf(ctx);
          return runChange(ctx, deps, {
            action: "access token set",
            item: `${options.userid}!${options.name}`,
            plan: (transport, connection) => planTokenSet(transport, { connection, ...options }),
            unchanged: (p) => (p.changes.length ? null : `${p.tokenid} already has these values: nothing to do.`),
            check: (p) => requireAllowSelf(p, allowSelfOf(ctx)),
            describe: (p) => `Change the token ${p.tokenid}`,
            details: (p) => [["Token", p.tokenid], ...accessChangeLines(p.changes), ...selfLines(p)],
            preview: (p) => previewLines(accessChangeLines(p.changes)),
            run: (transport, connection) => runTokenSet(transport, { connection, ...options, allowSelf: allowSelfOf(ctx) }),
            done: ({ plan }) => `Changed the token ${plan.tokenid}.`,
          });
        }),
      },
      {
        name: "remove",
        description: "Remove a token and its permissions; what uses it stops working.",
        longDescription: "The token of the connection is never removed.",
        arguments: [...TOKEN_ARGUMENTS],
        options: [CONNECTION_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} remove ana@pve painel --dry-run`, `${bin} remove ana@pve painel --yes --json`],
        run: guarded(async (ctx) => {
          const { userid, name } = tokenOf(ctx);
          return runChange(ctx, deps, {
            action: "access token remove",
            item: `${userid}!${name}`,
            plan: (transport, connection) => planTokenRemoval(transport, { connection, userid, name }),
            describe: (p) => `Remove the token ${p.tokenid}`,
            details: (p) => [["Token", p.tokenid], ["Comment", p.token.comment ?? "-"], ["Privileges", separationText(p.token.privsep)], ...permissionLines(p.permissions)],
            preview: (p) => previewLines([["Comment", p.token.comment ?? "-"], ...permissionLines(p.permissions)]),
            run: (transport, connection) => runTokenRemoval(transport, { connection, userid, name }),
            done: ({ plan }) => `Removed the token ${plan.tokenid}.`,
          });
        }),
      },
    ],
  };
}

const ACL_OPTIONS: OptionDefinition[] = [
  CONNECTION_OPTION,
  { name: "--path", description: "Path of the permission, such as /, /vms/100, /storage/local or /pool/web.", argument: { name: "path" } },
  { name: "--role", description: "Role, as shown by `proxmox access role list`.", argument: { name: "role" } },
  { name: "--user", description: "User, as user@realm.", argument: { name: "user" } },
  { name: "--group", description: "Group.", argument: { name: "group" } },
  { name: "--token", description: "Token, as user@realm!token.", argument: { name: "token" } },
];
const aclOf = (ctx: Context) => ({ path: textOption(ctx, "path"), role: textOption(ctx, "role"), user: textOption(ctx, "user"), group: textOption(ctx, "group"), token: textOption(ctx, "token") });
const aclItem = (o: ReturnType<typeof aclOf>) => [o.path, o.role, o.user ?? o.token ?? (o.group === undefined ? undefined : `@${o.group}`)].filter(Boolean).join(" ");
const aclLines = (p: AclGrantPlan | AclRevokePlan): Array<[string, string]> => [["Path", p.target], ["Role", p.roleid], ["Privileges", p.privs.join(", ") || "none"], ["For", `${p.type} ${p.subject}`]];

function accessAclCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox access acl`;
  return {
    name: "acl",
    description: "List, give or take the permissions: a role on a path for a user, a group or a token.",
    subcommands: [
      readCommand(deps, {
        name: "list",
        description: "Permissions as they were given, with path, who has it, role and whether it goes to what is below.",
        options: [
          { name: "--path", description: "Show only the ones given on this path.", argument: { name: "path" } },
          { name: "--subject", description: "Show only the ones of this user@realm, @group or user@realm!token.", argument: { name: "subject" } },
        ],
        examples: [`${bin} list`, `${bin} list --path /vms --subject ana@pve`, `${bin} list --subject @ops --json`],
      }, async (transport, connection, ctx) => {
        const { acl, complete } = await listAcl(transport, { path: textOption(ctx, "path"), subject: textOption(ctx, "subject") });
        return { data: { connection, acl, complete }, text: partial(aclTable(acl), complete, ACL_NEED) };
      }),
      {
        name: "grant",
        description: "Give a role on a path to a user, a group or a token.",
        longDescription: "It also goes to what is below the path, unless --no-propagate is given. On the same path, what is given to a user or a token takes the place of what its groups have, and a deeper path takes the place of the ones above. Proxmox does not check that the machine or the storage of the path exists.",
        options: [...ACL_OPTIONS, { name: "--no-propagate", description: "Only on the path, not on what is below it." }, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} grant --path /vms/100 --role PVEVMUser --user ana@pve --dry-run`, `${bin} grant --path /vms --role PVEAuditor --group ops --yes`, `${bin} grant --path / --role PVEAuditor --token 'ana@pve!setupvibe' --yes --json`],
        run: guarded(async (ctx) => {
          const options = { ...aclOf(ctx), propagate: ctx.options["no-propagate"] !== true };
          const propagation = (p: AclGrantPlan): [string, string] => ["Propagates", `${p.current ? `${yesNo(p.current.propagate)} → ` : ""}${yesNo(p.propagate)}`];
          return runChange(ctx, deps, {
            action: "access acl grant",
            item: aclItem(options),
            plan: (transport, connection) => planAclGrant(transport, { connection, ...options }),
            unchanged: (p) => (alreadyGranted(p) ? `${p.subject} already has ${p.roleid} on ${p.target}: nothing to do.` : null),
            describe: (p) => `Give ${p.roleid} on ${p.target} to the ${p.type} ${p.subject}`,
            details: (p) => [...aclLines(p), propagation(p)],
            preview: (p) => previewLines([["Privileges", p.privs.join(", ") || "none"], propagation(p)]),
            run: (transport, connection) => runAclGrant(transport, { connection, ...options }),
            done: ({ plan }) => `Gave ${plan.roleid} on ${plan.target} to the ${plan.type} ${plan.subject}.`,
          });
        }),
      },
      {
        name: "revoke",
        description: "Take a role on a path from a user, a group or a token.",
        longDescription: "Taking a permission of the token of the connection, of its user or of a group it is in needs --allow-self: SetupVibe may lose its access to the server.",
        options: [...ACL_OPTIONS, ALLOW_SELF_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} revoke --path /vms/100 --role PVEVMUser --user ana@pve --dry-run`, `${bin} revoke --path /vms --role PVEAuditor --group ops --yes --json`],
        run: guarded(async (ctx) => {
          const options = { ...aclOf(ctx), allowSelf: allowSelfOf(ctx) };
          return runChange(ctx, deps, {
            action: "access acl revoke",
            item: aclItem(options),
            plan: (transport, connection) => planAclRevoke(transport, { connection, ...options }),
            unchanged: (p) => (p.absent ? `${p.subject} does not have ${p.roleid} on ${p.target}: nothing to do.` : null),
            check: (p) => requireAllowSelf(p, options.allowSelf),
            describe: (p) => `Take ${p.roleid} on ${p.target} from the ${p.type} ${p.subject}`,
            details: (p) => [...aclLines(p), ...selfLines(p)],
            preview: (p) => previewLines([["Privileges", p.privs.join(", ") || "none"]]),
            run: (transport, connection) => runAclRevoke(transport, { connection, ...options }),
            done: ({ plan }) => `Took ${plan.roleid} on ${plan.target} from the ${plan.type} ${plan.subject}.`,
          });
        }),
      },
    ],
  };
}

function accessCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox access`;
  return {
    name: "access",
    description: "Users, groups, roles, API tokens and permissions of Proxmox, and what someone can do on a path.",
    subcommands: [
      accessUserCommand(deps),
      accessGroupCommand(deps),
      accessRoleCommand(deps),
      accessTokenCommand(deps),
      accessAclCommand(deps),
      readCommand(deps, {
        name: "permissions",
        description: "Privileges in effect, as Proxmox adds up groups, roles and paths.",
        longDescription: "Without --subject, the ones of the access of the connection. Without --path, every path with a permission.",
        options: [
          { name: "--subject", description: "User, as user@realm, or token, as user@realm!token.", argument: { name: "subject" } },
          { name: "--path", description: "Path, such as /vms/100.", argument: { name: "path" } },
        ],
        examples: [`${bin} permissions`, `${bin} permissions --subject ana@pve --path /vms/100`, `${bin} permissions --subject ana@pve --json`],
      }, async (transport, connection, ctx) => {
        const path = textOption(ctx, "path");
        const { subject, paths } = await effectivePermissions(transport, { subject: textOption(ctx, "subject"), path });
        const text = paths.length
          ? table(["PATH", "PRIVILEGES", "NOT BELOW IT"], paths.map((p) => [p.path, p.privs.join(", "), p.notPropagated.join(", ") || "-"]))
          : `${subject} has no privilege ${path === undefined ? "on any path" : `on ${path}`}.`;
        return { data: { connection, subject, paths }, text };
      }),
    ],
  };
}

/* ---------------------------------------------------------------- Firewall */

const FIREWALL_NODE_OPTION: OptionDefinition = { name: "--node", description: "The firewall of this node, instead of the one of the datacenter.", argument: { name: "node" } };
const FIREWALL_GUEST_OPTION: OptionDefinition = { name: "--guest", description: "The firewall of this VM or container, instead of the one of the datacenter.", argument: { name: "vmid" } };
const FIREWALL_GROUP_OPTION: OptionDefinition = { name: "--group", description: "The rules of this security group.", argument: { name: "group" } };
const RULE_LEVEL_OPTIONS = [FIREWALL_NODE_OPTION, FIREWALL_GUEST_OPTION, FIREWALL_GROUP_OPTION];
const ALLOW_LOCKOUT_OPTION: OptionDefinition = { name: "--allow-lockout", description: "Go on also when SetupVibe and the web interface of Proxmox may become unreachable." };
const RULE_EXPECT_OPTION: OptionDefinition = { name: "--expect", description: "Digest of the list that was read (digest of rule list --json): go on only if the rules are still the same.", argument: { name: "digest" } };
const POSITION_ARGUMENT = { name: "position", description: "Position of the rule, as shown by `proxmox firewall rule list`.", required: true } as const;
const FIREWALL_GROUP_ARGUMENT = { name: "group", description: "Name of the security group.", required: true } as const;
const ALIAS_ARGUMENT = { name: "name", description: "Name of the alias.", required: true } as const;
const IPSET_ARGUMENT = { name: "name", description: "Name of the IP set.", required: true } as const;
const CIDR_ARGUMENT = { name: "cidr", description: "Address, network such as 10.0.0.0/24, or name of an alias.", required: true } as const;
const FIREWALL_LABEL: Record<string, string> = {
  direction: "Direction", action: "Action", group: "Group", macro: "Macro", proto: "Protocol", source: "Source", dest: "Destination", sport: "Source port", dport: "Port", iface: "Interface", log: "Log",
  comment: "Comment", enabled: "Enabled", name: "Name", cidr: "Address", policyIn: "Input", policyOut: "Output",
};

const allowLockoutOf = (ctx: Context) => ctx.options["allow-lockout"] === true;
const expectRulesOf = (ctx: Context) => {
  const expect = textOption(ctx, "expect");
  if (expect === "") throw error.usage("Invalid --expect: give the digest of the list that was read.", { option: "--expect" });
  return expect;
};

/** The one level of `--node`, `--guest` and `--group`; the datacenter without any. */
function ruleScopeOf(ctx: Context): RuleScope {
  const [node, guest, group] = [textOption(ctx, "node"), textOption(ctx, "guest"), textOption(ctx, "group")];
  if ([node, guest, group].filter((v) => v !== undefined).length > 1) throw error.usage("Use only one of --node, --guest and --group.", { option: node === undefined ? "--guest" : "--node" });
  if (node !== undefined) return { kind: "node", node };
  if (guest !== undefined) return { kind: "guest", vmid: parseVmid(guest) };
  return group === undefined ? { kind: "cluster" } : { kind: "group", group };
}

/** For the commands without `--group`. */
const firewallScopeOf = (ctx: Context) => ruleScopeOf(ctx) as FirewallScope;

function enabledOf(ctx: Context): boolean | undefined {
  const [on, off] = [ctx.options.enable === true, ctx.options.disable === true];
  if (on && off) throw error.usage("Use --enable or --disable, not both.", { option: "--enable" });
  return on || off ? on : undefined;
}

function wholeOf(raw: string, what: string, details: Record<string, string>, min = 0): number {
  if (!/^\d{1,6}$/.test(raw) || Number(raw) < min) throw error.usage(`Invalid ${what} "${raw}". Use a whole number, ${min} or higher.`, details);
  return Number(raw);
}

const positionOf = (ctx: Context) => wholeOf(ctx.args[0] ?? "", "position", { argument: "position" });

function positionOption(ctx: Context, name: string): number | undefined {
  const raw = textOption(ctx, name);
  return raw === undefined ? undefined : wholeOf(raw, `--${name}`, { option: `--${name}` });
}

const ruleRow = (r: FirewallRule) => [
  String(r.pos), r.direction, r.group ?? r.action ?? "-", r.macro ?? "-", r.proto ?? "-", r.source ?? "-", r.dest ?? "-", r.sport ?? "-", r.dport ?? "-", r.iface ?? "-", r.log ?? "-", r.enabled ? "on" : "off", oneLine(r.comment),
];
const ruleTable = (rules: FirewallRule[]) => table(["POS", "DIR", "ACTION", "MACRO", "PROTO", "SOURCE", "DEST", "SPORT", "DPORT", "IFACE", "LOG", "STATE", "COMMENT"], rules.map(ruleRow));
const usedText = (plan: Pick<UsePlan, "usedBy">) => plan.usedBy.map((u) => u.place).join(", ") || "-";
const notReadText = (body: string, notRead: string[]) => (notRead.length ? `${body}\n! Not read, and may use them too: ${notRead.join(", ")}.` : body);
const firewallChangeLines = (changes: FieldChange[]) => changes.map((c): [string, string] => [FIREWALL_LABEL[c.field] ?? c.field, `${c.current ?? "not set"} → ${c.next ?? "not set"}`]);
const exposureText = (e: PortExposure) => (e.by ? `accepted by ${e.by.place}, from ${e.by.source ?? "anywhere"}` : `not covered: ${e.reason}`);
const lockoutLines = (p: LockoutPlan): Array<[string, string]> => [
  ...(p.management ? [["Port 8006", exposureText(p.management)] as [string, string]] : []),
  ...(p.needsAllowLockout ? [["Needs", "--allow-lockout"] as [string, string]] : []),
];
const ruleLine = (rule: Parameters<typeof ruleText>[0]): [string, string] => ["Rule", ruleText(rule)];

const RULE_VALUE_OPTIONS = (create: boolean): OptionDefinition[] => {
  const clear = create ? "" : "; an empty value takes it out";
  return [
    { name: "--direction", description: "Traffic that comes in or goes out: in or out.", argument: { name: "direction" } },
    { name: "--action", description: "What is done with it: ACCEPT, DROP or REJECT.", argument: { name: "action" } },
    { name: "--use-group", description: create ? "Use the rules of this security group, instead of --direction and --action." : "Another security group, in a rule that uses one.", argument: { name: "group" } },
    { name: "--macro", description: `Service that Proxmox knows, such as SSH or HTTPS${clear}.`, argument: { name: "macro" } },
    { name: "--proto", description: `Protocol, such as tcp or udp${clear}.`, argument: { name: "protocol" } },
    { name: "--source", description: `Where it comes from: address, network, range, list, +name of an IP set or name of an alias${clear}.`, argument: { name: "address" } },
    { name: "--dest", description: `Where it goes to, with the same forms${clear}.`, argument: { name: "address" } },
    { name: "--sport", description: `Source port, range such as 8000:8100, or list${clear}.`, argument: { name: "port" } },
    { name: "--dport", description: `Destination port, range such as 8000:8100, or list${clear}.`, argument: { name: "port" } },
    { name: "--iface", description: `Interface of the node, or card of the machine, such as net0${clear}.`, argument: { name: "interface" } },
    { name: "--log", description: `Log level: ${RULE_LOG_LEVELS.join(", ")}${clear}.`, argument: { name: "level" } },
    commentOption(create),
    { name: "--enable", description: create ? "Create it on, which is the default." : "Turn it on." },
    { name: "--disable", description: create ? "Create it off." : "Turn it off." },
  ];
};

const ruleValuesOf = (ctx: Context): RuleValues => ({
  direction: choice(ctx, "direction", RULE_DIRECTIONS), action: choice(ctx, "action", RULE_ACTIONS), useGroup: textOption(ctx, "use-group"), macro: textOption(ctx, "macro"), proto: textOption(ctx, "proto"),
  source: textOption(ctx, "source"), dest: textOption(ctx, "dest"), sport: textOption(ctx, "sport"), dport: textOption(ctx, "dport"), iface: textOption(ctx, "iface"), log: textOption(ctx, "log"),
  comment: textOption(ctx, "comment"), enabled: enabledOf(ctx),
});

/** The plan of a real run is refused when the list is not the expected one; a dry run always shows the present one. */
async function expectedRules<P extends RuleSetPlan | RuleMovePlan | RuleRemovalPlan>(ctx: Context, transport: ProxmoxTransport, reading: Promise<P>, expect: string | undefined): Promise<P> {
  const plan = await reading;
  if (!ctx.options["dry-run"]) requireExpectedRules(transport, plan, expect);
  return plan;
}

function firewallSummaryText(s: FirewallSummary): string {
  const count = (value: number | null, one: string, many = `${one}s`) => (value === null ? null : `${value} ${value === 1 ? one : many}`);
  const lines: Array<[string, string]> = [
    ["Enabled", yesNo(s.enabled)],
    ...(s.policyIn === null ? [] : [["Input", s.policyIn], ["Output", s.policyOut ?? "-"]] as Array<[string, string]>),
    ...(s.filters ? [["Options", GUEST_FILTERS.map((f) => `${f} ${s.filters![f] ? "on" : "off"}`).join(", ")] as [string, string]] : []),
    ...(Object.keys(s.other).length ? [["Other", Object.entries(s.other).map(([k, v]) => `${k}=${v}`).join(", ")] as [string, string]] : []),
    ["Has", [count(s.counts.rules, "rule"), count(s.counts.groups, "group"), count(s.counts.aliases, "alias", "aliases"), count(s.counts.ipsets, "IP set")].filter(Boolean).join(", ")],
    ["Port 8006", exposureText(s.management)],
    ["Port 22", exposureText(s.ssh)],
    ["Built-in", `IP set management: ${s.builtin === null ? "could not be read" : !s.builtin.exists ? "not created" : s.builtin.entries.map((e) => `${e.nomatch ? "not " : ""}${e.cidr}`).join(", ") || "empty"}`],
  ];
  const datacenterOff = s.effective === false && (s.level.kind === "cluster" || s.enabled);
  return [
    `Firewall of the ${levelText(s.level)}`,
    ...lines.map(([label, value]) => `${label.padEnd(11)} ${value}`),
    ...(datacenterOff || (s.level.kind !== "cluster" && s.effective === false) ? [datacenterOff ? "! The firewall of the datacenter is off: the rules are not in effect at any level." : "! This firewall is off: its rules are not in effect."] : []),
    ...(s.cardsWithout.length ? [`! ${s.cardsWithout.join(", ")} ${s.cardsWithout.length === 1 ? "does" : "do"} not have the option firewall: the rules do not reach ${s.cardsWithout.length === 1 ? "it" : "them"}.`] : []),
  ].join("\n");
}

function firewallRuleCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox firewall rule`;
  return {
    name: "rule",
    description: "List, add, change, move or remove the rules of a level or of a security group.",
    subcommands: [
      readCommand(deps, {
        name: "list",
        description: "Rules in the order they are checked, with the digest of the list.",
        options: RULE_LEVEL_OPTIONS,
        examples: [`${bin} list`, `${bin} list --guest 100`, `${bin} list --group web --json`],
      }, async (transport, connection, ctx) => {
        const list = await listRules(transport, connection, ruleScopeOf(ctx));
        return { data: { connection, ...list }, text: ruleTable(list.rules) };
      }),
      {
        name: "add",
        description: "Add a rule, on and in the first position unless told otherwise.",
        longDescription: "Proxmox always puts a new rule first. With --pos above 0, the rule is created off, moved and only then turned on, so it never acts out of its place.",
        options: [CONNECTION_OPTION, ...RULE_LEVEL_OPTIONS, ...RULE_VALUE_OPTIONS(true), { name: "--pos", description: "Position of the new rule; 0 is the first.", argument: { name: "position" } }, ALLOW_LOCKOUT_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} add --direction in --action ACCEPT --proto tcp --dport 443 --comment HTTPS --dry-run`, `${bin} add --direction in --action ACCEPT --macro SSH --source +office --node pve1 --yes`, `${bin} add --use-group web --guest 100 --yes --json`],
        run: guarded(async (ctx) => {
          const options = { level: ruleScopeOf(ctx), ...ruleValuesOf(ctx), pos: positionOption(ctx, "pos"), allowLockout: allowLockoutOf(ctx) };
          return runChange(ctx, deps, {
            action: "firewall rule add",
            item: "firewall",
            plan: (transport, connection) => planRuleAdd(transport, { connection, ...options }),
            check: (p) => requireAllowLockout(p, options.allowLockout),
            describe: (p) => `Add a rule to the firewall of the ${levelText(p.level)}`,
            details: (p) => [["Level", levelText(p.level)], ruleLine(p.rule), ["Position", p.pos === 0 ? "0, the first" : `${p.pos}; it enters first and off, moves and is then ${p.rule.enabled ? "turned on" : "left off"}`], ["Enabled", p.rule.enabled ? "on" : "off"], ...lockoutLines(p)],
            preview: (p) => previewLines([ruleLine(p.rule), ["Position", String(p.pos)]]),
            run: (transport, connection) => runRuleAdd(transport, { connection, ...options }),
            done: ({ plan }) => warned(`Added rule ${plan.pos} to the firewall of the ${levelText(plan.level)}: ${ruleText(plan.rule)}`, plan.warning),
          });
        }),
      },
      {
        name: "set",
        description: "Change the values of a rule, or turn it on or off.",
        longDescription: "What is not mentioned stays. The change goes with the digest of the list, so Proxmox refuses it when somebody changed the rules in between.",
        arguments: [POSITION_ARGUMENT],
        options: [CONNECTION_OPTION, ...RULE_LEVEL_OPTIONS, ...RULE_VALUE_OPTIONS(false), RULE_EXPECT_OPTION, ALLOW_LOCKOUT_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} set 2 --dport 8443 --dry-run`, `${bin} set 2 --source= --yes`, `${bin} set 0 --disable --guest 100 --yes --json`],
        run: guarded(async (ctx) => {
          const options = { level: ruleScopeOf(ctx), pos: positionOf(ctx), ...ruleValuesOf(ctx), allowLockout: allowLockoutOf(ctx), expect: expectRulesOf(ctx) };
          return runChange(ctx, deps, {
            action: "firewall rule set",
            item: "firewall",
            plan: (transport, connection) => expectedRules(ctx, transport, planRuleSet(transport, { connection, ...options }), options.expect),
            unchanged: (p) => (p.changes.length ? null : `Rule ${p.pos} already has these values: nothing to do.`),
            check: (p) => requireAllowLockout(p, options.allowLockout),
            describe: (p) => `Change rule ${p.pos} of the firewall of the ${levelText(p.level)}`,
            details: (p) => [["Level", levelText(p.level)], ruleLine(p.rule), ...firewallChangeLines(p.changes), ...lockoutLines(p)],
            preview: (p) => previewLines([ruleLine(p.rule), ...firewallChangeLines(p.changes)]),
            run: (transport, connection, _options, shown) => runRuleSet(transport, { connection, ...options }, shown),
            done: ({ plan }) => warned(`Changed rule ${plan.pos} of the firewall of the ${levelText(plan.level)}.`, plan.warning),
          });
        }),
      },
      {
        name: "move",
        description: "Move a rule to another position: the first one that matches decides.",
        arguments: [POSITION_ARGUMENT],
        options: [CONNECTION_OPTION, ...RULE_LEVEL_OPTIONS, { name: "--to", description: "Position the rule ends in; 0 is the first.", argument: { name: "position" } }, RULE_EXPECT_OPTION, ALLOW_LOCKOUT_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} move 4 --to 0 --dry-run`, `${bin} move 4 --to 0 --yes`, `${bin} move 1 --to 3 --group web --yes --json`],
        run: guarded(async (ctx) => {
          const to = positionOption(ctx, "to");
          if (to === undefined) throw error.usage("Tell where the rule goes, with --to.", { option: "--to" });
          const options = { level: ruleScopeOf(ctx), pos: positionOf(ctx), to, allowLockout: allowLockoutOf(ctx), expect: expectRulesOf(ctx) };
          const lines = (p: RuleMovePlan): Array<[string, string]> => [["Order now", p.order.current.join(", ")], ["New order", p.order.next.join(", ")], ...p.order.next.map((from, i): [string, string] => [`${i}${from === i ? "" : ` (was ${from})`}`, ruleText(p.rules[from]!)])];
          return runChange(ctx, deps, {
            action: "firewall rule move",
            item: "firewall",
            plan: (transport, connection) => expectedRules(ctx, transport, planRuleMove(transport, { connection, ...options }), options.expect),
            unchanged: (p) => (p.pos === p.to ? `Rule ${p.pos} is already there: nothing to do.` : null),
            check: (p) => requireAllowLockout(p, options.allowLockout),
            describe: (p) => `Move rule ${p.pos} of the firewall of the ${levelText(p.level)} to position ${p.to}`,
            details: (p) => [["Level", levelText(p.level)], ruleLine(p.rule), ...lines(p), ...lockoutLines(p)],
            preview: (p) => previewLines([ruleLine(p.rule), ...lines(p)]),
            run: (transport, connection, _options, shown) => runRuleMove(transport, { connection, ...options }, shown),
            done: ({ plan }) => warned(`Moved rule ${plan.pos} of the firewall of the ${levelText(plan.level)} to position ${plan.to}.`, plan.warning),
          });
        }),
      },
      {
        name: "remove",
        description: "Remove a rule by its position.",
        longDescription: "The plan shows the whole rule. The positions of the ones after it change.",
        arguments: [POSITION_ARGUMENT],
        options: [CONNECTION_OPTION, ...RULE_LEVEL_OPTIONS, RULE_EXPECT_OPTION, ALLOW_LOCKOUT_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} remove 3 --dry-run`, `${bin} remove 3 --yes`, `${bin} remove 0 --guest 100 --yes --json`],
        run: guarded(async (ctx) => {
          const options = { level: ruleScopeOf(ctx), pos: positionOf(ctx), allowLockout: allowLockoutOf(ctx), expect: expectRulesOf(ctx) };
          return runChange(ctx, deps, {
            action: "firewall rule remove",
            item: "firewall",
            plan: (transport, connection) => expectedRules(ctx, transport, planRuleRemoval(transport, { connection, ...options }), options.expect),
            check: (p) => requireAllowLockout(p, options.allowLockout),
            describe: (p) => `Remove rule ${p.pos} of the firewall of the ${levelText(p.level)}`,
            details: (p) => [["Level", levelText(p.level)], ruleLine(p.rule), ...lockoutLines(p)],
            preview: (p) => previewLines([ruleLine(p.rule)]),
            run: (transport, connection, _options, shown) => runRuleRemoval(transport, { connection, ...options }, shown),
            done: ({ plan }) => warned(`Removed rule ${plan.pos} of the firewall of the ${levelText(plan.level)}: ${ruleText(plan.rule)}`, plan.warning),
          });
        }),
      },
    ],
  };
}

function firewallGroupCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox firewall group`;
  return {
    name: "group",
    description: "List, show, create, change or remove the security groups, which are sets of rules.",
    subcommands: [
      readCommand(deps, {
        name: "list",
        description: "Security groups with comment, number of rules and where each one is used.",
        examples: [`${bin} list`, `${bin} list --json`],
      }, async (transport, connection) => {
        const { groups, notRead } = await listFirewallGroups(transport);
        return { data: { connection, groups, notRead }, text: notReadText(table(["GROUP", "RULES", "USED BY", "COMMENT"], groups.map((g) => [g.group, String(g.rules), usedText(g), oneLine(g.comment)])), notRead) };
      }),
      readCommand(deps, {
        name: "show",
        description: "One security group with its rules and where it is used.",
        arguments: [FIREWALL_GROUP_ARGUMENT],
        examples: [`${bin} show web`, `${bin} show web --json`],
      }, async (transport, connection, ctx) => {
        const { group, notRead } = await getGroup(transport, ctx.args[0] ?? "");
        return { data: { connection, group, notRead }, text: notReadText([`Group ${group.group}`, `Comment     ${oneLine(group.comment)}`, `Used by     ${usedText(group)}`, ...section("Rules", group.rules, ruleTable(group.rules))].join("\n"), notRead) };
      }),
      {
        name: "create",
        description: "Create an empty security group; its rules enter with `rule add --group`.",
        arguments: [{ name: "group", description: "Name of the new group: starts with a letter; letters, digits, hyphens and underscores, 2 to 18.", required: true }],
        options: [CONNECTION_OPTION, commentOption(true), YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} create web --comment "Web servers" --dry-run`, `${bin} create web --yes --json`],
        run: guarded(async (ctx) => {
          const options = { group: ctx.args[0] ?? "", comment: textOption(ctx, "comment") };
          return runChange(ctx, deps, {
            action: "firewall group create",
            item: options.group,
            plan: (transport, connection) => planFirewallGroupCreate(transport, { connection, ...options }),
            describe: (p) => `Create the security group ${p.name}`,
            details: (p) => [["Group", p.name], ["Comment", p.comment ?? "-"]],
            run: (transport, connection) => runFirewallGroupCreate(transport, { connection, ...options }),
            done: ({ plan }) => `Created the security group ${plan.name}.`,
          });
        }),
      },
      {
        name: "set",
        description: "Change the comment or the name of a security group.",
        longDescription: "Proxmox puts the new name in every rule that uses the group.",
        arguments: [FIREWALL_GROUP_ARGUMENT],
        options: [CONNECTION_OPTION, commentOption(false), { name: "--rename", description: "New name of the group.", argument: { name: "name" } }, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} set web --comment "Web servers" --dry-run`, `${bin} set web --rename sites --yes --json`],
        run: guarded(async (ctx) => {
          const options = { group: ctx.args[0] ?? "", comment: textOption(ctx, "comment"), rename: textOption(ctx, "rename") };
          return runChange(ctx, deps, {
            action: "firewall group set",
            item: options.group,
            plan: (transport, connection) => planFirewallGroupSet(transport, { connection, ...options }),
            unchanged: (p) => (p.changes.length ? null : `The group ${p.name} already has these values: nothing to do.`),
            describe: (p) => `Change the security group ${p.name}`,
            details: (p) => [["Group", p.name], ...firewallChangeLines(p.changes)],
            preview: (p) => previewLines(firewallChangeLines(p.changes)),
            run: (transport, connection) => runFirewallGroupSet(transport, { connection, ...options }),
            done: ({ plan }) => `Changed the security group ${plan.name}.`,
          });
        }),
      },
      {
        name: "remove",
        description: "Remove a security group that no rule uses, with its rules.",
        longDescription: "Proxmox only removes an empty group, so its rules are removed first, one by one.",
        arguments: [FIREWALL_GROUP_ARGUMENT],
        options: [CONNECTION_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} remove web --dry-run`, `${bin} remove web --yes --json`],
        run: guarded(async (ctx) => {
          const group = ctx.args[0] ?? "";
          return runChange(ctx, deps, {
            action: "firewall group remove",
            item: group,
            plan: (transport, connection) => planFirewallGroupRemoval(transport, { connection, group }),
            check: (p) => requireUnused(p, "group"),
            describe: (p) => `Remove the security group ${p.name} and its ${p.rules.length} ${p.rules.length === 1 ? "rule" : "rules"}`,
            details: (p) => [["Group", p.name], ["Used by", usedText(p)], ...(p.notRead.length ? [["Not read", p.notRead.join(", ")] as [string, string]] : []), ...p.rules.map(ruleLine)],
            preview: (p) => previewLines(p.rules.map(ruleLine)),
            run: (transport, connection) => runFirewallGroupRemoval(transport, { connection, group }),
            done: ({ plan }) => `Removed the security group ${plan.name}, with its rules.`,
          });
        }),
      },
    ],
  };
}

/** Lines of a removal that depends on where the object is used. */
const useLines = (p: UsePlan): Array<[string, string]> => [["Used by", usedText(p)], ...(p.notRead.length ? [["Not read", p.notRead.join(", ")] as [string, string]] : [])];

function firewallAliasCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox firewall alias`;
  const cidr: OptionDefinition = { name: "--cidr", description: "Address or network, such as 203.0.113.0/24.", argument: { name: "cidr" } };
  return {
    name: "alias",
    description: "List, create, change or remove the aliases, which are names of an address or network.",
    subcommands: [
      readCommand(deps, {
        name: "list",
        description: "Aliases of the datacenter or of a machine, with address and comment.",
        options: [FIREWALL_GUEST_OPTION],
        examples: [`${bin} list`, `${bin} list --guest 100 --json`],
      }, async (transport, connection, ctx) => {
        const aliases = await listAliases(transport, connection, firewallScopeOf(ctx));
        return { data: { connection, aliases }, text: table(["NAME", "ADDRESS", "COMMENT"], aliases.map((a) => [a.name, a.cidr, oneLine(a.comment)])) };
      }),
      {
        name: "create",
        description: "Create an alias.",
        arguments: [{ name: "name", description: "Name of the new alias: starts with a letter; letters, digits, hyphens and underscores, 2 to 64.", required: true }],
        options: [CONNECTION_OPTION, FIREWALL_GUEST_OPTION, cidr, commentOption(true), YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} create office --cidr 203.0.113.0/24 --dry-run`, `${bin} create office --cidr 203.0.113.0/24 --yes --json`],
        run: guarded(async (ctx) => {
          const options = { level: firewallScopeOf(ctx), name: ctx.args[0] ?? "", cidr: textOption(ctx, "cidr"), comment: textOption(ctx, "comment") };
          return runChange(ctx, deps, {
            action: "firewall alias create",
            item: options.name,
            plan: (transport, connection) => planAliasCreate(transport, { connection, ...options }),
            describe: (p) => `Create the alias ${p.name} in the ${levelText(p.level)}`,
            details: (p) => [["Alias", p.name], ["Address", p.cidr], ["Comment", p.comment ?? "-"]],
            run: (transport, connection) => runAliasCreate(transport, { connection, ...options }),
            done: ({ plan }) => `Created the alias ${plan.name}, ${plan.cidr}.`,
          });
        }),
      },
      {
        name: "set",
        description: "Change the address or the comment of an alias; the rules that use it follow.",
        arguments: [ALIAS_ARGUMENT],
        options: [CONNECTION_OPTION, FIREWALL_GUEST_OPTION, cidr, commentOption(false), ALLOW_LOCKOUT_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} set office --cidr 203.0.113.128/25 --dry-run`, `${bin} set office --comment= --yes --json`],
        run: guarded(async (ctx) => {
          const options = { level: firewallScopeOf(ctx), name: ctx.args[0] ?? "", cidr: textOption(ctx, "cidr"), comment: textOption(ctx, "comment"), allowLockout: allowLockoutOf(ctx) };
          return runChange(ctx, deps, {
            action: "firewall alias set",
            item: options.name,
            plan: (transport, connection) => planAliasSet(transport, { connection, ...options }),
            unchanged: (p) => (p.changes.length ? null : `The alias ${p.name} already has these values: nothing to do.`),
            check: (p) => requireAllowLockout(p, options.allowLockout),
            describe: (p) => `Change the alias ${p.name} of the ${levelText(p.level)}`,
            details: (p) => [["Alias", p.name], ...firewallChangeLines(p.changes), ...lockoutLines(p)],
            preview: (p) => previewLines(firewallChangeLines(p.changes)),
            run: (transport, connection) => runAliasSet(transport, { connection, ...options }),
            done: ({ plan }) => warned(`Changed the alias ${plan.name}.`, plan.warning),
          });
        }),
      },
      {
        name: "remove",
        description: "Remove an alias that nothing uses.",
        arguments: [ALIAS_ARGUMENT],
        options: [CONNECTION_OPTION, FIREWALL_GUEST_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} remove office --dry-run`, `${bin} remove office --yes --json`],
        run: guarded(async (ctx) => {
          const options = { level: firewallScopeOf(ctx), name: ctx.args[0] ?? "" };
          return runChange(ctx, deps, {
            action: "firewall alias remove",
            item: options.name,
            plan: (transport, connection) => planAliasRemoval(transport, { connection, ...options }),
            check: (p) => requireUnused(p, "alias"),
            describe: (p) => `Remove the alias ${p.name} of the ${levelText(p.level)}`,
            details: (p) => [["Alias", p.name], ["Address", p.cidr], ...useLines(p)],
            run: (transport, connection) => runAliasRemoval(transport, { connection, ...options }),
            done: ({ plan }) => `Removed the alias ${plan.name}.`,
          });
        }),
      },
    ],
  };
}

function firewallIpsetCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox firewall ipset`;
  const entryText = (nomatch: boolean) => (nomatch ? "left out" : "in");
  return {
    name: "ipset",
    description: "List, show, create, fill or remove the IP sets, which are lists of addresses.",
    subcommands: [
      readCommand(deps, {
        name: "list",
        description: "IP sets of the datacenter or of a machine, with comment and number of entries.",
        options: [FIREWALL_GUEST_OPTION],
        examples: [`${bin} list`, `${bin} list --guest 100 --json`],
      }, async (transport, connection, ctx) => {
        const ipsets = await listIpsets(transport, connection, firewallScopeOf(ctx));
        return { data: { connection, ipsets }, text: table(["NAME", "ENTRIES", "COMMENT"], ipsets.map((s) => [s.name, String(s.entries), oneLine(s.comment)])) };
      }),
      readCommand(deps, {
        name: "show",
        description: "The entries of an IP set.",
        arguments: [IPSET_ARGUMENT],
        options: [FIREWALL_GUEST_OPTION],
        examples: [`${bin} show office`, `${bin} show office --json`],
      }, async (transport, connection, ctx) => {
        const ipset = await getIpset(transport, connection, firewallScopeOf(ctx), ctx.args[0] ?? "");
        return { data: { connection, ipset }, text: [`IP set ${ipset.name}`, `Comment     ${oneLine(ipset.comment)}`, table(["ADDRESS", "ENTRY", "COMMENT"], ipset.entries.map((e) => [e.cidr, entryText(e.nomatch), oneLine(e.comment)]))].join("\n") };
      }),
      {
        name: "create",
        description: "Create an empty IP set.",
        arguments: [{ name: "name", description: "Name of the new IP set: starts with a letter; letters, digits, hyphens and underscores, 2 to 64.", required: true }],
        options: [CONNECTION_OPTION, FIREWALL_GUEST_OPTION, commentOption(true), YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} create office --comment "Who manages" --dry-run`, `${bin} create office --yes --json`],
        run: guarded(async (ctx) => {
          const options = { level: firewallScopeOf(ctx), name: ctx.args[0] ?? "", comment: textOption(ctx, "comment") };
          return runChange(ctx, deps, {
            action: "firewall ipset create",
            item: options.name,
            plan: (transport, connection) => planIpsetCreate(transport, { connection, ...options }),
            describe: (p) => `Create the IP set ${p.name} in the ${levelText(p.level)}`,
            details: (p) => [["IP set", p.name], ["Comment", p.comment ?? "-"]],
            run: (transport, connection) => runIpsetCreate(transport, { connection, ...options }),
            done: ({ plan }) => `Created the IP set ${plan.name}.`,
          });
        }),
      },
      {
        name: "remove",
        description: "Remove an IP set that no rule uses.",
        arguments: [IPSET_ARGUMENT],
        options: [CONNECTION_OPTION, FIREWALL_GUEST_OPTION, { name: "--force", description: "Remove it with its entries." }, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} remove office --dry-run`, `${bin} remove office --force --yes --json`],
        run: guarded(async (ctx) => {
          const options = { level: firewallScopeOf(ctx), name: ctx.args[0] ?? "", force: ctx.options.force === true };
          return runChange(ctx, deps, {
            action: "firewall ipset remove",
            item: options.name,
            plan: (transport, connection) => planIpsetRemoval(transport, { connection, ...options }),
            check: (p) => requireIpsetRemoval(p, options.force),
            describe: (p) => `Remove the IP set ${p.name} of the ${levelText(p.level)}`,
            details: (p) => [["IP set", p.name], ["Entries", p.entries.map((e) => e.cidr).join(", ") || "none"], ...useLines(p), ...(p.needsForce ? [["Needs", "--force"] as [string, string]] : [])],
            preview: (p) => previewLines([["Entries", p.entries.map((e) => e.cidr).join(", ") || "none"]]),
            run: (transport, connection, _options, shown) => runIpsetRemoval(transport, { connection, ...options }, shown),
            done: ({ plan }) => `Removed the IP set ${plan.name}.`,
          });
        }),
      },
      {
        name: "add",
        description: "Put an address, a network or an alias in an IP set.",
        arguments: [IPSET_ARGUMENT, CIDR_ARGUMENT],
        options: [CONNECTION_OPTION, FIREWALL_GUEST_OPTION, { name: "--nomatch", description: "Leave this address out of the set, inside a larger network that is in it." }, commentOption(true), ALLOW_LOCKOUT_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} add office 10.0.0.0/24 --dry-run`, `${bin} add office 10.0.0.9 --nomatch --yes --json`],
        run: guarded(async (ctx) => {
          const options = { level: firewallScopeOf(ctx), name: ctx.args[0] ?? "", cidr: ctx.args[1] ?? "", nomatch: ctx.options.nomatch === true, comment: textOption(ctx, "comment"), allowLockout: allowLockoutOf(ctx) };
          return runChange(ctx, deps, {
            action: "firewall ipset add",
            item: options.name,
            plan: (transport, connection) => planIpsetAdd(transport, { connection, ...options }),
            check: (p) => requireAllowLockout(p, options.allowLockout),
            describe: (p) => `Add ${p.entry.cidr} to the IP set ${p.name} of the ${levelText(p.level)}`,
            details: (p) => [["IP set", p.name], ["Address", p.entry.cidr], ["Entry", entryText(p.entry.nomatch)], ["Comment", p.entry.comment ?? "-"], ...lockoutLines(p)],
            run: (transport, connection) => runIpsetAdd(transport, { connection, ...options }),
            done: ({ plan }) => warned(`Added ${plan.entry.cidr} to the IP set ${plan.name}.`, plan.warning),
          });
        }),
      },
      {
        name: "delete",
        description: "Take an entry out of an IP set.",
        arguments: [IPSET_ARGUMENT, CIDR_ARGUMENT],
        options: [CONNECTION_OPTION, FIREWALL_GUEST_OPTION, ALLOW_LOCKOUT_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} delete office 10.0.0.0/24 --dry-run`, `${bin} delete office 10.0.0.0/24 --yes --json`],
        run: guarded(async (ctx) => {
          const options = { level: firewallScopeOf(ctx), name: ctx.args[0] ?? "", cidr: ctx.args[1] ?? "", allowLockout: allowLockoutOf(ctx) };
          return runChange(ctx, deps, {
            action: "firewall ipset delete",
            item: options.name,
            plan: (transport, connection) => planIpsetDelete(transport, { connection, ...options }),
            check: (p) => requireAllowLockout(p, options.allowLockout),
            describe: (p) => `Take ${p.entry.cidr} out of the IP set ${p.name} of the ${levelText(p.level)}`,
            details: (p) => [["IP set", p.name], ["Address", p.entry.cidr], ["Entry", entryText(p.entry.nomatch)], ["Comment", p.entry.comment ?? "-"], ...lockoutLines(p)],
            run: (transport, connection) => runIpsetDelete(transport, { connection, ...options }),
            done: ({ plan }) => warned(`Took ${plan.entry.cidr} out of the IP set ${plan.name}.`, plan.warning),
          });
        }),
      },
    ],
  };
}

const FILTER_TEXT: Record<GuestFilterName, string> = {
  dhcp: "Let the machine get its address by DHCP", ipfilter: "Only let the machine use its own addresses", macfilter: "Only let the machine use its own MAC address", ndp: "Let the machine find its neighbors by IPv6 (NDP)", radv: "Let the machine announce itself as an IPv6 router",
};

function firewallOptionsCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox firewall options set`;
  return {
    name: "options",
    description: "Change the options of the firewall; `firewall show` reads them.",
    subcommands: [{
      name: "set",
      description: "Turn a firewall on or off, and change its policies and the options of a machine.",
      longDescription: "What is not mentioned stays. No rule is in effect at any level while the firewall of the datacenter is off. A node has no policies: it uses the ones of the datacenter.",
      options: [
        CONNECTION_OPTION, FIREWALL_NODE_OPTION, FIREWALL_GUEST_OPTION,
        { name: "--enable", description: "Turn the firewall on." }, { name: "--disable", description: "Turn the firewall off." },
        { name: "--policy-in", description: "What is done with what comes in and no rule decides: ACCEPT, DROP or REJECT.", argument: { name: "policy" } },
        { name: "--policy-out", description: "What is done with what goes out and no rule decides: ACCEPT, DROP or REJECT.", argument: { name: "policy" } },
        ...GUEST_FILTERS.flatMap((f): OptionDefinition[] => [{ name: `--${f}`, description: `${FILTER_TEXT[f]}; only with --guest.` }, { name: `--no-${f}`, description: `Turn --${f} off.` }]),
        ALLOW_LOCKOUT_OPTION, YES_OPTION, DRY_RUN_OPTION,
      ],
      exitCodes: ACTION_CODES,
      examples: [`${bin} --policy-in DROP --dry-run`, `${bin} --enable --yes`, `${bin} --guest 100 --enable --ipfilter --yes --json`],
      run: guarded(async (ctx) => {
        const filters = Object.fromEntries(GUEST_FILTERS.map((f) => [f, switchOf(ctx, f)])) as Partial<Record<GuestFilterName, boolean>>;
        const options = { level: firewallScopeOf(ctx), enabled: enabledOf(ctx), policyIn: choice(ctx, "policy-in", RULE_ACTIONS), policyOut: choice(ctx, "policy-out", RULE_ACTIONS), ...filters, allowLockout: allowLockoutOf(ctx) };
        return runChange(ctx, deps, {
          action: "firewall options set",
          item: "firewall",
          plan: (transport, connection) => planFirewallOptions(transport, { connection, ...options }),
          unchanged: (p) => (p.changes.length ? null : `The firewall of the ${levelText(p.level)} already has these options: nothing to do.`),
          check: (p) => requireAllowLockout(p, options.allowLockout),
          describe: (p) => `Change the firewall options of the ${levelText(p.level)}`,
          details: (p) => [["Level", levelText(p.level)], ...firewallChangeLines(p.changes), ...lockoutLines(p)],
          preview: (p) => previewLines(firewallChangeLines(p.changes)),
          run: (transport, connection) => runFirewallOptions(transport, { connection, ...options }),
          done: ({ plan }) => warned(`Changed the firewall options of the ${levelText(plan.level)}.`, plan.warning),
        });
      }),
    }],
  };
}

function firewallCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox firewall`;
  return {
    name: "firewall",
    description: "Read and change the firewall of the datacenter, of a node or of a VM or container.",
    subcommands: [
      readCommand(deps, {
        name: "show",
        description: "State, policies and options of a firewall, and whether ports 8006 and 22 are accepted.",
        options: [FIREWALL_NODE_OPTION, FIREWALL_GUEST_OPTION],
        examples: [`${bin} show`, `${bin} show --node pve1`, `${bin} show --guest 100 --json`],
      }, async (transport, connection, ctx) => {
        const firewall = await getSummary(transport, connection, firewallScopeOf(ctx));
        return { data: { connection, firewall }, text: firewallSummaryText(firewall) };
      }),
      firewallRuleCommand(deps),
      firewallGroupCommand(deps),
      firewallAliasCommand(deps),
      firewallIpsetCommand(deps),
      firewallOptionsCommand(deps),
      readCommand(deps, {
        name: "macros",
        description: "Services that Proxmox knows, to use in --macro.",
        examples: [`${bin} macros`, `${bin} macros --json`],
      }, async (transport, connection) => {
        const macros = await listMacros(transport);
        return { data: { connection, macros }, text: table(["MACRO", "DESCRIPTION"], macros.map((m) => [m.macro, oneLine(m.description)])) };
      }),
      readCommand(deps, {
        name: "log",
        description: "The last lines of the firewall log of a node or of a machine.",
        options: [FIREWALL_NODE_OPTION, FIREWALL_GUEST_OPTION, { name: "--lines", description: "How many lines (default 50).", argument: { name: "count" } }],
        examples: [`${bin} log --node pve1`, `${bin} log --guest 100 --lines 200 --json`],
      }, async (transport, connection, ctx) => {
        const count = wholeOf(textOption(ctx, "lines") ?? "50", "--lines", { option: "--lines" }, 1);
        const { level, lines } = await readLog(transport, connection, firewallScopeOf(ctx), { lines: count });
        return { data: { connection, level, lines }, text: lines.map((l) => l.text).join("\n") || "The log is empty." };
      }),
    ],
  };
}

/* --------------------------------------------- Cluster, high availability */

const CLUSTER_LABEL: Record<string, string> = {
  keyboard: "Keyboard", language: "Language", console: "Console", migrationType: "Migration type", migrationNetwork: "Migration network", bwlimit: "Bandwidth", macPrefix: "MAC prefix", emailFrom: "E-mail from",
  httpProxy: "HTTP proxy", haShutdownPolicy: "HA shutdown", description: "Description", maxWorkers: "Max workers",
  state: "State", group: "Group", maxRestart: "Max restart", maxRelocate: "Max relocate", comment: "Comment", nodes: "Nodes", restricted: "Restricted", nofailback: "No failback",
};
const clusterLabel = (field: string) => CLUSTER_LABEL[field] ?? field;
const clusterChangeLines = (changes: FieldChange[]): Array<[string, string]> => changes.map((c) => {
  const fallback = clusterOptionDefault(c.field);
  const value = (v: string | null) => (v === null ? (fallback === undefined ? "not set" : `${fallback} (default)`) : oneLine(v));
  return [clusterLabel(c.field), `${value(c.current)} → ${value(c.next)}`];
});
const clusterLink = (name: "--link0" | "--link1"): OptionDefinition => ({ name, description: name === "--link0" ? "IP address of this node for the traffic of the cluster; its own address by default." : "IP address of this node on a second network, used when the first one fails.", argument: { name: "address" } });
const LINK_OPTIONS = [clusterLink("--link0"), clusterLink("--link1")];
const linksOf = (ctx: Context) => [textOption(ctx, "link0"), textOption(ctx, "link1")];
const refusalText = (refusal: string | null): Array<[string, string]> => (refusal === null ? [] : [["Not from here", refusal]]);
/** What cannot be undone is refused before any request where Proxmox would not take it; the plan still shows it. */
const onlyToRun = (ctx: Context, refuse: () => void) => { if (!ctx.options["dry-run"]) refuse(); };

function clusterText(c: ClusterStatus): string {
  const nodes = table(["NODE", "ID", "ADDRESS", "STATE", "VOTES", "LINKS", "NOTE"], c.nodes.map((n) => [n.name, String(n.id ?? "-"), n.address ?? "-", n.online ? "online" : "offline", String(n.votes ?? "-"), n.links.map((l) => `${l.link}: ${l.address}`).join(", ") || "-", selfText(n.local)]));
  if (!c.clustered || !c.votes) return `This server is not in a cluster.\n${nodes}`;
  const { total, expected, needed } = c.votes;
  return warned([`Cluster  ${c.name}`, `Quorum   ${yesNo(c.quorate === true)}`, `Votes    ${total} of ${expected}, and it needs ${needed}`, nodes].join("\n"), c.warning);
}

function clusterOptionsText(o: ClusterOptions): string {
  const width = 18;
  const lines = [
    ...o.options.map(({ name, value, default: fallback, isDefault }) => `${clusterLabel(name).padEnd(width)} ${oneLine(value ?? fallback)}${isDefault ? " (default)" : ""}`),
    ...(o.other.length ? ["Others, which SetupVibe only reads", ...o.other.map(({ name, value }) => `  ${name.padEnd(width - 2)} ${oneLine(value)}`)] : []),
  ];
  return warned(lines.join("\n"), o.warning);
}

function joinInfoText(j: JoinInfo): string {
  return [
    `Cluster      ${j.cluster ?? "-"}`, `Join through ${j.node}, ${j.address ?? "no address"}`, `Fingerprint  ${j.fingerprint ?? "-"}`,
    table(["NODE", "ID", "ADDRESS", "VOTES", "FINGERPRINT"], j.nodes.map((n) => [n.name, String(n.id ?? "-"), n.address ?? "-", String(n.votes ?? "-"), n.fingerprint ?? "-"])),
    ...(j.address && j.fingerprint ? [`On the new node, as root, run: ${joinCommand(j.address, j.fingerprint)}\nIt asks for the password of root@pam of ${j.node}.`] : []),
  ].join("\n");
}

const clusterOptionValues = (ctx: Context): ClusterOptionValues => ({
  keyboard: textOption(ctx, "keyboard"), language: textOption(ctx, "language"), console: textOption(ctx, "console"), migrationType: textOption(ctx, "migration-type"), migrationNetwork: textOption(ctx, "migration-network"),
  bwlimit: textOption(ctx, "bwlimit"), macPrefix: textOption(ctx, "mac-prefix"), emailFrom: textOption(ctx, "email-from"), httpProxy: textOption(ctx, "http-proxy"), haShutdownPolicy: textOption(ctx, "ha-shutdown-policy"),
  description: textOption(ctx, "description"), maxWorkers: textOption(ctx, "max-workers"),
});

function clusterOptionsCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox cluster options`;
  return {
    name: "options",
    description: "Read and change the options of the datacenter.",
    subcommands: [
      readCommand(deps, {
        name: "show",
        description: "Options of the datacenter with their value or the default of Proxmox.",
        examples: [`${bin} show`, `${bin} show --json`],
      }, async (transport, connection) => {
        const options = await getClusterOptions(transport);
        return { data: { connection, ...options }, text: clusterOptionsText(options) };
      }),
      {
        name: "set",
        description: "Change the options of the datacenter; an empty value goes back to the default.",
        longDescription: "What is not mentioned stays. The address of the proxy does not take a user and a password.",
        options: [
          CONNECTION_OPTION,
          { name: "--keyboard", description: "Keyboard layout of the console of the VMs, such as pt-br or en-us.", argument: { name: "layout" } },
          { name: "--language", description: "Language of the web interface, such as pt_BR or en.", argument: { name: "language" } },
          { name: "--console", description: `Console viewer: ${CONSOLE_VIEWERS.join(", ")}.`, argument: { name: "viewer" } },
          { name: "--migration-type", description: `How a machine moves between nodes: ${MIGRATION_TYPES.join(" or ")}, which is not encrypted.`, argument: { name: "type" } },
          { name: "--migration-network", description: "Network the migrations use, such as 10.10.0.0/24.", argument: { name: "cidr" } },
          { name: "--bwlimit", description: "Limits in KiB/s, such as migration=102400,restore=51200.", argument: { name: "limits" } },
          { name: "--mac-prefix", description: "Start of the MAC address of new network cards.", argument: { name: "prefix" } },
          { name: "--email-from", description: "Address the notifications come from.", argument: { name: "address" } },
          { name: "--http-proxy", description: "Proxy of the downloads, http://host:port.", argument: { name: "url" } },
          { name: "--ha-shutdown-policy", description: `What the high availability does when a node is turned off: ${HA_SHUTDOWN_POLICIES.join(", ")}.`, argument: { name: "policy" } },
          { name: "--description", description: "Notes of the datacenter.", argument: { name: "text" } },
          { name: "--max-workers", description: "How many machines a node starts, stops or moves at the same time.", argument: { name: "count" } },
          YES_OPTION, DRY_RUN_OPTION,
        ],
        exitCodes: ACTION_CODES,
        examples: [`${bin} set --migration-network 10.10.0.0/24 --migration-type secure --dry-run`, `${bin} set --email-from= --yes`, `${bin} set --max-workers 8 --yes --json`],
        run: guarded(async (ctx) => {
          const values = clusterOptionValues(ctx);
          return runChange(ctx, deps, {
            action: "cluster options set",
            item: "cluster",
            plan: (transport, connection) => planClusterOptions(transport, { connection, values }),
            unchanged: (p) => (p.changes.length ? null : "The datacenter already has these options: nothing to do."),
            describe: () => "Change the options of the datacenter",
            details: (p) => clusterChangeLines(p.changes),
            preview: (p) => previewLines(clusterChangeLines(p.changes)),
            run: (transport, connection) => runClusterOptions(transport, { connection, values }),
            done: ({ plan }) => warned("Changed the options of the datacenter.", plan.warning),
          });
        }),
      },
    ],
  };
}

function clusterCreateCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox cluster create lab`;
  return {
    name: "create",
    description: "Create a cluster with the node of a local connection as the first one.",
    longDescription: "Proxmox lets only root@pam itself do it, so an API token is refused: through the API, the plan is shown with the pvecm command to run on the node.",
    arguments: [{ name: "name", description: "Name of the cluster: letters, digits and hyphens, up to 15. It cannot be changed later.", required: true }],
    options: [CONNECTION_OPTION, ...LINK_OPTIONS, { name: "--confirm-name", description: "The name of the cluster again, to confirm; --yes does not replace it.", argument: { name: "name" } }, timeoutOption(ACTION_TIMEOUT_MS), YES_OPTION, DRY_RUN_OPTION],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --link0 10.10.0.11 --dry-run`, `${bin} --link0 10.10.0.11 --confirm-name lab --yes`, `${bin} --confirm-name lab --yes --json`],
    run: guarded(async (ctx) => {
      const name = ctx.args[0]!;
      const confirmed = textOption(ctx, "confirm-name");
      const request = (connection: string) => ({ connection, name, links: linksOf(ctx), confirm: confirmed });
      return runChange(ctx, deps, {
        action: "cluster create",
        item: "cluster",
        timeoutMs: timeoutOf(ctx),
        plan: (transport, connection) => {
          onlyToRun(ctx, () => requireClusterCreate(transport, request(connection)));
          return planClusterCreate(transport, request(connection));
        },
        check: () => requireTypedName(name, confirmed, "--confirm-name"),
        describe: (p) => `Create the cluster ${p.name}`,
        details: (p) => [["Name", p.name], ["Links", p.links.join(", ") || "the address of the node"], ...refusalText(p.refusal)],
        run: (transport, connection, options) => runClusterCreate(transport, request(connection), options),
        done: ({ plan }) => `Created the cluster ${plan.name}. See what another node needs to join it with: ${manifest.bin} ${manifest.edition} proxmox cluster join-info`,
      });
    }),
  };
}

function clusterJoinCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox cluster join --hostname 10.10.0.11 --fingerprint 1B:17:1E:25:2C:33:3A:41:48:4F:56:5D:64:6B:72:79:80:87:8E:95:9C:A3:AA:B1:B8:BF:C6:CD:D4:DB:E2:E9`;
  return {
    name: "join",
    description: "Check the entry of the node of the connection in a cluster, and show the pvecm command that does it.",
    longDescription: "SetupVibe does not send it: Proxmox refuses an API token here, and pvesh takes the password of the other node only as an argument, which every user of the machine can read. The plan checks the node and has the warnings and the command to run on it, which asks for the password there.",
    options: [
      CONNECTION_OPTION,
      { name: "--hostname", description: "Address of a node that is already in the cluster.", argument: { name: "address" }, required: true },
      { name: "--fingerprint", description: "SHA-256 fingerprint of its certificate, as shown by `proxmox cluster join-info`.", argument: { name: "fingerprint" }, required: true },
      ...LINK_OPTIONS,
      IGNORED_YES_OPTION, DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --link0 10.10.0.12 --dry-run --json`],
    run: guarded(async (ctx) => {
      const request = (connection: string) => ({ connection, hostname: textOption(ctx, "hostname")!, fingerprint: textOption(ctx, "fingerprint")!, links: linksOf(ctx) });
      return runChange<ClusterJoinPlan, { changed: boolean }>(ctx, deps, {
        action: "cluster join",
        item: "cluster",
        plan: (transport, connection) => {
          onlyToRun(ctx, () => requireClusterJoin(transport, request(connection)));
          return planClusterJoin(transport, request(connection));
        },
        describe: (p) => `Join ${p.node} to the cluster of ${p.hostname}`,
        details: (p) => [["Through", p.hostname], ["Fingerprint", p.fingerprint], ["Links", p.links.join(", ") || "the address of the node"], ["Machines", p.guests.map((g) => `${g.vmid} (${g.name || "no name"})`).join(", ") || "none"], ...refusalText(p.refusal)],
        run: async (transport, connection) => requireClusterJoin(transport, request(connection)),
        done: () => "",
      });
    }),
  };
}

function clusterNodeCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox cluster node remove pve3`;
  return {
    name: "node",
    description: "Remove a node from the cluster.",
    subcommands: [{
      name: "remove",
      description: "Take out of the cluster a node that is off, from a local connection on a node that stays.",
      longDescription: "The node must be offline and the cluster must keep its quorum. Proxmox lets only root@pam itself do it, so an API token is refused: through the API, the plan is shown with the pvecm command to run on a node that stays.",
      arguments: [{ name: "node", description: "Name of the node, as shown by `proxmox cluster status`.", required: true }],
      options: [CONNECTION_OPTION, { name: "--confirm-node", description: "The name of the node again, to confirm; --yes does not replace it.", argument: { name: "node" } }, YES_OPTION, DRY_RUN_OPTION],
      exitCodes: ACTION_CODES,
      examples: [`${bin} --dry-run`, `${bin} --confirm-node pve3 --yes`],
      run: guarded(async (ctx) => {
        const node = ctx.args[0]!;
        const confirmed = textOption(ctx, "confirm-node");
        return runChange(ctx, deps, {
          action: "cluster node remove",
          item: "cluster",
          plan: (transport, connection) => {
            onlyToRun(ctx, () => requireNodeRemoval(transport, node));
            return planNodeRemoval(transport, { connection, node });
          },
          check: () => requireTypedName(node, confirmed, "--confirm-node"),
          describe: (p) => `Remove the node ${p.removed} from the cluster`,
          details: (p) => [["Machines", p.guests.map((g) => `${g.vmid} (${g.name || "no name"})`).join(", ") || "none"], ["Votes after", `${p.votes.total} of ${p.votes.expected}, and it needs ${p.votes.needed}`], ...refusalText(p.refusal)],
          run: (transport, connection) => runNodeRemoval(transport, { connection, node, confirm: confirmed }),
          done: ({ plan }) => warned(`Removed the node ${plan.removed} from the cluster.`, plan.warning),
        });
      }),
    }],
  };
}

function clusterCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox cluster`;
  return {
    name: "cluster",
    description: "Read the cluster, change the options of the datacenter, create a cluster and remove a node.",
    subcommands: [
      readCommand(deps, {
        name: "status",
        description: "Name, quorum and votes of the cluster, and its nodes with address, state and links.",
        examples: [`${bin} status`, `${bin} status --json`],
      }, async (transport, connection) => {
        const cluster = await getClusterStatus(transport);
        return { data: { connection, cluster }, text: clusterText(cluster) };
      }),
      clusterOptionsCommand(deps),
      clusterCreateCommand(deps),
      readCommand(deps, {
        name: "join-info",
        description: "What another node needs to join this cluster: address, fingerprint and the command.",
        examples: [`${bin} join-info`, `${bin} join-info --json`],
      }, async (transport, connection) => {
        const join = await getJoinInfo(transport);
        return { data: { connection, join }, text: joinInfoText(join) };
      }),
      clusterJoinCommand(deps),
      clusterNodeCommand(deps),
    ],
  };
}

const HA_GROUP_ARGUMENT = { name: "group", description: "Name of the group, as shown by `proxmox ha group list`.", required: true } as const;
const haLabel = (p: { sid: string; name: string }) => `${p.sid} (${p.name || "no name"})`;

function haResourceText(r: HaResource): string {
  const lines: Array<[string, string]> = [
    ["State", `${r.status ?? "not seen by the manager yet"}, asked for ${r.state}`], ["Node", r.node ?? "-"], ["Group", r.group ?? "-"], ["Restarts", `up to ${r.maxRestart} on the same node`], ["Relocations", `up to ${r.maxRelocate} to another node`], ["Comment", oneLine(r.comment)],
  ];
  return [`Machine ${haLabel(r)}`, ...lines.map(([label, value]) => `${label.padEnd(11)} ${value}`)].join("\n");
}

const haGroupLines = (g: HaGroup): Array<[string, string]> => [["Nodes", groupNodesText(g.nodes)], ["Restricted", yesNo(g.restricted)], ["No failback", yesNo(g.nofailback)], ["Used by", g.usedBy.join(", ") || "-"], ["Comment", oneLine(g.comment)]];

const haWhole = (ctx: Context, name: "max-restart" | "max-relocate") => {
  const raw = textOption(ctx, name);
  return raw === undefined ? undefined : wholeOf(raw, `--${name}`, { option: `--${name}` });
};
const haValues = (ctx: Context): HaResourceValues => ({ group: textOption(ctx, "group"), state: textOption(ctx, "state"), maxRestart: haWhole(ctx, "max-restart"), maxRelocate: haWhole(ctx, "max-relocate"), comment: textOption(ctx, "comment") });
const haValueOptions = (create: boolean): OptionDefinition[] => [
  { name: "--state", description: `What it should be: ${HA_STATES.join(", ")}${create ? " (default started)" : ""}. stopped and disabled turn it off.`, argument: { name: "state" } },
  { name: "--group", description: `Group of nodes it runs on${create ? "" : "; an empty value takes it out"}. Proxmox VE 9 has no groups.`, argument: { name: "group" } },
  { name: "--max-restart", description: `Times it is started again on the same node${create ? " (default 1)" : ""}.`, argument: { name: "count" } },
  { name: "--max-relocate", description: `Times it is taken to another node when it does not start${create ? " (default 1)" : ""}.`, argument: { name: "count" } },
  commentOption(create),
];

function haMoveCommand(deps: ProxmoxDeps, action: HaMove): Command {
  const bin = `${manifest.bin} proxmox ha resource ${action} 100 --target pve2`;
  const verb = action === "migrate" ? "Migrate" : "Relocate";
  return {
    name: action,
    description: action === "migrate" ? "Ask the high availability to move a machine to another node, a VM without turning it off." : "Ask the high availability to turn a machine off and start it again on another node.",
    longDescription: "Proxmox queues the move and gives no task to follow: read the resource again to see it on the new node.",
    arguments: [VMID_ARGUMENT],
    options: [CONNECTION_OPTION, { name: "--target", description: "Node it goes to.", argument: { name: "node" } }, YES_OPTION, DRY_RUN_OPTION],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --yes`, `${bin} --yes --json`],
    run: guarded(async (ctx) => {
      const vmid = vmidOf(ctx);
      const request = (connection: string) => ({ connection, vmid, action, target: textOption(ctx, "target") ?? "" });
      return runChange(ctx, deps, {
        action: `ha resource ${action}`,
        plan: (transport, connection) => planHaMove(transport, request(connection)),
        describe: (p) => `${verb} ${haLabel(p)} to ${p.target}`,
        details: (p) => [["From", p.from ?? "-"], ["To", p.target]],
        run: (transport, connection) => runHaMove(transport, request(connection)),
        failure: ({ plan, blocking }) => (blocking.length ? { code: ExitCode.NETWORK_OR_API, text: `${haLabel(plan)} does not move to ${plan.target}: blocked by ${blocking.map((b) => `${b.sid} (${b.cause})`).join(", ")}.` } : undefined),
        done: ({ plan, comigrated }) => `Asked the high availability to ${action} ${haLabel(plan)} to ${plan.target}${comigrated.length ? `, together with ${comigrated.join(", ")}` : ""}.\n  Follow it with: ${manifest.bin} ${manifest.edition} proxmox ha resource show ${vmid}`,
      });
    }),
  };
}

function haResourceCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox ha resource`;
  return {
    name: "resource",
    description: "Machines the high availability watches: list, add, change, move and take out.",
    subcommands: [
      readCommand(deps, {
        name: "list",
        description: "Machines in the high availability with the state asked for, the present one, node, group and limits.",
        examples: [`${bin} list`, `${bin} list --json`],
      }, async (transport, connection) => {
        const { resources, warning } = await listHaResources(transport);
        const text = resources.length
          ? table(["ID", "NAME", "ASKED FOR", "NOW", "NODE", "GROUP", "RESTARTS", "RELOCATIONS", "COMMENT"], resources.map((r) => [r.sid, r.name || "-", r.state, r.status ?? "-", r.node ?? "-", r.group ?? "-", String(r.maxRestart), String(r.maxRelocate), oneLine(r.comment)]))
          : "No machine in the high availability.";
        return { data: { connection, resources, warning }, text: warned(text, warning) };
      }),
      readCommand(deps, {
        name: "show",
        description: "One machine of the high availability.",
        arguments: [VMID_ARGUMENT],
        examples: [`${bin} show 100`, `${bin} show 100 --json`],
      }, async (transport, connection, ctx) => {
        const resource = await getHaResource(transport, vmidOf(ctx));
        return { data: { connection, resource }, text: haResourceText(resource) };
      }),
      {
        name: "add",
        description: "Put a VM or container in the high availability, which starts it on another node when its node fails.",
        arguments: [VMID_ARGUMENT],
        options: [CONNECTION_OPTION, ...haValueOptions(true), YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} add 100 --dry-run`, `${bin} add 100 --group main --max-restart 2 --yes`, `${bin} add 200 --state stopped --yes --json`],
        run: guarded(async (ctx) => {
          const request = { vmid: vmidOf(ctx), ...haValues(ctx) };
          return runChange(ctx, deps, {
            action: "ha resource add",
            plan: (transport, connection) => planHaResourceAdd(transport, { connection, ...request }),
            describe: (p) => `Put ${haLabel(p)} in the high availability`,
            details: (p) => [["State", p.state], ["Group", p.group ?? "-"], ["Restarts", String(p.maxRestart)], ["Relocations", String(p.maxRelocate)], ["Comment", oneLine(p.comment)]],
            run: (transport, connection) => runHaResourceAdd(transport, { connection, ...request }),
            done: ({ plan }) => `Put ${haLabel(plan)} in the high availability, as ${plan.state}.`,
          });
        }),
      },
      {
        name: "set",
        description: "Change the state asked for, the group, the limits or the comment of a machine of the high availability.",
        arguments: [VMID_ARGUMENT],
        options: [CONNECTION_OPTION, ...haValueOptions(false), YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} set 100 --state stopped --dry-run`, `${bin} set 100 --group= --yes`, `${bin} set 100 --max-relocate 3 --yes --json`],
        run: guarded(async (ctx) => {
          const request = { vmid: vmidOf(ctx), ...haValues(ctx) };
          return runChange(ctx, deps, {
            action: "ha resource set",
            plan: (transport, connection) => planHaResourceSet(transport, { connection, ...request }),
            unchanged: (p) => (p.changes.length ? null : `${haLabel(p)} already has these values: nothing to do.`),
            describe: (p) => `Change ${haLabel(p)} in the high availability`,
            details: (p) => clusterChangeLines(p.changes),
            preview: (p) => previewLines(clusterChangeLines(p.changes)),
            run: (transport, connection) => runHaResourceSet(transport, { connection, ...request }),
            done: ({ plan }) => warned(`Changed ${haLabel(plan)} in the high availability.`, plan.warning),
          });
        }),
      },
      {
        name: "remove",
        description: "Take a machine out of the high availability; the machine stays as it is.",
        arguments: [VMID_ARGUMENT],
        options: [CONNECTION_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} remove 100 --dry-run`, `${bin} remove 100 --yes`],
        run: guarded(async (ctx) => {
          const vmid = vmidOf(ctx);
          return runChange(ctx, deps, {
            action: "ha resource remove",
            plan: (transport, connection) => planHaResourceRemoval(transport, { connection, vmid }),
            describe: (p) => `Take ${haLabel(p)} out of the high availability`,
            details: (p) => [["State", p.resource.state], ["Group", p.resource.group ?? "-"]],
            run: (transport, connection) => runHaResourceRemoval(transport, { connection, vmid }),
            done: ({ plan }) => warned(`Took ${haLabel(plan)} out of the high availability.`, plan.warning),
          });
        }),
      },
      haMoveCommand(deps, "migrate"),
      haMoveCommand(deps, "relocate"),
    ],
  };
}

const haGroupValueOptions = (create: boolean): OptionDefinition[] => [
  { name: "--nodes", description: `Nodes with an optional priority, such as pve1:2,pve2:1; the highest is preferred${create ? "" : ". They replace the present ones"}.`, argument: { name: "nodes" } },
  { name: "--restricted", description: "Its machines run on no other node, and stop when none of these is online." },
  ...(create ? [] : [{ name: "--no-restricted", description: "Its machines may run on another node when none of these is online." }]),
  { name: "--nofailback", description: "Its machines do not go back when a preferred node returns." },
  ...(create ? [] : [{ name: "--no-nofailback", description: "Its machines go back when a preferred node returns." }]),
  commentOption(create),
];

function haGroupCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox ha group`;
  const request = (ctx: Context) => ({ group: ctx.args[0]!, nodes: textOption(ctx, "nodes"), restricted: switchOf(ctx, "restricted"), nofailback: switchOf(ctx, "nofailback"), comment: textOption(ctx, "comment") });
  return {
    name: "group",
    description: "Groups of nodes of the high availability, which Proxmox VE 9 changed for affinity rules.",
    subcommands: [
      readCommand(deps, {
        name: "list",
        description: "Groups with their nodes, priorities and limits, and the machines that use them.",
        examples: [`${bin} list`, `${bin} list --json`],
      }, async (transport, connection) => {
        const { supported, groups } = await listHaGroups(transport);
        const text = groups.length
          ? table(["GROUP", "NODES", "RESTRICTED", "NO FAILBACK", "USED BY", "COMMENT"], groups.map((g) => [g.group, ...haGroupLines(g).map(([, value]) => value)]))
          : supported ? "No group in the high availability." : GROUPS_GONE;
        return { data: { connection, supported, groups }, text };
      }),
      readCommand(deps, {
        name: "show",
        description: "One group of the high availability.",
        arguments: [HA_GROUP_ARGUMENT],
        examples: [`${bin} show main`, `${bin} show main --json`],
      }, async (transport, connection, ctx) => {
        const { supported, group } = await getHaGroup(transport, ctx.args[0]!);
        return { data: { connection, supported, group }, text: group ? [`Group ${group.group}`, ...haGroupLines(group).map(([label, value]) => `${label.padEnd(11)} ${value}`)].join("\n") : GROUPS_GONE };
      }),
      {
        name: "create",
        description: "Create a group of nodes, for the machines that prefer them or run only on them.",
        arguments: [{ name: "group", description: "Name of the new group: starts with a letter; letters, digits, hyphens and underscores.", required: true }],
        options: [CONNECTION_OPTION, ...haGroupValueOptions(true), YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} create main --nodes pve1:2,pve2:1 --dry-run`, `${bin} create main --nodes pve1:2,pve2:1 --restricted --yes`],
        run: guarded(async (ctx) => {
          const values = request(ctx);
          return runChange(ctx, deps, {
            action: "ha group create",
            item: values.group,
            plan: (transport, connection) => planHaGroupCreate(transport, { connection, ...values }),
            describe: (p) => `Create the group ${p.group} of the high availability`,
            details: (p) => [["Nodes", groupNodesText(p.nodes)], ["Restricted", yesNo(p.restricted)], ["No failback", yesNo(p.nofailback)], ["Comment", oneLine(p.comment)]],
            run: (transport, connection) => runHaGroupCreate(transport, { connection, ...values }),
            done: ({ plan }) => `Created the group ${plan.group} with ${groupNodesText(plan.nodes)}.`,
          });
        }),
      },
      {
        name: "set",
        description: "Change the nodes, the limits or the comment of a group.",
        arguments: [HA_GROUP_ARGUMENT],
        options: [CONNECTION_OPTION, ...haGroupValueOptions(false), YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} set main --nodes pve1:2,pve2:1,pve3 --dry-run`, `${bin} set main --no-restricted --yes`],
        run: guarded(async (ctx) => {
          const values = request(ctx);
          return runChange(ctx, deps, {
            action: "ha group set",
            item: values.group,
            plan: (transport, connection) => planHaGroupSet(transport, { connection, ...values }),
            unchanged: (p) => (p.changes.length ? null : `The group ${p.group} already has these values: nothing to do.`),
            describe: (p) => `Change the group ${p.group} of the high availability`,
            details: (p) => clusterChangeLines(p.changes),
            preview: (p) => previewLines(clusterChangeLines(p.changes)),
            run: (transport, connection) => runHaGroupSet(transport, { connection, ...values }),
            done: ({ plan }) => warned(`Changed the group ${plan.group}.`, plan.warning),
          });
        }),
      },
      {
        name: "remove",
        description: "Remove a group that no machine uses.",
        arguments: [HA_GROUP_ARGUMENT],
        options: [CONNECTION_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} remove main --dry-run`, `${bin} remove main --yes`],
        run: guarded(async (ctx) => {
          const group = ctx.args[0]!;
          return runChange(ctx, deps, {
            action: "ha group remove",
            item: group,
            plan: (transport, connection) => planHaGroupRemoval(transport, { connection, group }),
            describe: (p) => `Remove the group ${p.group} of the high availability`,
            details: (p) => haGroupLines(p.current),
            run: (transport, connection) => runHaGroupRemoval(transport, { connection, group }),
            done: ({ plan }) => `Removed the group ${plan.group}.`,
          });
        }),
      },
    ],
  };
}

function haCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox ha`;
  return {
    name: "ha",
    description: "High availability: its state, the machines it watches and the groups of nodes.",
    subcommands: [
      readCommand(deps, {
        name: "status",
        description: "Master node, manager of each node and quorum.",
        examples: [`${bin} status`, `${bin} status --json`],
      }, async (transport, connection) => {
        const ha = await getHaStatus(transport);
        const text = [`Quorum  ${yesNo(ha.quorate)}`, `Master  ${ha.master === null ? "none yet" : `${ha.master}, ${ha.masterState}`}`, table(["NODE", "MANAGER"], ha.nodes.map((n) => [n.node, n.state]))].join("\n");
        return { data: { connection, ha }, text: warned(text, ha.warning) };
      }),
      haResourceCommand(deps),
      haGroupCommand(deps),
    ],
  };
}

/* ------------------------------------------------- Physical disks and pools */

const DISK_ARGUMENT = { name: "disk", description: "Path of the whole disk, such as /dev/sdb, as shown by `proxmox disk list`.", required: true } as const;
const POOL_ARGUMENT = { name: "name", description: "Name of the pool, as shown by `proxmox disk pool list`.", required: true } as const;
const DISK_NODE_OPTION: OptionDefinition = { name: "--node", description: "Node of the disk; optional when the connection has only one.", argument: { name: "node" } };
const POOL_KIND_OPTION: OptionDefinition = { name: "--kind", description: "Kind of the pool; needed when two kinds have the same name.", argument: { name: "kind", values: DISK_POOL_KINDS } };
const VOLUME_GROUP_OPTION: OptionDefinition = { name: "--volume-group", description: "Volume group of an LVM-thin pool; needed when two groups have one with this name.", argument: { name: "group" } };
/** One number for each disk; repeated by mistake on a single disk, the core refuses it instead of taking the last one. */
const expectSerialOption = (many: boolean): OptionDefinition => ({ name: "--expect-serial", description: many ? "Serial number each disk must have, as the plan showed it; repeat it in the order of --device. The write is refused when one is another." : "Serial number the disk must have, as the plan showed it. The write is refused when it is another.", argument: { name: "serial" }, repeatable: true });
const expectedSerials = (ctx: Context) => textOption(ctx, "expect-serial")?.split("\n");
const wearText = (used: number | null) => (used === null ? "-" : `${used}% used`);
const diskUseText = (d: DiskInfo) => `${d.system ? "system: " : ""}${d.unused ? (d.gpt ? "unused, with GPT" : "unused") : (d.used ?? "in use")}${d.pool ? ` (${poolLabel(d.pool)})` : ""}`;
const diskWarnings = (d: DiskInfo) => d.attention.map((a) => `! ${d.path} of ${d.node} ${a === "health" ? `has bad health: ${d.health}` : `has ${d.wearoutUsedPercent}% of its life used`}. Copy its data and replace it.`);
const diskLines = (d: DiskInfo): Array<[string, string]> => [["Disk", d.path], ["Model", d.model ?? "-"], ["Serial", d.serial ?? "unknown"], ["Size", bytes(d.sizeBytes)], ["Use", diskUseText(d)]];
const partitionLines = (d: DiskInfo): Array<[string, string]> => d.partitions.map((p) => ["Partition", `${p.path}, ${bytes(p.sizeBytes)}, ${p.used ?? "no known content"}${p.mounted ? ", mounted" : ""}`]);
const poolDiskLines = (disks: DiskIdentity[]): Array<[string, string]> => disks.map((d) => ["Disk", diskLabel(d)]);
const notReadLines = ({ offlineNodes, nodesNotRead }: { offlineNodes: string[]; nodesNotRead: string[] }) => [
  ...(offlineNodes.length ? [`! Offline, not read: ${offlineNodes.join(", ")}.`] : []),
  ...(nodesNotRead.length ? [`! Could not be read: ${nodesNotRead.join(", ")}.`] : []),
];
const labelled = (lines: Array<[string, string]>) => lines.map(([label, value]) => `${label.padEnd(11)} ${value}`);

function diskText(d: DiskDetail): string {
  const { smart } = d;
  const report = smart.attributes.length
    ? table(["ID", "ATTRIBUTE", "VALUE", "WORST", "LIMIT", "FAILED", "RAW"], smart.attributes.map((a) => [String(a.id ?? "-"), a.name, String(a.value ?? "-"), String(a.worst ?? "-"), String(a.threshold ?? "-"), a.failed ?? "-", a.raw ?? "-"]))
    : (smart.text ?? "");
  return [
    ...labelled([
      ["Node", d.node], ...diskLines(d), ["Type", d.type], ["Vendor", d.vendor ?? "-"], ["WWN", d.wwn ?? "-"], ["GPT", yesNo(d.gpt)], ["Wear", wearText(d.wearoutUsedPercent)],
      ["Health", smart.health ?? "this disk does not report its health"],
    ]),
    "Partitions",
    d.partitions.length ? indented(table(["PATH", "SIZE", "USE", "MOUNTED"], d.partitions.map((p) => [p.path, bytes(p.sizeBytes), p.used ?? "-", yesNo(p.mounted)])), "  ") : "  None.",
    ...(report ? ["SMART", indented(report, "  ")] : []),
    ...(smart.reason ? [`! SMART could not be read: ${smart.reason}`] : []),
    ...diskWarnings(d),
  ].join("\n");
}

function diskReadCommands(deps: ProxmoxDeps): Command[] {
  const bin = `${manifest.bin} proxmox disk`;
  return [
    readCommand(deps, {
      name: "list",
      description: "Physical disks of the nodes with model, serial, size, use, health and wear.",
      longDescription: "The use is the one Proxmox tells of the disk and of its partitions. A disk of the system is marked, and nothing here writes to it. The wear is what was already used of its life.",
      options: [NODE_OPTION, { name: "--unused", description: "Show only the disks without any use, the ones a new pool takes." }],
      examples: [`${bin} list`, `${bin} list --node pve1 --unused`, `${bin} list --json`],
    }, async (transport, connection, ctx) => {
      const unused = ctx.options.unused === true;
      const list = await listDisks(transport, { node: textOption(ctx, "node"), unused });
      const text = [
        list.disks.length || !unused
          ? table(["NODE", "DISK", "MODEL", "SERIAL", "SIZE", "TYPE", "GPT", "HEALTH", "WEAR", "USE"], list.disks.map((d) => [d.node, d.path, d.model ?? "-", d.serial ?? "-", bytes(d.sizeBytes), d.type, yesNo(d.gpt), d.health ?? "-", wearText(d.wearoutUsedPercent), diskUseText(d)]))
          : "No unused disk.",
        ...list.disks.flatMap(diskWarnings),
        ...(list.healthNotRead.length ? [`! SMART took too long, so there is no health and no wear of the disks of ${list.healthNotRead.join(", ")}.`] : []),
        ...notReadLines(list),
      ].join("\n");
      return { data: { connection, ...list }, text };
    }),
    readCommand(deps, {
      name: "show",
      description: "One physical disk with its partitions and its SMART.",
      longDescription: "SMART comes as attributes from a SATA disk and as text from an NVMe or SAS one. A disk that does not report it is shown without it.",
      arguments: [DISK_ARGUMENT],
      options: [DISK_NODE_OPTION],
      examples: [`${bin} show /dev/sda --node pve1`, `${bin} show /dev/nvme0n1 --node pve1 --json`],
    }, async (transport, connection, ctx) => {
      const disk = await readDisk(transport, { node: textOption(ctx, "node"), path: ctx.args[0] ?? "" });
      return { data: { connection, disk }, text: diskText(disk) };
    }),
  ];
}

function diskInitCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox disk init /dev/sdb --node pve1`;
  return {
    name: "init",
    description: "Write a GPT, an empty table of partitions, on a disk without any use.",
    longDescription: "A new pool does not need it. A disk of the system, one in use and one that already has a GPT are refused, and so is one that changed after the plan.",
    arguments: [DISK_ARGUMENT],
    options: [CONNECTION_OPTION, DISK_NODE_OPTION, expectSerialOption(false), timeoutOption(DISK_TIMEOUT_MS), YES_OPTION, DRY_RUN_OPTION],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --expect-serial WD-0001 --yes`, `${bin} --yes --json`],
    run: guarded(async (ctx) => {
      const options = { node: textOption(ctx, "node"), disk: ctx.args[0] ?? "", expectSerials: expectedSerials(ctx) };
      let shown: DiskPlan | undefined;
      return runChange(ctx, deps, {
        action: "disk init",
        item: options.disk,
        timeoutMs: timeoutOf(ctx, DISK_TIMEOUT_MS),
        plan: async (transport, connection) => (shown = await planDiskInit(transport, { connection, ...options })),
        describe: (p) => `Write a GPT on ${diskLabel(p.disk)}`,
        details: (p) => diskLines(p.disk),
        run: (transport, connection, run) => runDiskInit(transport, { connection, ...options }, run, shown),
        done: ({ plan }) => `Wrote a GPT on ${diskLabel(plan.disk)} of ${plan.node}.`,
      });
    }),
  };
}

function diskWipeCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox disk wipe /dev/sdb --node pve1`;
  return {
    name: "wipe",
    description: "Erase what an old use left on a disk, so a new pool can take it.",
    longDescription: "All its data are lost. A disk of the system is refused, and so is one in a pool, mounted, in a RAID, in Ceph or given to a machine: remove that first. Proxmox lets only root@pam itself do it, so an API token is refused: through the API, only the plan is shown.",
    arguments: [DISK_ARGUMENT],
    options: [CONNECTION_OPTION, DISK_NODE_OPTION, { name: "--confirm", description: "The path of the disk again, to confirm; --yes does not replace it.", argument: { name: "path" } }, expectSerialOption(false), timeoutOption(DISK_TIMEOUT_MS), IGNORED_YES_OPTION, DRY_RUN_OPTION],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --confirm /dev/sdb`, `${bin} --confirm /dev/sdb --json`],
    run: guarded(async (ctx) => {
      const options = { node: textOption(ctx, "node"), disk: ctx.args[0] ?? "", expectSerials: expectedSerials(ctx) };
      let shown: DiskWipePlan | undefined;
      return runChange(ctx, deps, {
        action: "disk wipe",
        item: options.disk,
        timeoutMs: timeoutOf(ctx, DISK_TIMEOUT_MS),
        plan: async (transport, connection) => (shown = await planDiskWipe(transport, { connection, ...options })),
        check: requireWipeAllowed,
        describe: (p) => `Wipe ${diskLabel(p.disk)}`,
        details: (p) => [...diskLines(p.disk), ...partitionLines(p.disk), ...refusalText(p.refusal)],
        typed: options.disk,
        run: (transport, connection, run) => runDiskWipe(transport, { connection, ...options, confirm: textOption(ctx, "confirm") }, run, shown),
        done: ({ plan }) => `Wiped ${diskLabel(plan.disk)} of ${plan.node}.`,
      });
    }),
  };
}

const poolStoragesText = (storages: Array<{ name: string }> | null) => (storages === null ? "not read" : storages.map((s) => s.name).join(", ") || "-");
const zfsRows = (devices: ZfsDevice[], depth = 0): string[][] => devices.flatMap((d) => [[`${"  ".repeat(depth)}${d.name}`, d.state ?? "-", String(d.read ?? "-"), String(d.write ?? "-"), String(d.checksum ?? "-"), d.message ?? ""], ...zfsRows(d.children, depth + 1)]);

function diskPoolText(p: DiskPoolDetail): string {
  return [
    ...labelled([
      ["Pool", p.name], ["Kind", p.kind], ["Node", p.node], ...(p.volumeGroup === null ? [] : [["Group", p.volumeGroup] as [string, string]]),
      ["Size", `${bytes(p.sizeBytes)}, ${bytes(p.freeBytes)} free`], ...(p.logicalVolumes === null ? [] : [["Volumes", String(p.logicalVolumes)] as [string, string]]),
      ...(p.kind === "directory" ? [["Mounted on", p.mountPoint ?? "-"], ["File system", p.filesystem ?? "-"]] as Array<[string, string]> : []),
      ...(p.disks.length ? poolDiskLines(p.disks) : [["Disk", "not told by Proxmox"] as [string, string]]),
      ["Storages", poolStoragesText(p.storages)], ...(p.system ? [["System", "yes: it is never removed here"] as [string, string]] : []),
      ...(p.zfs ? [["State", p.zfs.state ?? "-"], ...(p.zfs.status ? [["Status", oneLine(p.zfs.status)]] : []), ...(p.zfs.action ? [["Action", oneLine(p.zfs.action)]] : []), ["Last check", oneLine(p.zfs.scan)], ["Errors", oneLine(p.zfs.errors)]] as Array<[string, string]> : []),
    ]),
    ...(p.zfs ? ["Devices", indented(table(["DEVICE", "STATE", "READ", "WRITE", "CKSUM", "MESSAGE"], zfsRows(p.zfs.devices)), "  ")] : []),
  ].join("\n");
}

function diskPoolCreateCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox disk pool create`;
  return {
    name: "create",
    description: "Create an LVM group, an LVM-thin pool, a ZFS pool or a directory on disks without any use.",
    longDescription: "The disks are formatted. A storage of Proxmox with the same name is registered on this node, unless --no-storage is given. Only ZFS takes more than one disk, with --raid.",
    arguments: [{ name: "name", description: "Name of the new pool: starts with a letter; letters, digits, hyphens, underscores and dots.", required: true }],
    options: [
      CONNECTION_OPTION, DISK_NODE_OPTION,
      { name: "--kind", description: "Kind of the pool.", argument: { name: "kind", values: DISK_POOL_KINDS } },
      { name: "--device", description: "Path of a whole disk without use, such as /dev/sdb. Repeat it for more disks, only with --kind zfs.", argument: { name: "path" }, repeatable: true },
      expectSerialOption(true),
      { name: "--raid", description: "How ZFS uses the disks: single takes one, which is the default; mirror 2 or more, raid10 4 or more in pairs, raidz 3, raidz2 4 and raidz3 5 or more.", argument: { name: "level", values: ZFS_RAID_LEVELS } },
      { name: "--ashift", description: "Size of the sector of ZFS as a power of 2, 9 to 16 (default 12, 4 KiB).", argument: { name: "number" } },
      { name: "--compression", description: "Compression of ZFS (default on).", argument: { name: "compression", values: ZFS_COMPRESSIONS } },
      { name: "--filesystem", description: "File system of a directory (default ext4).", argument: { name: "filesystem", values: DISK_FILESYSTEMS } },
      { name: "--no-storage", description: "Do not register a storage of Proxmox over the pool." },
      timeoutOption(DISK_TIMEOUT_MS), YES_OPTION, DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [
      `${bin} data --kind lvmthin --device /dev/sdb --node pve1 --dry-run`,
      `${bin} tank --kind zfs --device /dev/sdb --device /dev/sdc --raid mirror --node pve1 --yes`,
      `${bin} backups --kind directory --device /dev/sdb --filesystem xfs --node pve1 --yes --json`,
    ],
    run: guarded(async (ctx) => {
      const options = {
        node: textOption(ctx, "node"), name: ctx.args[0] ?? "", kind: choice(ctx, "kind", DISK_POOL_KINDS), devices: textOption(ctx, "device")?.split("\n") ?? [], expectSerials: expectedSerials(ctx), addStorage: ctx.options["no-storage"] !== true,
        raid: choice(ctx, "raid", ZFS_RAID_LEVELS), ashift: textOption(ctx, "ashift"), compression: choice(ctx, "compression", ZFS_COMPRESSIONS), filesystem: choice(ctx, "filesystem", DISK_FILESYSTEMS),
      };
      let shown: DiskPoolCreatePlan | undefined;
      return runChange(ctx, deps, {
        action: "disk pool create",
        item: options.name,
        timeoutMs: timeoutOf(ctx, DISK_TIMEOUT_MS),
        plan: async (transport, connection) => (shown = await planDiskPoolCreate(transport, { connection, ...options })),
        describe: (p) => `Create the ${poolLabel(p)} on ${p.disks.map(diskLabel).join(", ")}`,
        details: (p) => [
          ["Pool", p.name], ["Kind", p.kind], ...poolDiskLines(p.disks),
          ...(p.raid ? [["Raid", p.raid], ["Capacity", `${bytes(p.estimatedBytes)}, an estimate`], ["Compression", p.compression ?? "-"], ["Ashift", String(p.ashift)]] as Array<[string, string]> : []),
          ...(p.filesystem ? [["File system", p.filesystem], ["Mounted on", p.mountPoint ?? "-"]] as Array<[string, string]> : []),
          ["Storage", p.addStorage ? `${p.name}, registered on ${p.node}` : "none is registered"],
        ],
        run: (transport, connection, run) => runDiskPoolCreate(transport, { connection, ...options }, run, shown),
        done: ({ plan }) => `Created the ${poolLabel(plan)} on ${plan.node}.${plan.addStorage ? ` See its storage with: ${manifest.bin} ${manifest.edition} proxmox storage show ${plan.name}` : ""}`,
      });
    }),
  };
}

function diskPoolRemoveCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox disk pool remove data --kind lvmthin --node pve1`;
  return {
    name: "remove",
    description: "Destroy a pool, when no machine has a disk in it.",
    longDescription: "Its data are lost, except the ones of a directory, which stay on the disk without --cleanup-disks. A pool of the system and one with the disk of a machine are refused with any option.",
    arguments: [POOL_ARGUMENT],
    options: [
      CONNECTION_OPTION, DISK_NODE_OPTION, POOL_KIND_OPTION, VOLUME_GROUP_OPTION,
      { name: "--cleanup-config", description: "Also take the storage of Proxmox over the pool out of this node." },
      { name: "--cleanup-disks", description: "Also erase the disks, which become free for another pool." },
      { name: "--confirm-name", description: "The name of the pool again, to confirm; --yes does not replace it.", argument: { name: "name" } },
      timeoutOption(DISK_TIMEOUT_MS), IGNORED_YES_OPTION, DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --cleanup-config --cleanup-disks --confirm-name data`, `${bin} --confirm-name data --json`],
    run: guarded(async (ctx) => {
      const options = {
        node: textOption(ctx, "node"), name: ctx.args[0] ?? "", kind: choice(ctx, "kind", DISK_POOL_KINDS), volumeGroup: textOption(ctx, "volume-group"),
        cleanupConfig: ctx.options["cleanup-config"] === true, cleanupDisks: ctx.options["cleanup-disks"] === true,
      };
      let shown: DiskPoolRemovalPlan | undefined;
      return runChange(ctx, deps, {
        action: "disk pool remove",
        item: options.name,
        timeoutMs: timeoutOf(ctx, DISK_TIMEOUT_MS),
        plan: async (transport, connection) => (shown = await planDiskPoolRemoval(transport, { connection, ...options })),
        describe: (p) => `Remove the ${poolLabel(p)} from ${p.disks.map(diskLabel).join(", ") || "its disk"}`,
        details: (p) => [
          ["Pool", p.name], ["Kind", p.kind], ...(p.volumeGroup === null ? [] : [["Group", p.volumeGroup] as [string, string]]), ...poolDiskLines(p.disks),
          ["Storages", poolStoragesText(p.storages)], ["Machines", "none"], ["Storage out", yesNo(p.cleanupConfig)], ["Erase disks", yesNo(p.cleanupDisks)],
        ],
        typed: options.name,
        typedOption: "--confirm-name",
        run: (transport, connection, run) => runDiskPoolRemoval(transport, { connection, ...options, confirm: textOption(ctx, "confirm-name") }, run, shown),
        done: ({ plan }) => `Removed the ${poolLabel(plan)} from ${plan.node}.`,
      });
    }),
  };
}

function diskPoolCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox disk pool`;
  return {
    name: "pool",
    description: "Pools over the physical disks: LVM groups, LVM-thin, ZFS and directories.",
    subcommands: [
      readCommand(deps, {
        name: "list",
        description: "Pools of the nodes with size, free space, health, disks and the storages of Proxmox over them.",
        options: [NODE_OPTION, { name: "--kind", description: "Show only this kind.", argument: { name: "kind", values: DISK_POOL_KINDS } }],
        examples: [`${bin} list`, `${bin} list --kind zfs --node pve1`, `${bin} list --json`],
      }, async (transport, connection, ctx) => {
        const list = await listDiskPools(transport, { node: textOption(ctx, "node"), kind: choice(ctx, "kind", DISK_POOL_KINDS) });
        const text = [
          table(["NODE", "KIND", "NAME", "SIZE", "FREE", "HEALTH", "DISKS", "STORAGES"], list.pools.map((p) => [p.node, p.kind, p.volumeGroup === null ? p.name : `${p.volumeGroup}/${p.name}`, bytes(p.sizeBytes), bytes(p.freeBytes), p.health ?? "-", p.disks.map((d) => d.path).join(", ") || "-", poolStoragesText(p.storages)])),
          ...list.pools.filter((p) => p.healthy === false).map((p) => `! The ${poolLabel(p)} of ${p.node} is ${p.health}: see it with \`proxmox disk pool show ${p.name} --kind ${p.kind}\`.`),
          ...list.notes.map((n) => `! ${n}`),
          ...notReadLines(list),
        ].join("\n");
        return { data: { connection, ...list }, text };
      }),
      readCommand(deps, {
        name: "show",
        description: "One pool with its disks and storages; of ZFS, also the state, the errors of each device and the last check.",
        arguments: [POOL_ARGUMENT],
        options: [NODE_OPTION, POOL_KIND_OPTION, VOLUME_GROUP_OPTION],
        examples: [`${bin} show tank --kind zfs --node pve1`, `${bin} show data --kind lvmthin --json`],
      }, async (transport, connection, ctx) => {
        const { pool, notes } = await readDiskPool(transport, { node: textOption(ctx, "node"), name: ctx.args[0] ?? "", kind: choice(ctx, "kind", DISK_POOL_KINDS), volumeGroup: textOption(ctx, "volume-group") });
        return { data: { connection, pool, notes }, text: [diskPoolText(pool), ...notes.map((n) => `! ${n}`)].join("\n") };
      }),
      diskPoolCreateCommand(deps),
      diskPoolRemoveCommand(deps),
    ],
  };
}

function diskCommand(deps: ProxmoxDeps): Command {
  return {
    name: "disk",
    description: "Physical disks of the nodes: health, use and pools over them, with GPT, wipe, creation and removal.",
    subcommands: [...diskReadCommands(deps), diskInitCommand(deps), diskWipeCommand(deps), diskPoolCommand(deps)],
  };
}

/* -------------------------------------------------------------------- Node */

const NODE_ARGUMENT = { name: "node", description: "Name of the node.", required: true } as const;
const NODE_OF_OPTION: OptionDefinition = { name: "--node", description: "Node to use; optional when there is only one.", argument: { name: "node" } };
const SINCE_OPTION: OptionDefinition = { name: "--since", description: "Only what is newer than this, such as 15m, 2h or 1d.", argument: { name: "time" } };
const linesOption = (what: string): OptionDefinition => ({ name: "--lines", description: `Last lines of the ${what}, 1 to ${LOG_LINES_MAX} (default ${LOG_LINES}).`, argument: { name: "count" } });

/** Date and time of an ISO text, to the second, in UTC. */
const timeText = (value: string | null) => (value === null ? "-" : value.slice(0, 19).replace("T", " "));
const bootTexts = { efi: "EFI", "legacy-bios": "BIOS" } as const;

function nodeText(n: NodeDetail): string {
  const { cpu, subscription } = n;
  const pending = n.rebootPending === null ? "not known" : n.rebootPending ? `yes, for the kernel ${n.newestKernel}` : "no";
  const repositories = n.repositories?.map((r) => [yesNo(r.enabled), r.uris.join(" "), r.suites.join(" "), r.components.join(" ") || "-", r.file]);
  return [
    ...labelled([
      ["Node", `${n.name}, ${n.status}`], ["Version", n.version ?? "-"], ["Kernel", n.kernel ?? "-"], ["Restart", pending],
      ["Processor", `${cpu.model ?? "-"}, ${cpu.cores ?? "-"} cores, ${cpu.threads ?? "-"} threads, ${percent(cpu.used)} in use`],
      ["Load", n.load.join(", ") || "-"], ["Memory", usageText(n.memory.usedBytes, n.memory.totalBytes)], ["Swap", usageText(n.swap.usedBytes, n.swap.totalBytes)], ["Root disk", usageText(n.rootDisk.usedBytes, n.rootDisk.totalBytes)],
      ["Uptime", uptimeText(n.uptimeSeconds)],
      ["Boot", n.bootMode === null ? "-" : `${bootTexts[n.bootMode]}${n.secureBoot === null ? "" : `, secure boot ${n.secureBoot ? "on" : "off"}`}`],
      ["Subscribed", subscription === null ? "not read" : [subscription.status, subscription.product, subscription.nextDue && `until ${subscription.nextDue}`].filter(Boolean).join(", ")],
    ]),
    ...(repositories ? ["Repositories", indented(repositories.length ? table(["ON", "ADDRESS", "SUITE", "COMPONENTS", "FILE"], repositories) : "None.", "  ")] : []),
    ...(n.warning ? [`! ${n.warning}`] : []), ...n.notes.map((note) => `! ${note}`),
  ].join("\n");
}

const updateRows = (updates: NodeUpdate[]) => table(["PACKAGE", "INSTALLED", "NEW", "ORIGIN", "RESTART"], updates.map((u) => [u.package, u.installed ?? "new", u.version, u.origin ?? "-", yesNo(u.reboot)]));
const refreshedText = (refreshedAt: string | null) => (refreshedAt === null ? "When the list was refreshed is not known." : `List refreshed at ${timeText(refreshedAt)} UTC.`);
const nodeGuestText = (g: NodeGuest) => guestLabel(g.type, g.vmid, g.name);
const updateCount = (count: number) => `${count} ${count === 1 ? "update waits" : "updates wait"}`;

function guideText(g: UpdateGuide): string {
  const warnings = [...(g.warning ? [`! ${g.warning}`] : []), ...g.notes.map((note) => `! ${note}`)];
  if (!g.updates.length) return [`Node ${g.node} is up to date. ${refreshedText(g.refreshedAt)}`, ...warnings].join("\n");
  return [
    `${updateCount(g.updates.length)} on ${g.node}. ${refreshedText(g.refreshedAt)}`,
    indented(updateRows(g.updates), "  "),
    ...labelled([["Kernel", g.kernel ?? "no new one"], ["Restart", g.reboot ? "needed after the update" : "not needed by these packages"], ["Machines on", g.guests.map(nodeGuestText).join(", ") || "none"]]),
    "How to update. SetupVibe installs nothing: these steps are for a person.",
    "  1. Check that the backups of the machines are recent.",
    `  2. Open the shell of the node: ${manifest.bin} ${g.console}`,
    `  3. Run there: ${g.command}`,
    ...(g.reboot ? [`  4. Move or shut down its machines, and restart it: ${manifest.bin} proxmox node power reboot ${g.node} --dry-run`] : []),
    ...warnings,
  ].join("\n");
}

const certificateWarnings = (list: NodeCertificate[]) => list.flatMap((c) => (c.state === "expired" ? [`! ${c.file} expired at ${timeText(c.notAfter)} UTC.`] : c.state === "expiring" ? [`! ${c.file} expires in ${c.daysLeft} days.`] : []));

const taskStatusText = (t: NodeTask) => (t.status === null || t.status === "OK" ? t.state : `${t.state}: ${oneLine(t.status)}`);
const durationText = (seconds: number | null) => (seconds === null ? "-" : seconds === 0 ? "0s" : formatDuration(seconds));

const SERVICE_TEXT: Record<ServiceAction, { verb: string; done: string; description: string }> = {
  start: { verb: "Start", done: "Started", description: "Start a service of a node." },
  stop: { verb: "Stop", done: "Stopped", description: "Stop a service of a node; never one the connection or the cluster depends on." },
  restart: { verb: "Restart", done: "Restarted", description: "Stop a service of a node and start it again." },
  reload: { verb: "Reload", done: "Reloaded", description: "Make a service of a node read its configuration again." },
};

function serviceActionCommand(deps: ProxmoxDeps, action: ServiceAction): Command {
  const bin = `${manifest.bin} proxmox node service ${action} chrony --node pve1`;
  const { verb, done, description } = SERVICE_TEXT[action];
  const disturbs = action === "restart" || action === "reload";
  return {
    name: action,
    description,
    longDescription: action === "stop"
      ? "pveproxy, pvedaemon, pve-cluster, corosync and sshd are refused with any option: without them, SetupVibe loses the node."
      : disturbs ? "pveproxy, pvedaemon, pve-cluster, corosync and sshd also need --allow-essential, because the connection may drop." : undefined,
    arguments: [{ name: "service", description: "Name of the service, as service list shows it.", required: true }],
    options: [
      CONNECTION_OPTION, NODE_OF_OPTION,
      // Taken in the stop only to answer that no option allows it.
      { name: "--allow-essential", description: "Accept that the connection may drop, for a service it depends on.", ...(disturbs ? {} : { hidden: true }) },
      timeoutOption(ACTION_TIMEOUT_MS), YES_OPTION, DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} --yes`, `${bin} --yes --json`],
    run: guarded(async (ctx) => {
      const service = ctx.args[0] ?? "";
      const options = { node: textOption(ctx, "node"), service, action, allowEssential: ctx.options["allow-essential"] === true };
      return runChange(ctx, deps, {
        action: `node service ${action}`,
        item: service,
        timeoutMs: timeoutOf(ctx),
        plan: (transport, connection) => planServiceAction(transport, { connection, ...options }),
        check: requireServiceAllowed,
        unchanged: (p) => (p.noop ? `${p.service.name} of ${p.node} is already ${p.service.state}: nothing to send.` : null),
        describe: (p) => `${verb} ${p.service.name} of ${p.node}`,
        details: (p) => [["Service", p.service.description || p.service.name], ["State", p.service.state], ["Essential", yesNo(p.service.essential)], ...refusalText(p.refusal)],
        run: (transport, connection, run) => runServiceAction(transport, { connection, ...options }, run),
        done: ({ plan, followed }) => (followed ? `${done} ${plan.service.name} of ${plan.node}.` : `Sent the ${action} of ${plan.service.name} of ${plan.node}. The connection dropped and its task could not be followed: see it with node service list.`),
      });
    }),
  };
}

function nodeServiceCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox node service list pve1`;
  return {
    name: "service",
    description: "List, start, stop, restart or reload the services of a node.",
    subcommands: [
      readCommand(deps, {
        name: "list",
        description: "Services of a node with state, start on boot and whether the connection depends on them.",
        arguments: [NODE_ARGUMENT],
        examples: [bin, `${bin} --json`],
      }, async (transport, connection, ctx) => {
        const services = await listNodeServices(transport, ctx.args[0]!);
        return {
          data: { connection, node: ctx.args[0]!, services },
          text: table(["SERVICE", "STATE", "BOOT", "ESSENTIAL", "DESCRIPTION"], services.map((s) => [s.name, s.state, s.enabled === null ? (s.unitState ?? "-") : yesNo(s.enabled), yesNo(s.essential), s.description])),
        };
      }),
      ...SERVICE_ACTIONS.map((action) => serviceActionCommand(deps, action)),
    ],
  };
}

function nodeUpdateCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox node update`;
  return {
    name: "update",
    description: "Pending updates of a node: list, refresh, notes of a package and the guide to install them.",
    subcommands: [
      readCommand(deps, {
        name: "list",
        description: "Packages with an update: installed and new version, origin and whether it needs a restart.",
        arguments: [NODE_ARGUMENT],
        examples: [`${bin} list pve1`, `${bin} list pve1 --json`],
      }, async (transport, connection, ctx) => {
        const node = ctx.args[0]!;
        const list = await listNodeUpdates(transport, node);
        return { data: { connection, node, ...list }, text: `${list.updates.length ? updateRows(list.updates) : `Node ${node} is up to date.`}\n${refreshedText(list.refreshedAt)}` };
      }),
      {
        name: "refresh",
        description: "Read the list of packages of every repository again; it installs nothing.",
        arguments: [NODE_ARGUMENT],
        options: [CONNECTION_OPTION, timeoutOption(REFRESH_TIMEOUT_MS), YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} refresh pve1 --dry-run`, `${bin} refresh pve1 --yes`, `${bin} refresh pve1 --yes --json`],
        run: guarded(async (ctx) => {
          const node = ctx.args[0]!;
          return runChange(ctx, deps, {
            action: "node update refresh",
            item: node,
            timeoutMs: timeoutOf(ctx, REFRESH_TIMEOUT_MS),
            plan: (transport, connection) => planUpdateRefresh(transport, { connection, node }),
            describe: (p) => `Refresh the list of packages of ${p.node}`,
            details: () => [["Installs", "nothing"]],
            run: (transport, connection, run) => runUpdateRefresh(transport, { connection, node }, run),
            done: ({ plan, pending }) => `Refreshed the list of packages of ${plan.node}${pending === null ? "" : `: ${updateCount(pending)}`}.`,
          });
        }),
      },
      readCommand(deps, {
        name: "changelog",
        description: "Notes of the new version of a package.",
        longDescription: "Proxmox asks for the privilege Sys.Modify to read them.",
        arguments: [{ name: "package", description: "Name of the package, as update list shows it.", required: true }],
        options: [NODE_OF_OPTION],
        examples: [`${bin} changelog pve-manager --node pve1`, `${bin} changelog pve-manager --node pve1 --json`],
      }, async (transport, connection, ctx) => {
        const notes = await readPackageChangelog(transport, { node: textOption(ctx, "node"), package: ctx.args[0] ?? "" });
        return { data: { connection, ...notes }, text: notes.changelog.trimEnd() || `${notes.package} ${notes.version} has no notes.` };
      }),
      readCommand(deps, {
        name: "plan",
        description: "Guide to install the updates by hand: packages, kernel, machines that are on and the command.",
        longDescription: "It only reads. A person runs the command in the shell of the node.",
        arguments: [NODE_ARGUMENT],
        examples: [`${bin} plan pve1`, `${bin} plan pve1 --json`],
      }, async (transport, connection, ctx) => {
        const guide = await readUpdateGuide(transport, ctx.args[0]!);
        return { data: { connection, guide }, text: guideText(guide) };
      }),
    ],
  };
}

const NODE_FIELD: Record<string, string> = { servers: "Servers", search: "Search", timezone: "Time zone" };
const nodeChangeLines = (changes: FieldChange[]): Array<[string, string]> => changes.map((c) => [NODE_FIELD[c.field] ?? c.field, `${c.current ?? "not set"} → ${c.next ?? "not set"}`]);

function nodeDnsCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox node dns`;
  return {
    name: "dns",
    description: "Show or change the DNS servers and the search domain of a node.",
    subcommands: [
      readCommand(deps, {
        name: "show",
        description: "DNS servers and search domain of a node.",
        arguments: [NODE_ARGUMENT],
        examples: [`${bin} show pve1`, `${bin} show pve1 --json`],
      }, async (transport, connection, ctx) => {
        const dns = await readNodeDns(transport, ctx.args[0]!);
        return { data: { connection, node: ctx.args[0]!, dns }, text: labelled([["Servers", dns.servers.join(", ") || "-"], ["Search", dns.search ?? "-"]]).join("\n") };
      }),
      {
        name: "set",
        description: "Change the DNS servers, the search domain or both.",
        longDescription: "The servers given take the place of the whole present list. What is not given stays.",
        arguments: [NODE_ARGUMENT],
        options: [
          CONNECTION_OPTION,
          { name: "--server", description: "Address of a DNS server; repeat it for up to three, in order.", argument: { name: "ip" }, repeatable: true },
          { name: "--search", description: "Search domain.", argument: { name: "domain" } },
          YES_OPTION, DRY_RUN_OPTION,
        ],
        exitCodes: ACTION_CODES,
        examples: [`${bin} set pve1 --server 1.1.1.1 --server 9.9.9.9 --dry-run`, `${bin} set pve1 --search example.lan --yes`],
        run: guarded(async (ctx) => {
          const node = ctx.args[0]!;
          const options = { node, servers: textOption(ctx, "server")?.split("\n"), search: textOption(ctx, "search") };
          return runChange(ctx, deps, {
            action: "node dns set",
            item: node,
            plan: (transport, connection) => planNodeDns(transport, { connection, ...options }),
            unchanged: (p) => (p.changes.length ? null : `The DNS of ${p.node} is already as asked: nothing to send.`),
            describe: (p) => `Change the DNS of ${p.node}`,
            details: (p) => nodeChangeLines(p.changes),
            preview: (p) => previewLines(nodeChangeLines(p.changes)),
            run: (transport, connection) => runNodeDns(transport, { connection, ...options }),
            done: ({ plan }) => `Changed the DNS of ${plan.node}.`,
          });
        }),
      },
    ],
  };
}

function nodeTimeCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox node time`;
  return {
    name: "time",
    description: "Show the time of a node or change its time zone.",
    subcommands: [
      readCommand(deps, {
        name: "show",
        description: "Time zone, local time and UTC of a node.",
        arguments: [NODE_ARGUMENT],
        examples: [`${bin} show pve1`, `${bin} show pve1 --json`],
      }, async (transport, connection, ctx) => {
        const time = await readNodeTime(transport, ctx.args[0]!);
        return { data: { connection, node: ctx.args[0]!, time }, text: labelled([["Time zone", time.timezone ?? "-"], ["Local", time.local ?? "-"], ["UTC", timeText(time.utc)]]).join("\n") };
      }),
      {
        name: "set",
        description: "Change the time zone of a node; the clock itself is not changed.",
        arguments: [NODE_ARGUMENT],
        options: [CONNECTION_OPTION, { name: "--timezone", description: "Name of the time zone, such as America/Sao_Paulo or UTC.", argument: { name: "zone" } }, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} set pve1 --timezone America/Sao_Paulo --dry-run`, `${bin} set pve1 --timezone UTC --yes`],
        run: guarded(async (ctx) => {
          const options = { node: ctx.args[0]!, timezone: textOption(ctx, "timezone") };
          return runChange(ctx, deps, {
            action: "node time set",
            item: options.node,
            plan: (transport, connection) => planNodeTimezone(transport, { connection, ...options }),
            unchanged: (p) => (p.changes.length ? null : `The time zone of ${p.node} is already ${options.timezone}: nothing to send.`),
            describe: (p) => `Change the time zone of ${p.node}`,
            details: (p) => nodeChangeLines(p.changes),
            preview: (p) => previewLines(nodeChangeLines(p.changes)),
            run: (transport, connection) => runNodeTimezone(transport, { connection, ...options }),
            done: ({ plan }) => `Changed the time zone of ${plan.node} to ${options.timezone}.`,
          });
        }),
      },
    ],
  };
}

function nodeTaskCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox node task`;
  return {
    name: "task",
    description: "Tasks of a node, with their state and their log.",
    subcommands: [
      readCommand(deps, {
        name: "list",
        description: "Tasks of a node, the newest first, with type, target, user, start, duration and state.",
        longDescription: "Without the privilege Sys.Audit, Proxmox only shows the tasks of the token itself.",
        arguments: [NODE_ARGUMENT],
        options: [
          { name: "--errors", description: "Show only the ones that failed or were cut." },
          { name: "--type", description: "Show only this type, such as vzdump or qmstart.", argument: { name: "type" } },
          { name: "--user", description: "Show only the ones of the users whose name has this text.", argument: { name: "user" } },
          SINCE_OPTION,
          { name: "--limit", description: `How many to show, 1 to ${TASK_LIMIT_MAX} (default ${TASK_LIMIT}).`, argument: { name: "count" } },
          { name: "--vmid", description: "Show only the ones of this VM or container.", argument: { name: "vmid" } },
        ],
        examples: [`${bin} list pve1 --errors --limit 20`, `${bin} list pve1 --type vzdump --since 1d --json`],
      }, async (transport, connection, ctx) => {
        const node = ctx.args[0]!;
        const vmid = textOption(ctx, "vmid");
        const tasks = await listNodeTasks(transport, node, {
          errors: ctx.options.errors === true, type: textOption(ctx, "type"), user: textOption(ctx, "user"), since: textOption(ctx, "since"), limit: textOption(ctx, "limit"), vmid: vmid === undefined ? undefined : parseVmid(vmid),
        }, deps.now?.());
        return {
          data: { connection, node, tasks },
          text: tasks.length ? table(["START (UTC)", "TYPE", "TARGET", "USER", "DURATION", "STATE", "TASK"], tasks.map((t) => [timeText(t.startedAt), t.type, t.target ?? "-", t.user ?? "-", durationText(t.durationSeconds), taskStatusText(t), t.upid])) : `No task of ${node} matches.`,
        };
      }),
      readCommand(deps, {
        name: "show",
        description: "State of a task and the last lines of its log, with the secrets masked.",
        arguments: [{ name: "upid", description: "Identifier of the task, as task list shows it; its node is in it.", required: true }],
        options: [linesOption("log")],
        examples: [`${bin} show UPID:pve1:0001A2B3:0C0D0E0F:676E9A00:vzdump:100:root@pam:`, `${bin} show UPID:pve1:0001A2B3:0C0D0E0F:676E9A00:vzdump:100:root@pam: --lines 20 --json`],
      }, async (transport, connection, ctx) => {
        const task = await readNodeTask(transport, ctx.args[0] ?? "", { lines: textOption(ctx, "lines") });
        const { lines, total } = task.log;
        return {
          data: { connection, task },
          text: [
            ...labelled([["Task", task.upid], ["Node", task.node], ["Type", task.type], ["Target", task.target ?? "-"], ["User", task.user ?? "-"], ["Start", `${timeText(task.startedAt)} UTC`], ["State", taskStatusText(task)]]),
            lines.length < total ? `Log, last ${lines.length} of ${total} lines` : "Log",
            lines.length ? indented(lines.join("\n"), "  ") : "  Empty.",
          ].join("\n"),
        };
      }),
    ],
  };
}

const POWER_TEXT: Record<PowerAction, { verb: string; done: string; description: string }> = {
  reboot: { verb: "Reboot", done: "Reboot sent to", description: "Restart a node; its machines go down with it." },
  shutdown: { verb: "Shut down", done: "Shutdown sent to", description: "Turn a node off; only someone at the machine turns it on again." },
};

function quorumText({ quorum: q }: PowerPlan): string {
  if (!q.clustered) return "not in a cluster";
  return q.after === null ? "not known" : `${q.after} of ${q.expected} votes without it, and ${q.needed} are needed: ${q.kept ? "kept" : "lost"}`;
}

function nodePowerCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox node power`;
  return {
    name: "power",
    description: "Restart or turn off a node, with its name typed again.",
    subcommands: POWER_ACTIONS.map((action): Command => ({
      name: action,
      description: POWER_TEXT[action].description,
      longDescription: "The plan shows the machines that are on, what Proxmox does with them, the quorum and whether the connection goes through the node. Losing the quorum of the cluster is refused without --allow-quorum-loss. The command sends the request and does not wait.",
      arguments: [NODE_ARGUMENT],
      options: [
        CONNECTION_OPTION,
        { name: "--confirm-name", description: "The name of the node again, to confirm; --yes does not replace it.", argument: { name: "name" } },
        { name: "--allow-quorum-loss", description: "Accept that the cluster is left without quorum." },
        IGNORED_YES_OPTION, DRY_RUN_OPTION,
      ],
      exitCodes: ACTION_CODES,
      examples: [`${bin} ${action} pve1 --dry-run`, `${bin} ${action} pve1 --confirm-name pve1`],
      run: guarded(async (ctx) => {
        const node = ctx.args[0]!;
        const options = { node, action, allowQuorumLoss: ctx.options["allow-quorum-loss"] === true };
        const { verb, done } = POWER_TEXT[action];
        return runChange(ctx, deps, {
          action: `node power ${action}`,
          item: node,
          plan: (transport, connection) => planNodePower(transport, { connection, ...options }),
          check: requirePowerAllowed,
          describe: (p) => `${verb} node ${p.node}`,
          details: (p) => [["Machines on", p.guests.map(nodeGuestText).join(", ") || "none"], ["What happens", p.fate], ["Quorum", quorumText(p)], ["Through it", p.throughNode ? "yes, this connection drops" : "no"], ...refusalText(p.refusal)],
          typed: (p) => p.node,
          typedOption: "--confirm-name",
          run: (transport, connection) => runNodePower(transport, { connection, ...options, confirm: textOption(ctx, "confirm-name") }),
          done: ({ plan }) => `${done} ${plan.node}. SetupVibe does not wait for it${plan.throughNode ? ", and this connection drops with it" : ""}: see its state with proxmox nodes.`,
        });
      }),
    })),
  };
}

function nodeCommands(deps: ProxmoxDeps & ConsoleDeps): Command[] {
  const bin = `${manifest.bin} proxmox node`;
  return [
    readCommand(deps, {
      name: "show",
      description: "Version, kernel, processor, memory, disk, uptime, pending restart, subscription and repositories of a node.",
      longDescription: "The restart is pending when a kernel newer than the running one is installed. A kernel pinned on purpose also shows as pending, because the API does not tell it.",
      arguments: [NODE_ARGUMENT],
      examples: [`${bin} show pve1`, `${bin} show pve1 --json`],
    }, async (transport, connection, ctx) => {
      const node = await readNode(transport, ctx.args[0]!);
      return { data: { connection, node }, text: nodeText(node) };
    }),
    nodeServiceCommand(deps),
    nodeUpdateCommand(deps),
    nodeDnsCommand(deps),
    nodeTimeCommand(deps),
    {
      name: "certificate",
      description: "TLS certificates of a node.",
      subcommands: [readCommand(deps, {
        name: "list",
        description: "Certificates with issuer, names, end, days left and state.",
        arguments: [NODE_ARGUMENT],
        examples: [`${bin} certificate list pve1`, `${bin} certificate list pve1 --json`],
      }, async (transport, connection, ctx) => {
        const certificates = await listNodeCertificates(transport, ctx.args[0]!, deps.now?.());
        const rows = certificates.map((c) => [c.file, c.state, String(c.daysLeft ?? "-"), timeText(c.notAfter), c.issuer ?? "-", c.names.join(", ") || "-"]);
        return { data: { connection, node: ctx.args[0]!, certificates }, text: [table(["FILE", "STATE", "DAYS", "END (UTC)", "ISSUER", "NAMES"], rows), ...certificateWarnings(certificates)].join("\n") };
      })],
    },
    readCommand(deps, {
      name: "log",
      description: "Last lines of the system log of a node, with the secrets masked.",
      longDescription: "Proxmox asks for the privilege Sys.Syslog. With --service and no --since, only the last 5000 lines are searched.",
      arguments: [NODE_ARGUMENT],
      options: [linesOption("log"), SINCE_OPTION, { name: "--service", description: "Show only the lines of this service.", argument: { name: "service" } }],
      examples: [`${bin} log pve1 --lines 50`, `${bin} log pve1 --since 1h --service pveproxy --json`],
    }, async (transport, connection, ctx) => {
      const log = await readNodeLog(transport, ctx.args[0]!, { lines: textOption(ctx, "lines"), since: textOption(ctx, "since"), service: textOption(ctx, "service") }, deps.now?.());
      return { data: { connection, node: ctx.args[0]!, log }, text: [log.lines.join("\n") || "No line to show.", ...(log.note ? [`! ${log.note}`] : [])].join("\n") };
    }),
    nodeTaskCommand(deps),
    nodePowerCommand(deps),
    nodeGuestsCommand(deps),
    nodeConsoleCommand(deps),
  ];
}

/* ----------------------------------------------------------------- Metrics */

const metricText = (value: number, unit: MetricUnit): string => {
  if (unit === "ratio") return percent(value);
  if (unit === "count") return value.toFixed(2);
  return `${formatBytes(Math.round(value))}${unit === "bytes" ? "" : "/s"}`;
};
const perDayText = (value: number, unit: MetricUnit) => `${value < 0 ? "-" : "+"}${metricText(Math.abs(value), unit)} a day`;

const TREND_SYMBOLS: Record<MetricTrend["direction"], string> = { rising: "↑", falling: "↓", stable: "→", unknown: "?" };
const trendText = ({ direction, perDay }: MetricTrend, unit: MetricUnit) =>
  `${TREND_SYMBOLS[direction]} ${direction === "unknown" ? "trend not known" : direction}${perDay === null || direction === "stable" ? "" : `, ${perDayText(perDay, unit)}`}`;

const CHART_BLOCKS = "▁▂▃▄▅▆▇█";
/** One block for each point, up to the highest one; a gap is a space. */
function chart(values: Array<number | null>): string {
  const peak = Math.max(...values.map((v) => v ?? 0));
  return values.map((v) => (v === null ? " " : CHART_BLOCKS[peak ? Math.min(7, Math.floor((v / peak) * 8)) : 0])).join("");
}
/** Horizontal bar of a fraction of 0 to 1. */
const bar = (fraction: number, width = 20) => "█".repeat(Math.max(1, Math.round(Math.min(1, fraction) * width)));

function seriesLines({ metric, unit, total, values, summary: s, reason, trend }: MetricSeries): string[] {
  if (!s) return [color.strong(metric), `  ${reason}`];
  const value = (name: "min" | "average" | "max" | "last") => `${metricText(s[name], unit)}${s.percent ? ` (${s.percent[name]}%)` : ""}`;
  const parts = [
    `min ${value("min")}`, `average ${value("average")}`, `max ${value("max")} at ${timeText(s.maxAt)}`, `last ${value("last")}`,
    ...(total === null ? [] : [`total ${metricText(total, unit)}`]),
    ...(s.transferredBytes === null ? [] : [`${formatBytes(s.transferredBytes)} in the period`]),
    ...(s.coveragePercent < 100 ? [`data in ${s.coveragePercent}% of the period`] : []),
  ];
  return [`${color.strong(metric)}  ${trendText(trend, unit)}`, `  |${chart(values)}|`, `  ${parts.join(", ")}`];
}

function historyText({ target: t, timeframe, cf, times, stepSeconds, series, warnings }: MetricHistory): string {
  const name = t.kind === "node" ? `Node ${t.name}` : t.kind === "guest" ? `${t.type === "vm" ? "VM" : "Container"} ${t.vmid} ${t.name || "no name"} on ${t.node}, ${t.status}` : `Storage ${t.name} on ${t.node}`;
  const period = times.length ? `, from ${timeText(times[0]!)} to ${timeText(times.at(-1)!)} UTC` : "";
  return [
    `${name}: last ${timeframe}, ${cf === "max" ? "maximums" : "averages"}${stepSeconds === null ? "" : ` of ${formatDuration(stepSeconds)}`}${period}`,
    ...series.flatMap(seriesLines),
    ...warnings.map((w) => `! ${w}`),
  ].join("\n");
}

function topText({ metric, unit, by, timeframe, consumers, warnings }: TopConsumers): string {
  const highest = consumers[0]?.[by] ?? 0;
  const value = (amount: number, share: number | undefined) => `${metricText(amount, unit)}${share === undefined ? "" : ` (${share}%)`}`;
  return [
    `${metric}, last ${timeframe}, by the ${by === "max" ? "maximum" : "average"}`,
    consumers.length
      ? table(["VMID", "NAME", "TYPE", "NODE", "CORES", "AVERAGE", "MAX", "USE"], consumers.map((c) => [String(c.vmid), c.name || "-", c.type, c.node, String(c.cores ?? "-"), value(c.average, c.percent?.average), value(c.max, c.percent?.max), highest ? bar(c[by] / highest) : "-"]))
      : "No guest has data in the period.",
    ...warnings.map((w) => `! ${w}`),
  ].join("\n");
}

/** Days left from which a storage asks for attention. */
const FULL_SOON_DAYS = 30;

function forecastStateText(s: StorageForecast, threshold: number): string {
  if (s.reached) return color.error(`! already at ${threshold}%${s.state === "filling" ? " and growing" : `, ${s.state === "insufficient" ? "not enough history" : s.state}`}`);
  if (s.state === "stable") return "→ stable";
  if (s.state === "shrinking") return "↓ shrinking";
  if (s.state === "insufficient") return "? not enough history";
  if (s.daysLeft === null) return "↑ more than ten years";
  const days = s.daysLeft < 10 ? s.daysLeft : Math.round(s.daysLeft);
  const text = `${days} ${days === 1 ? "day" : "days"} to ${threshold}%, about ${s.reachesAt!.slice(0, 10)}`;
  return s.daysLeft <= FULL_SOON_DAYS ? color.warn(`! ${text}`) : `↑ ${text}`;
}

const timeframeOption = (fallback: string): OptionDefinition => ({ name: "--timeframe", description: `Period of the history (default ${fallback}).`, argument: { name: "period", values: METRIC_TIMEFRAMES } });
const historyOptions = (metrics: MetricName[]): OptionDefinition[] => [
  timeframeOption("day"),
  { name: "--cf", description: "Whether each point is the average or the maximum of its time (default average).", argument: { name: "kind", values: METRIC_CONSOLIDATIONS } },
  { name: "--metric", description: "Show only this metric; repeat it for more.", argument: { name: "metric", values: metrics }, repeatable: true },
  { name: "--points", description: `Points of each metric at most, 1 to ${METRIC_POINTS_MAX} (default ${METRIC_POINTS}, or the width of the terminal in the text).`, argument: { name: "count" } },
];

/** Options of a history. In the text, each point is one column of the terminal. */
function historyRequest(ctx: Context): HistoryRequest {
  const points = textOption(ctx, "points");
  const width = Math.min(METRIC_POINTS_MAX, Math.max(10, (process.stdout.columns || 80) - 4));
  const fits = points === undefined ? width : /^\d+$/.test(points) && Number(points) <= METRIC_POINTS_MAX ? Math.min(width, Number(points)) : points;
  return { timeframe: textOption(ctx, "timeframe"), cf: textOption(ctx, "cf"), metrics: textOption(ctx, "metric")?.split("\n"), points: ctx.json ? points : fits };
}

function metricsCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox metrics`;
  const history = (connection: string, metrics: MetricHistory): Result => ({ data: { connection, metrics }, text: () => historyText(metrics) });
  return {
    name: "metrics",
    description: "History of use of a node, a guest or a storage, the guests that use the most and when each storage fills.",
    longDescription: "It only reads what Proxmox already keeps. A stretch without data, such as while a guest was off, is a gap and does not count as zero.",
    subcommands: [
      readCommand(deps, {
        name: "node",
        description: "Processor, disk wait, load, memory, swap, root disk and network of a node along the period.",
        arguments: [NODE_ARGUMENT],
        options: historyOptions(NODE_METRICS),
        examples: [`${bin} node pve1`, `${bin} node pve1 --timeframe week --metric cpu --metric memory`, `${bin} node pve1 --timeframe day --points 30 --json`],
      }, async (transport, connection, ctx) => history(connection, await readNodeMetrics(transport, ctx.args[0]!, historyRequest(ctx)))),
      readCommand(deps, {
        name: "guest",
        description: "Processor, memory, network and disk of a VM or container along the period.",
        longDescription: "The processor is a fraction of the cores of the guest. The use of the root disk is only measured in a container.",
        arguments: [VMID_ARGUMENT],
        options: historyOptions(GUEST_METRICS),
        examples: [`${bin} guest 100 --timeframe hour`, `${bin} guest 101 --cf max --json`],
      }, async (transport, connection, ctx) => history(connection, await readGuestMetrics(transport, connection, vmidOf(ctx), historyRequest(ctx)))),
      readCommand(deps, {
        name: "storage",
        description: "Used space and size of a storage along the period.",
        arguments: [{ name: "storage", description: "Name of the storage.", required: true }],
        options: [{ name: "--node", description: "Node to read it from; needed when each node has its own storage with this name.", argument: { name: "node" } }, ...historyOptions(STORAGE_METRICS)],
        examples: [`${bin} storage local-lvm --node pve1 --timeframe week`, `${bin} storage nas --timeframe year --json`],
      }, async (transport, connection, ctx) => history(connection, await readStorageMetrics(transport, ctx.args[0]!, { node: textOption(ctx, "node"), ...historyRequest(ctx) }))),
      readCommand(deps, {
        name: "top",
        description: "Guests that used the most processor, memory, network or disk in the period.",
        longDescription: "The processor is a fraction of the cores of each guest. Network is what came in and went out, and disk-io what was read and written.",
        options: [
          { name: "--metric", description: "What to compare (default cpu).", argument: { name: "metric", values: TOP_METRICS } },
          { name: "--by", description: "Order by the average or by the highest point of the period (default average).", argument: { name: "order", values: METRIC_CONSOLIDATIONS } },
          NODE_OPTION,
          { name: "--limit", description: `How many to show, 1 to ${TOP_LIMIT_MAX} (default ${TOP_LIMIT}).`, argument: { name: "count" } },
          timeframeOption("day"),
        ],
        examples: [`${bin} top`, `${bin} top --metric network --by max --timeframe week`, `${bin} top --metric memory --node pve1 --limit 5 --json`],
      }, async (transport, connection, ctx) => {
        const top = await topConsumers(transport, { metric: textOption(ctx, "metric"), by: textOption(ctx, "by"), node: textOption(ctx, "node"), limit: textOption(ctx, "limit"), timeframe: textOption(ctx, "timeframe") });
        return { data: { connection, top }, text: topText(top) };
      }),
      readCommand(deps, {
        name: "forecast",
        description: "Estimate of the days until each storage fills, the first one to fill on top.",
        longDescription: "The estimate is a straight line over the history, and it may be wrong. It needs a week of data, so the periods hour and day never have one.",
        options: [
          { name: "--storage", description: "Show only this storage.", argument: { name: "storage" } },
          NODE_OPTION,
          { name: "--threshold", description: `Percentage of the size that counts as full, 1 to 100 (default ${FORECAST_THRESHOLD}).`, argument: { name: "percent" } },
          timeframeOption("month"),
        ],
        examples: [`${bin} forecast`, `${bin} forecast --threshold 90 --node pve1`, `${bin} forecast --storage nas --timeframe year --json`],
      }, async (transport, connection, ctx) => {
        const forecast = await forecastStorage(transport, { storage: textOption(ctx, "storage"), node: textOption(ctx, "node"), threshold: textOption(ctx, "threshold"), timeframe: textOption(ctx, "timeframe") }, deps.now?.());
        const rows = forecast.storages.map((s) => [s.storage, s.node, `${usageText(s.usedBytes, s.totalBytes)} (${s.usedPercent}%)`, s.perDayBytes === null ? "-" : perDayText(s.perDayBytes, "bytes"), forecastStateText(s, forecast.threshold)]);
        return {
          data: { connection, forecast },
          text: [rows.length ? table(["STORAGE", "NODE", "USE", "GROWTH", "FORECAST"], rows) : "No storage to forecast.", forecast.note, ...forecast.warnings.map((w) => `! ${w}`)].join("\n"),
        };
      }),
    ],
  };
}

/** Builds the command tree; tests pass a fake server, clock, database and terminal. */
export function createProxmoxCommand(deps: ProxmoxDeps & ConsoleDeps = {}): Command {
  const bin = `${manifest.bin} proxmox`;
  return {
    name: "proxmox",
    description: "Nodes, VMs, containers, snapshots, backups, images and storage of Proxmox VE servers, with creation, power actions, resources, clone, migration and removal.",
    longDescription: "Each server is a connection: through its API with a token, or through pvesh when SetupVibe runs on the node. With more than one connection, choose it with --connection.",
    subcommands: [
      connectionCommand(deps),
      readCommand(deps, {
        name: "nodes",
        description: "Nodes with state, CPU, memory, root disk and uptime.",
        examples: [`${bin} nodes`, `${bin} nodes --connection home --json`],
      }, async (transport, connection) => {
        const nodes = await listNodes(transport);
        return {
          data: { connection, nodes },
          text: table(["NODE", "STATUS", "CPU", "MEMORY", "DISK", "UPTIME"], nodes.map((n) => [n.name, n.status, cpuText(n.cpu, n.cores), usageText(n.memUsedBytes, n.memTotalBytes), usageText(n.diskUsedBytes, n.diskTotalBytes), uptimeText(n.uptimeSeconds)])),
        };
      }),
      {
        name: "node",
        description: "State, services, updates, DNS, time, certificates, log, tasks, power and shell of a node.",
        subcommands: nodeCommands(deps),
      },
      readCommand(deps, {
        name: "guests",
        description: "VMs and containers with node, state, CPU, memory, disk and uptime.",
        options: [
          NODE_OPTION,
          { name: "--type", description: "Show only VMs or only containers.", argument: { name: "type", values: GUEST_TYPES } },
          { name: "--status", description: "Show only guests in this state.", argument: { name: "status", values: GUEST_STATUSES } },
          { name: "--tag", description: "Show only guests with this tag.", argument: { name: "tag" } },
        ],
        examples: [`${bin} guests`, `${bin} guests --type lxc --status stopped`, `${bin} guests --tag web`, `${bin} guests --node pve1 --json`],
      }, async (transport, connection, ctx) => {
        const filter: GuestFilter = { node: textOption(ctx, "node"), type: choice(ctx, "type", GUEST_TYPES), status: choice(ctx, "status", GUEST_STATUSES), tag: textOption(ctx, "tag") };
        // Spec 0121: the VM where SetupVibe runs comes marked, recognised by the MAC of its cards.
        const guests = await markThisMachine(transport, await listGuests(transport, filter));
        return {
          data: { connection, guests },
          text: table(["VMID", "NAME", "TYPE", "NODE", "STATUS", "CPU", "MEMORY", "DISK", "UPTIME", "TAGS"], guests.map((g) => [
            String(g.vmid), g.thisMachine ? `${g.name || "-"} (this machine)` : g.name || "-", g.template ? `${g.type} template` : g.type, g.node, g.status, cpuText(g.cpu, g.cores),
            // Proxmox does not measure the use inside the disk of a VM: only the size is real there.
            usageText(g.memUsedBytes, g.memTotalBytes), g.type === "vm" ? bytes(g.diskTotalBytes) : usageText(g.diskUsedBytes, g.diskTotalBytes), uptimeText(g.uptimeSeconds), g.tags.join(",") || "-",
          ])),
        };
      }),
      {
        name: "guest",
        description: "Show, open the console of, change, clone, migrate or remove a VM or container, its disks, media, boot order, network cards and cloud-init, or change its power state.",
        subcommands: [
          readCommand(deps, {
            name: "show",
            description: "State, node, cores, memory, disks, networks, system and uptime of a VM or container.",
            arguments: [VMID_ARGUMENT],
            examples: [`${bin} guest show 100`, `${bin} guest show 100 --json`],
          }, async (transport, connection, ctx) => {
            const found = await getGuest(transport, connection, vmidOf(ctx));
            const mine = matchOf({ ...Object.fromEntries(found.networks.map((n) => [n.id, `virtio=${n.mac ?? ""}`])) });
            const guest = { ...found, thisMachine: Boolean(mine) && found.status === "running", mac: mine };
            return { data: { connection, guest }, text: guest.thisMachine ? `${guestText(found)}\n! This is this machine: SetupVibe runs here (card ${mine}).` : guestText(found) };
          }),
          guestConsoleCommand(deps),
          ...(Object.keys(ACTION_TEXT) as GuestAction[]).map((action) => actionCommand(deps, action)),
          guestSetCommand(deps),
          guestResizeCommand(deps),
          guestDiskCommand(deps),
          guestMediaCommand(deps),
          guestBootCommand(deps),
          guestNicCommand(deps),
          guestCloudInitCommand(deps),
          cloneCommand(deps),
          migrateCommand(deps),
          guestRemoveCommand(deps),
        ],
      },
      vmCommand(deps),
      ctCommand(deps),
      snapshotCommand(deps),
      backupCommand(deps),
      {
        name: "image",
        description: "List, upload, download or remove the ISOs, disk images and container templates of the storage, or make a VM template from a disk image.",
        subcommands: [
          readCommand(deps, {
            name: "list",
            description: "ISOs, disk images and container templates with volume, kind, storage, node and size.",
            options: [
              { name: "--kind", description: "Show only ISOs, only container templates or only disk images.", argument: { name: "kind", values: ALL_IMAGE_KINDS } },
              { name: "--storage", description: "Read only this storage.", argument: { name: "storage" } },
              { name: "--node", description: "Show only what this node can use.", argument: { name: "node" } },
            ],
            examples: [`${bin} image list`, `${bin} image list --kind template --node pve1`, `${bin} image list --storage local --json`],
          }, async (transport, connection, ctx) => {
            const images = await listImages(transport, { kind: choice(ctx, "kind", ALL_IMAGE_KINDS), kinds: ALL_IMAGE_KINDS, storage: textOption(ctx, "storage"), node: textOption(ctx, "node") });
            return {
              data: { connection, images },
              text: images.length
                ? table(["VOLUME", "KIND", "STORAGE", "NODE", "SIZE"], images.map((i) => [i.volume, i.format ? `${i.kind} (${i.format})` : i.kind, i.storage, i.node, bytes(i.sizeBytes)]))
                : "No ISO or container template found, nor a disk image. Download one with `proxmox image download`, or send a file of this machine with `proxmox image upload`.",
            };
          }),
          imageTargetsCommand(deps),
          imageCatalogCommand(deps),
          imageDownloadCommand(deps),
          imageUploadCommand(deps),
          imageTemplateCommand(deps),
          imageRemoveCommand(deps),
        ],
      },
      snippetCommand(deps),
      readCommand(deps, {
        name: "bridges",
        description: "Network bridges of the nodes with state, address and comment.",
        options: [NODE_OPTION],
        examples: [`${bin} bridges`, `${bin} bridges --node pve1 --json`],
      }, async (transport, connection, ctx) => {
        const node = textOption(ctx, "node");
        const { bridges, offlineNodes } = await listBridges(transport, { node });
        const text = bridges.length
          ? table(["NAME", "NODE", "ACTIVE", "ADDRESS", "COMMENT"], bridges.map((b) => [b.name, b.node, b.active ? "yes" : "no", b.address ?? "-", b.comment?.replace(/\s+/g, " ") ?? "-"]))
          : node === undefined ? "No node has a bridge." : `Node ${node} has no bridge.`;
        return { data: { connection, bridges, offlineNodes }, text: offlineNodes.length ? `${text}\n! Offline, not read: ${offlineNodes.join(", ")}.` : text };
      }),
      networkCommand(deps),
      storageCommand(deps),
      diskCommand(deps),
      metricsCommand(deps),
      accessCommand(deps),
      firewallCommand(deps),
      clusterCommand(deps),
      haCommand(deps),
      poolCommand(deps),
      tagCommand(deps),
      bulkCommand(deps),
    ],
  };
}

export const proxmoxCommand: Command = createProxmoxCommand();
