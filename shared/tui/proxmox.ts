/**
 * Proxmox screen (specs 0090, FR-015, 0091, FR-010, 0092, FR-009, 0093, FR-010, 0094,
 * FR-010, 0095, FR-010, 0096, FR-010, 0097, FR-008, 0098, FR-007,
 * 0099, FR-007, 0100, FR-006, 0101, FR-008, 0102, FR-007, and 0107, FR-008), in the editions with the `proxmox` capability.
 *
 *   notice, filter field or what asks for attention
 *   ┌ Summary ───────────────────┐ ┌ c · Servers · 1 ──┐
 *   │ VMs ━━━━ 1/5  Containers … │ │ ▌ home ✓ connected│
 *   │ pve1 CPU ━━ 24% RAM ━━ 63% │ │   https://…:8006  │
 *   └────────────────────────────┘ └───────────────────┘
 *   ┌ g · Guests · 7/7 ┐ ┌ Details · web-01 ──────────────┐
 *   │ pve1 · 2/4       │ │ [s] Shut down  [R] Reboot …    │
 *   │ ▌ web-01 ● on    │ │ State   ● running              │
 *   │                  │ └────────────────────────────────┘
 *   │                  │ ┌ p · Snapshots · 2 ─────────────┐
 *   │                  │ │ ▌ before-upgrade  with memory  │
 *   └──────────────────┘ └────────────────────────────────┘
 *
 * From 130 columns the storage leaves the summary for a panel of its own. The
 * snapshots of the selected guest sit under its detail when the terminal is
 * tall, and take the place of the detail, on `p`, when it is short. The backups
 * of the guest, on `o`, sit under the snapshots in the tallest terminals and
 * share their place in the others. Tab moves between guests, snapshots, backups
 * and servers; the detail panel follows the selection
 * and becomes the plan, the progress and the result of an action. The key of
 * an action shows its plan (the `--dry-run` of the command) and the same key
 * runs it; what deletes data or cuts the power (force stop, going back to a
 * snapshot, a restore over a guest and the removals) asks for the vmid, the
 * name or the volume instead. A new snapshot, a clone, a backup, a restore and
 * a migration start in a form.
 *
 * The backup jobs belong to the server and not to a guest: on `h` their panel
 * takes the place of the guests, with the detail of the selected job beside it
 * or, below `JOBS_SPLIT` columns, inside its own row. What the edition of a job or
 * of a backup did not change is not sent.
 *
 * A new VM or container, on `M`, starts in the choice between the two and goes on to a
 * form with what the chosen node offers. The resources of a guest, on `i`, and its disk, on
 * `r`, open with what it has now, read at that moment. When one of these is refused or
 * fails, Enter goes back to the form as it was filled.
 *
 * The images of the server (ISOs and container templates) have a panel in the
 * same place, on `y`, where one is downloaded or deleted. The disks of a guest,
 * on `b`, and its network cards, on `w`, start in the choice of what to do.
 * The media of the CD drive of a VM is on `t` and its boot order on `U`. A
 * backup job runs now on `r`, one node after the other.
 *
 * The cloud-init of a VM, on `,` (no letter was left), takes the place of the
 * guests: the actions that fit its state, with the fields beside them or, below
 * `JOBS_SPLIT` columns, under them. The configuration that Proxmox generates
 * takes the whole width, one part at a time.
 *
 * The console of the selected guest is on `.`, and the shell of a node on the same
 * key with the focus on the servers: the detail panel gives a notice with the key
 * that leaves the session, Enter gives the terminal to it, and at the end the
 * screen comes back with the same selection.
 *
 * The network of a node, on `;`, takes the place of the guests too: its interfaces by
 * type and, beside them, the selected one over what waits to be applied. On Tab
 * the difference takes the whole column or, below `JOBS_SPLIT` columns, the whole
 * width. What may leave the node out of reach asks for the name of the node.
 *
 * The storages that the server defines, on `=`, take the place of the guests as the images do, with the detail beside
 * them or, below `JOBS_SPLIT` columns, under the selected one. A password typed in
 * the form lives only until the change is sent, fails or is given up: it goes to
 * the input of the command and to nothing that is drawn. Turning a storage off
 * under running machines asks for its name.
 *
 * The access of the server, on `-`, takes the same place: users, groups, roles,
 * tokens and permissions, one list at a time, which ← and → change. Only the
 * open list is read. Of a user or of a token, `p` shows what Proxmox works out
 * that it can do, on every path or on one, and changes nothing. The secret of a new token is in the result of its command
 * and nowhere else: it goes when the result closes. What may take the access of
 * the connection away asks for the name of the connection.
 *
 * The cluster of the server, on `]`, takes the same place under its quorum and votes: nodes, high availability,
 * groups and options, one list at a time. What only `root@pam` itself does, and
 * the entry in another cluster on any connection, shows the `pvecm` command to run on
 * the node in the place of the confirmation. No field takes a password.
 *
 * Among the images, `e` sends a file of this machine by its path, with the bytes that went on a meter and `x` to
 * give it up, and `t` makes a template from a disk image. The files of cloud-init of the server, on `\`, take the
 * same place as the cluster. Their content always comes masked, only on a local connection, and there is no key to
 * see it whole: by token the detail has the path on the node. What replaces or deletes a file asks for its name.
 *
 * The physical disks of the nodes and the pools over them, on `'`, take the same place as the cluster: the arrows
 * change between the two lists, and the pools are summed up over the disks. Where the path of a disk is, its model,
 * serial number and size are too, and every write takes the serial number along. A disk of the system has no
 * action. A wipe asks for the path, typed, and by token only shows the command to run on the node.
 *
 * One node, on ```, takes the same place as the disks, with its summary, services, updates, network and time,
 * certificates, log and tasks: `proxmox-node-panel.ts` reads and draws them, and this file has the plan of its
 * actions. An essential service and the loss of the quorum take one more choice, on Tab, and the power asks for the
 * name of the node, typed.
 *
 * Every server is read on its own, on entry, on `u`, after an action and
 * every 15 s while the screen is open. An action goes on when the person
 * leaves the screen, and its progress or result is there on the way back.
 */
import { BoxRenderable, InputRenderable, InputRenderableEvents, ScrollBoxRenderable, StyledText, TextRenderable, bold, fg, t, type TextChunk } from "@opentui/core";
import type { Screen, ScreenContext, ScreenKey } from "../core/tui/screen.ts";
import type { Theme } from "../core/tui/theme.ts";
import type { GuestAction, GuestActionPlan, GuestActionResult } from "../proxmox/actions.ts";
import type { BackupJob as ProxmoxJob, JobGuest, JobNodeBackup, JobRetention, JobRunResult, JobSelection } from "../proxmox/backup-jobs.ts";
import type { BackupCreateResult, ProxmoxBackup } from "../proxmox/backups.ts";
import { CLOUDINIT_DUMP_TYPES, type CloudInitDumpType } from "../proxmox/cloudinit.ts";
import type { CloneResult } from "../proxmox/lifecycle.ts";
import { GUEST_STATUSES, GUEST_TYPES, mediaOf, type GuestStatus, type ProxmoxGuestDetail } from "../proxmox/resources.ts";
import type { GuestSettings } from "../proxmox/guest-config.ts";
import { ALL_IMAGE_KINDS, type AnyImageKind } from "../proxmox/provision.ts";
import type { NetworkInterface, NetworkList, NetworkType, NetworkUse } from "../proxmox/network.ts";
import type { ProxmoxSnapshot } from "../proxmox/snapshots.ts";
import type { EditableStorageType, StorageDefinition, StorageDetail, StorageList, StorageType } from "../proxmox/storage.ts";
import { formatDuration } from "../system/info.ts";
import { formatBytes } from "../tailscale/status.ts";
import { tr, type TextKey } from "./i18n.ts";
import { icon } from "./icons.ts";
import { fit } from "./model.ts";
import {
  backupAbout, backupFailure, backupFields, backupId, editChanges, editFields, editValues, unprotects, BACKUP_KEYS, backupKeyOf, backupRequest, backupTitle, backupTyped, backupValues, checkBackup, checkRestore, isBackupJob, migrateFields, migrateValues, migrationRefusal,
  modeText, restoreFields, restoreRefusal, restoreValues, type BackupJob,
} from "./proxmox-backups.ts";
import {
  changeWords, checkJob, compressWords, guestNames, isScheduleJob, jobFields, jobParts, jobState, jobValues, JOB_KEYS, modeWords, nodeFailure, packed, retentionOf, runSteps, scheduleAbout, scheduleFailure, scheduleKeyOf, scheduleRequest, scheduleText, scheduleTitle,
  scheduleTyped, selectionWords, storageTypeOf, updateOptions, type PlannedChange, type ScheduleJob,
} from "./proxmox-jobs.ts";
import {
  commandText, connectionExists, connectionsOf, connectionState, permissionFixLines, thisMachineTyped, emptyView, failureOf, failureText, guestActions, guestGroups, guestRequest, guestState, osLabel, percentOf, readAccess, readAccessChoices, readAccessMore, readEffective, readBackups, readBridges, readCatalog, readGuest, readImages, readIsos, readJobGuests, readJobs, readNetwork, readNetworkUse, readPlaces, readSnapshots, readStorage, readStorages, readClusterChoices, readClusterList, readClusterState, readJoinInfo, readSnippetChoices, readSnippetContent, readSnippets, readUploadTargets, readDisks, readDiskMore, readPoolMore, readView, readWall, readWallChoices, readWallLog, readWallMore, readWallState, rowKey,
  runProxmox, storageRows, totalsOf, type AccessChoices, type BridgesRead, type CatalogRead, type CommandRequest, type ConnectionView, type ConsoleTarget, type Failure, type GuestFilters, type GuestRow, type JobsRead, type NodePlaces, type SnippetsRead,
} from "./proxmox-data.ts";
import {
  apiOnly, CUT, cutUpload, FILE_KEYS, filesFailure, filesKeyOf, filesNotes, filesPlanLines, filesRequest, filesRequests, filesResult, filesSteps, filesTitle, filesTyped, isFilesJob, kindsOf, snippetId, snippetLines, snippetMatches, snippetParts, snippetPath, snippetState, stoppedTemplate, templateSteps,
  type AnyImage, type FilesJob, type Snippet,
} from "./proxmox-files.ts";
import { checkSnippet, checkTemplate, checkUpload, snippetFields, snippetJob, snippetStorages, templateFields, templateJob, templateValues, uploadFields, uploadJob } from "./proxmox-files-forms.ts";
import type { ImageTemplateResult } from "../proxmox/files.ts";
import type { DiskInfo, DiskPool } from "../proxmox/disks.ts";
import {
  deviceRows, DISK_KEYS, DISK_TABS, diskAdvice, diskId, diskLines, diskMarks, diskMatches, diskParts, disksFailure, disksKeyOf, disksManual, disksNotes, disksPlanLines, disksRequest, disksResult, disksSteps, diskState, disksTitle, disksTyped, disksTypedText, freeText, initRefusal, isDisksJob,
  partitionText, poolFree, poolId, poolLines, poolMade, poolMatches, poolParts, poolRefusal, poolState, smartTable, wearTone, wipeRefusal, type DisksJob, type DisksMore, type DisksRead, type DiskTab,
} from "./proxmox-disks.ts";
import { isNodeJob, NODE_KEYS, nodeChoice, nodeFailure as partFailure, nodeKeyOf, nodeNotes, nodePlanLines, nodeRequest, nodeResult, nodeSteps, nodeTitle, nodeTyped, nodeWaits, type NodeJob } from "./proxmox-node.ts";
import { createHistoryPanel } from "./proxmox-metrics-panel.ts";
import { METRIC_KEYS, type HistoryTarget } from "./proxmox-metrics.ts";
import { createNodePanel } from "./proxmox-node-panel.ts";
import {
  checkTagForm, createGroupsPanel, GROUPS_KEYS, groupsChoice, groupsFailure, groupsKeyOf, groupsNoop, groupsNotes, groupsPartial, groupsPlanLines, groupsRequest, groupsResultLines, groupsSteps, groupsTarget, groupsTitle, groupsTyped, groupsTypedText, groupsWaits, isGroupsJob, parseBulkProgressLine, tagFormFields,
  type BulkProgressEntry, type GroupsJob,
} from "./proxmox-groups.ts";
import { checkPool, poolFields, poolJob, poolValues, removalFields, removalJob, removalValues, type PoolForm } from "./proxmox-disks-forms.ts";
import {
  checkCreate, checkResize, checkSettings, createDefaults, createFields, creationRefusal, isProvisionJob, kindFields, noTemplate, PROVISION_KEYS, provisionAbout, provisionFailure, provisionKeyOf, provisionLines, provisionRequest, provisionResult, provisionTitle,
  resizeFields, resizeRefusal, resizeSize, settingsFields, settingsOptions, settingsReadRequest, settingsValues, type CreateKind, type Line, type ProvisionJob,
} from "./proxmox-create.ts";
import {
  checkCloud, cloudAbout, CLOUD_ACTIONS, CLOUD_KEY, cloudActions, cloudChange, cloudFailure, cloudFields, cloudLines, cloudNotices, cloudPlanLines, cloudRefusal, cloudRequest, cloudResult, cloudSummary, cloudTitle, cloudValues, driveFields, driveStorages, dumpRequest,
  isCloudJob, noDriveStorage, type CloudAction, type CloudJob,
} from "./proxmox-cloudinit.ts";
import { CONSOLE_KEY, consoleSummary, consoleTitle, endLine, readNotice, runSession, type ConsoleTalk } from "./proxmox-console.ts";
import {
  accessAbout, accessChangeRefusal, accessFailure, accessHasEffective, accessHasMore, accessId, ACCESS_KEYS, accessKeyOf, accessLines, accessMade, accessMarks, accessMatches, accessMoreLines, accessName, accessNoop, accessParts, accessPlanLines, accessRemoval, accessRemovalRefusal, accessRequest,
  accessResult, accessState, accessSteps, ACCESS_TABS, accessTitle, accessTyped, carriesSecret, effectiveLines, isAccessJob, type AccessItem, type AccessJob, type AccessMore, type AccessOutcome, type AccessPlanData, type AccessRead, type AccessTab,
} from "./proxmox-access.ts";
import {
  accessPaths, checkEffective, checkGrant, checkGroup, checkPropagate, checkRole, checkToken, checkUser, effectiveFields, GRANT_VALUES, grantFields, grantJob, groupFields, groupJob, groupValues, propagateFields, propagateJob, roleFields, roleJob, roleValues, tokenFields, takesUserPassword, tokenJob, tokenValues, userFields, userJob, userValues,
} from "./proxmox-access-forms.ts";
import type { EffectivePermissions } from "../proxmox/access.ts";
import type { FirewallRule, FirewallScope, RuleScope } from "../proxmox/firewall.ts";
import {
  CLUSTER, isStaleFailure, isWallJob, managementScope, offersManagement, ruleColumns, ruleMove, ruleName, ruleSwitch, sameRule, scopeId, scopeName, wallAbout, wallChangeRefusal, wallFailure, wallHasMore, wallId, wallItemState, wallKeyOf, WALL_KEYS, wallLines, wallMade, wallMarks, wallMatches, wallMoreLines, wallName, wallNotices,
  wallOptions, wallParts, wallPlanLines, wallRefusal, wallRemoval, wallRequest, wallRequests, wallResult, wallStateParts, wallSteps, wallSwitch, wallTabs, wallTitle, wallTyped, wallTypedText, type WallItem, type WallJob, type WallMore, type WallRead, type WallState, type WallTab,
} from "./proxmox-firewall.ts";
import {
  checkEntry, checkEntryRemoval, checkName, checkOptions, checkRule, entryFields, entryJob, entryRemoveFields, entryRemoveJob, managementValues, nameFields, nameJob, nameValues, optionFields, optionsJob, optionValues, ruleFields, ruleJob, ruleValues,
} from "./proxmox-firewall-forms.ts";
import { clusterOptionDefault, joinCommand, type ClusterOptionName, type ClusterStatus, type HaGroup, type HaResource, type JoinInfo } from "../proxmox/cluster.ts";
import {
  clusterFailure, clusterId, clusterItemState, clusterKeyOf, CLUSTER_KEYS, clusterLines, clusterMade, clusterManual, clusterMarks, clusterMatches, clusterName, clusterNotes, clusterParts, clusterPlanLines, clusterRemoval, clusterRequest, clusterResult, clusterSteps, clusterTabs, clusterTitle, clusterTyped,
  isClusterJob, joinLines, machineName, managerParts, namedJob, nodeRead, nodeRemovalRefusal, quorumLook, refusedCluster, resourceJob, type ClusterItem, type ClusterJob, type ClusterRead, type ClusterTab,
} from "./proxmox-cluster.ts";
import {
  checkCreateCluster, checkGroup as checkHaGroup, checkJoin, checkOptions as checkClusterOptions, checkResource, createClusterJob, createFields as createClusterFields, groupFields as haGroupFields, groupFormJob, groupValues as haGroupValues, joinFields, joinJob, moveFields as haMoveFields, optionFields as clusterOptionFields,
  optionsJob as clusterOptionsJob, optionValues as clusterOptionValues, resourceFields, resourceFormJob, resourceValues, targetsOf,
} from "./proxmox-cluster-forms.ts";
import { proxmoxServerDialog, type NewServer, type ServerField, type ServerRefusal } from "./proxmox-dialog.ts";
import {
  checkChoice, checkDisk, checkDownload, checkNic, choiceFields, diskDefaults, diskFields, diskOptions, diskRemoval, diskRemoveFields, downloadFields, downloadName, downloadOptions, HARDWARE_KEYS, hardwareAbout, hardwareFailure, hardwareKeyOf, hardwareLines, hardwareRefusal,
  hardwareRequest, hardwareResult, hardwareTitle, hardwareTyped, imageId, isHardwareJob, nicFields, nicOptions, nicValues, noCatalog, sortedImages, type HardwareJob,
} from "./proxmox-hardware.ts";
import { proxmoxForm, type FormField, type FormProblem, type FormValues } from "./proxmox-form.ts";
import {
  changeRefusal, checkNetwork, diffLines, interfaceLines, interfaceMarks, interfaceParts, interfaceState, isNetworkJob, isPendingJob, networkAbout, networkChanges, networkCreateOptions, networkFailure, networkFields, networkKeyOf, networkKindFields, networkLines, networkName, networkNoop,
  networkRequest, networkResult, networkSteps, networkTitle, networkTyped, networkValues, NETWORK_KEYS, nodeRows, nodeState, removalRefusal, TYPE_ORDER, typeWord, useLines, type NetworkJob, type NetworkOutcome, type NetworkPlanData,
} from "./proxmox-network.ts";
import {
  checkStorage, checkStorageKind, definitionLines, isStorageJob, storageAbout, storageChangeRefusal, storageChanges, storageCreateOptions, storageFailure, storageFields, storageKeyOf, storageKindFields, storageLines, storageMarks, storageParts, storageRemovalRefusal, storageRequest,
  storageResult, storageState, storageSteps, storageTitle, storageTyped, storageTypesOf, storageUse, storageUseLines, storageValues, STORAGE_KEYS, typeWord as storageTypeWord, type StorageJob, type StoragePlanData,
} from "./proxmox-storage.ts";
import {
  bootChange, bootFields, bootValues, cdDrives, checkBoot, checkMedia, checkMove, isMediaJob, mediaAbout, mediaFailure, mediaFields, mediaKeyOf, mediaLines, mediaOptions, mediaRefusal, mediaRequest, mediaResult, mediaTitle, mediaValues, MEDIA_KEYS, moveFields, moveOptions,
  noIso, orderText, sameMedia, type MediaJob,
} from "./proxmox-media.ts";
import {
  aboutText, checkClone, checkSnapshot, cloneFields, cloneValues, LIFECYCLE_KEYS, lifecycleFailure, lifecycleKey, lifecycleRequest, lifecycleTitle, lifecycleTyped, snapshotFields, type LifecycleJob,
} from "./proxmox-lifecycle.ts";
import { meter } from "./style.ts";
import { clean, type Tone } from "./virtual-details.ts";

/** Seconds between two reads while the screen is open. */
const REFRESH_SECONDS = 15;
/** Pause before reading the detail, so running through the list does not ask for every guest on the way. */
const DETAIL_DELAY_MS = 120;
/** From this width the storage has its own panel. */
const WIDE = 130;

/** Height of the lower panels from which the snapshots or the backups fit under the detail, and the rows the detail keeps. */
const TALL = 23;
const DETAIL_ROWS = 15;
/** Least rows of the snapshots and of the backups. */
const PANEL_ROWS = 8;
/** Pause between two reads of the same backups or images: a storage with many of them takes long to list. */
const BACKUPS_MS = 60_000;
/** From this width the backup jobs and the images have the detail beside them. */
const JOBS_SPLIT = 110;
/** Column of the labels of a cloud-init that has files of its own, which are longer. */
const FILE_COLUMN = 17;
/** Height of the servers and the summary over the jobs and the images in a short terminal. */
const JOBS_TOP = 6;

/** Key of each power action; `x` also removes a server when the servers have the focus. */
const ACTION_KEYS: Record<GuestAction, string> = { start: "S", shutdown: "s", reboot: "R", suspend: "z", resume: "v", stop: "x" };

type Job = { kind: "guest"; action: GuestAction; row: GuestRow } | { kind: "test" | "remove"; name: string } | LifecycleJob | BackupJob | ScheduleJob | ProvisionJob | HardwareJob | MediaJob | CloudJob | NetworkJob | StorageJob | AccessJob | WallJob | ClusterJob | FilesJob | DisksJob | NodeJob | GroupsJob;
/** What the screen reads of the plan of any action. */
type Plan = Pick<GuestActionPlan, "node" | "status" | "method" | "path" | "connection"> & NetworkPlanData & StoragePlanData & {
  noop?: boolean;
  method: string;
  warning?: string | null;
  description?: string | null;
  vmstate?: boolean;
  newid?: number;
  target?: string;
  storage?: string | null;
  disks?: Array<{ id: string; source: string; sizeBytes: number | null }>;
  vmid?: number | null;
  mode?: string;
  compress?: string | null;
  notes?: string | null;
  protected?: boolean;
  replaces?: { vmid: number; name: string; status: GuestStatus } | null;
  unique?: boolean;
  targetStorage?: string | null;
  localDisks?: Array<{ volid: string; sizeBytes: number | null }> | null;
  needsLocalDisks?: boolean;
  /** Fields that a change of a job or of a backup touches. */
  changes?: PlannedChange[];
  compressNote?: string | null;
  schedule?: string;
  enabled?: boolean;
  selection?: JobSelection;
  guests?: JobGuest[] | null;
  retention?: JobRetention | null;
  notesTemplate?: string | null;
  comment?: string | null;
  job?: ProxmoxJob & { guests?: JobGuest[] };
  params?: Record<string, unknown>;
  /** One backup per node, when a job runs now, and the options of the job that have no field here. */
  runs?: JobNodeBackup[];
  options?: Record<string, unknown>;
  disabled?: boolean;
  offlineNodes?: string[];
  prunes?: boolean;
  /** The image of cloud-init is made again after the change. */
  regenerates?: boolean;
};
/** Result of a change that has no task. */
interface InstantResult { changed: boolean; id?: string; job?: ProxmoxJob | null; backup?: ProxmoxBackup; plan: Plan; log?: string }
/** `console` is the notice of a session and `session` the time it has the terminal. */
type Mode = "browse" | "filter" | "plan" | "type" | "running" | "result" | "console" | "session";
type Outcome = { ok: true; data: unknown } | { ok: false; failure: Failure };

export function createProxmoxScreen(): Screen {
  let ctx: ScreenContext;
  let top: BoxRenderable, body: BoxRenderable, empty: ScrollBoxRenderable;
  let summary: ScrollBoxRenderable, storage: ScrollBoxRenderable, servers: ScrollBoxRenderable, list: ScrollBoxRenderable, right: BoxRenderable, detail: ScrollBoxRenderable, snaps: ScrollBoxRenderable, backs: ScrollBoxRenderable, schedules: ScrollBoxRenderable, pictures: ScrollBoxRenderable, clouds: ScrollBoxRenderable, wires: ScrollBoxRenderable, waits: ScrollBoxRenderable, shelves: ScrollBoxRenderable, people: ScrollBoxRenderable, walls: ScrollBoxRenderable, quorum: ScrollBoxRenderable, papers: ScrollBoxRenderable, platters: ScrollBoxRenderable, machine: ScrollBoxRenderable, charts: ScrollBoxRenderable, groupsBox: ScrollBoxRenderable;
  let status: TextRenderable, filterRow: BoxRenderable, filterInput: InputRenderable;
  let progressLine: TextRenderable | undefined;
  let editor: InputRenderable | undefined;
  let mismatch: TextRenderable | undefined;
  let dialog: { close: () => void } | undefined;

  let mode: Mode = "browse";
  let focus: "servers" | "guests" | "snapshots" | "backups" | "jobs" | "images" | "cloud" | "network" | "stores" | "access" | "firewall" | "cluster" | "files" | "disks" | "node" | "history" | "groups" = "guests";
  const markedKeys = new Set<string>();
  const bulkProgress = new Map<number, BulkProgressEntry>();
  /** Which of the two is under the detail when only one fits. */
  let lower: "snapshots" | "backups" = "snapshots";
  let views: ConnectionView[] | undefined;
  let listFailure = "";
  const filters: GuestFilters = { text: "" };
  let guestKey = "";
  let serverName = "";
  let info: ProxmoxGuestDetail | undefined;
  let infoKey = "";
  let infoFailure: Failure | undefined;
  let snapshots: { key: string; list?: ProxmoxSnapshot[]; failure?: Failure } = { key: "" };
  let snapName = "";
  let backups: { key: string; list?: ProxmoxBackup[]; failure?: Failure } = { key: "" };
  let backupPick = "";
  let backupsAt = 0;
  /** Guest whose backups are being read, and whether they have to be read again before the pause ends. */
  let backupsBusy = "";
  let backupsStale = false;
  /** Backup jobs of the server `key`. */
  let jobs: { key: string; read?: JobsRead; failure?: Failure } = { key: "" };
  let detailWidth = 0;
  let jobPick = "";
  let jobsVersion = 0;
  /** Guests of the selected job, by `server job`. */
  let covered: { key: string; guests?: JobGuest[]; failure?: Failure } = { key: "" };
  let coveredVersion = 0;
  /** Images of the server `key`. */
  let images: { key: string; list?: AnyImage[]; failure?: Failure } = { key: "" };
  let imagePick = "";
  let imageType: AnyImageKind | undefined;
  let imagesAt = 0;
  let imagesStale = false;
  let imagesVersion = 0;
  /** Network of the node `key`, the interface with the selection and what uses it. */
  let network: { key: string; list?: NetworkList; failure?: Failure } = { key: "" };
  let netNode = "";
  let netPick = "";
  let netType: NetworkType | undefined;
  /** Whether what waits to be applied has the keyboard, and its own place on the screen. */
  let netWaits = false;
  /** Interface the list last scrolled to: a new read of the same one leaves the scroll where the person put it. */
  let netAt = "";
  let networkVersion = 0;
  let netUse: { key: string; use?: NetworkUse; failure?: Failure } = { key: "" };
  let netUseVersion = 0;
  let netUseTimer: ReturnType<typeof setTimeout> | undefined;
  /** Storages that the server `key` defines, the one with the selection and what uses it. */
  let stores: { key: string; list?: StorageList; failure?: Failure } = { key: "" };
  let storePick = "";
  let storeType: StorageType | undefined;
  /** Storage the list last scrolled to, as `netAt`. */
  let storeAt = "";
  let storesVersion = 0;
  let storeUse: { key: string; detail?: StorageDetail; failure?: Failure } = { key: "" };
  let storeUseVersion = 0;
  let storeUseTimer: ReturnType<typeof setTimeout> | undefined;
  /** The list of the access on the screen, read from the server and list of `key`, and the line with the selection of each one. */
  let access: { key: string; read?: AccessRead; failure?: Failure } = { key: "" };
  let accessTab: AccessTab = "users";
  let accessPick: Partial<Record<AccessTab, string>> = {};
  let accessServer = "";
  let accessText = "";
  /** Line the list last scrolled to, as `netAt`. */
  let accessAt = "";
  let accessVersion = 0;
  let accessMore: { key: string; found?: AccessMore; failure?: Failure } = { key: "" };
  let accessMoreVersion = 0;
  let accessMoreTimer: ReturnType<typeof setTimeout> | undefined;
  /** What is in effect of a user or of a token, over the lists while it is there. `path` is the one it was asked for. */
  let held: { name: string; path: string; found?: EffectivePermissions; failure?: Failure } | undefined;
  let heldVersion = 0;
  /** Whose firewall is on the screen, and the group whose rules are over the list of groups. */
  let wallLevel: FirewallScope = CLUSTER;
  let wallGroup = "";
  /** The node that the levels offer. */
  let wallNode = "";
  let wallTab: WallTab = "rules";
  let wallServer = "";
  /** The open list, read from the server, level and list of `key`, and the line with the selection of each one. */
  let wallList: { key: string; read?: WallRead; failure?: Failure } = { key: "" };
  let wallPicks: Record<string, string> = {};
  /** List whose selection a change of this screen has just set: its next read does not look for the rule of before. */
  let wallSet = "";
  let wallText = "";
  /** Line the list last scrolled to, as `netAt`. */
  let wallAt = "";
  let wallVersion = 0;
  let wallNow: { key: string; state?: WallState; failure?: Failure } = { key: "" };
  let wallNowVersion = 0;
  let wallMore: { key: string; found?: WallMore; failure?: Failure } = { key: "" };
  let wallMoreVersion = 0;
  let wallMoreTimer: ReturnType<typeof setTimeout> | undefined;
  /** Log of the level, over the lists while it is there. */
  let wallLog: { lines?: string[]; failure?: Failure } | undefined;
  let wallLogVersion = 0;
  /** The open list of the cluster, the line with the selection of each one and what was typed to filter it. */
  let clusterTab: ClusterTab = "nodes";
  let clusterServer = "";
  let clusterPicks: Record<string, string> = {};
  let clusterText = "";
  /** Line the list last scrolled to, as `netAt`. */
  let clusterAt = "";
  let clusterNow: { key: string; state?: ClusterStatus; failure?: Failure } = { key: "" };
  let clusterList: { key: string; read?: ClusterRead; failure?: Failure } = { key: "" };
  let clusterVersion = 0;
  /** What another node needs to join, over the lists while it is there. */
  let joinData: { found?: JoinInfo; failure?: Failure } | undefined;
  let joinVersion = 0;
  /** Files of cloud-init of the server `key`, the one with the selection and what was typed to filter them. */
  let snippets: { key: string; read?: SnippetsRead; failure?: Failure } = { key: "" };
  let snippetPick = "";
  let snippetText = "";
  /** Line the list last scrolled to, as `netAt`. */
  let snippetAt = "";
  let snippetsAt = 0;
  let snippetsStale = false;
  let snippetsVersion = 0;
  /** Content of the selected file, always masked. */
  let snippetBody: { key: string; path?: string; content?: string; failure?: Failure } = { key: "" };
  let snippetBodyVersion = 0;
  let snippetBodyTimer: ReturnType<typeof setTimeout> | undefined;
  /** Disks and pools of the server `key`, the open list, the line with the selection of each one and what was typed to filter them. */
  let platter: { key: string; read?: DisksRead; failure?: Failure } = { key: "" };
  let diskTab: DiskTab = "disks";
  let diskPicks: Record<DiskTab, string> = { disks: "", pools: "" };
  let diskText = "";
  let diskFree = false;
  /** Line the list last scrolled to, as `netAt`. */
  let diskAt = "";
  let disksAt = 0;
  let disksStale = false;
  let disksVersion = 0;
  /** SMART of the selected disk or the devices of the selected pool. */
  let diskMore: { key: string; found?: DisksMore; failure?: Failure } = { key: "" };
  let diskMoreVersion = 0;
  let diskMoreTimer: ReturnType<typeof setTimeout> | undefined;
  /** The file on its way to the server: how much went, what cuts it and whether the screen is asking about it. */
  let upload: { sent: number; total: number; drawn: number; cut: AbortController; asking: boolean } | undefined;
  /** Password that goes with the change on the screen. Nothing draws it, and it does not outlive the change. */
  let secret: string | undefined;
  let cloudPick: CloudAction = "edit";
  /** Part of the generated configuration on the screen, over the cloud-init of the guest. */
  let dump: { type: CloudInitDumpType; text?: string; failure?: Failure } | undefined;
  let dumpVersion = 0;
  /** What the panel of the console shows, in the modes `console` and `session`. */
  let talk: ConsoleTalk | undefined;
  let nodePick = "";
  let talkVersion = 0;
  /** Guest to select as soon as it is on the list: the one a clone or a restore created. */
  let awaited = "";
  /** Forms that led to a plan and did not end well come back as they were left. */
  const drafts = new Map<string, FormValues>();
  let purgeBox: TextRenderable | undefined;
  let commandLine: TextRenderable | undefined;
  let notice = "";
  let job: Job | undefined;
  let plan: { loading: boolean; data?: Plan; failure?: Failure } = { loading: false };
  let upid = "";
  let outcome: Outcome | undefined;
  /** Opens again, as it was filled, the form that led to the plan or to the result on the screen. */
  let again: (() => void) | undefined;
  /** Counts the reads that open a form, so that a late one opens nothing. */
  let formVersion = 0;
  let since = 0;
  /** What the detail panel shows; a new subject starts at the top. */
  let subject = "";

  let live = false;
  let ticker: ReturnType<typeof setInterval> | undefined;
  let refresher: ReturnType<typeof setInterval> | undefined;
  let detailTimer: ReturnType<typeof setTimeout> | undefined;
  let detailVersion = 0;
  let planVersion = 0;
  const reading = new Set<string>();

  const usable = () => live && !ctx.renderer.isDestroyed;
  const groups = () => guestGroups(views ?? [], filters);
  const rows = () => groups().flatMap((group) => group.rows);
  const guest = () => rows().find((row) => rowKey(row) === guestKey);
  const server = () => views?.find((view) => view.connection.name === serverName);
  /** Snapshots of the selected guest; undefined until they are read. */
  const snapshotList = () => (snapshots.key === guestKey ? snapshots.list : undefined);
  const snapshot = () => snapshotList()?.find((s) => s.name === snapName);
  /** A template does not change, and a guest without a state cannot be asked. */
  const takesSnapshots = (row: GuestRow | undefined) => Boolean(row && !row.template && row.status !== "unknown");
  const backupList = () => (backups.key === guestKey ? backups.list : undefined);
  const backup = () => backupList()?.find((b) => backupId(b) === backupPick);
  const jobList = () => (jobs.key === serverName ? jobs.read?.jobs : undefined);
  const schedule = () => jobList()?.find((j) => j.id === jobPick);
  const coveredKey = () => `${serverName} ${jobPick}`;
  const imageList = () => (images.key === serverName ? images.list : undefined);
  const imageRows = () => (imageList() ?? []).filter((item) => !imageType || item.kind === imageType);
  const image = () => imageRows().find((i) => imageId(i) === imagePick);
  const storeAll = () => (stores.key === serverName ? stores.list?.storages ?? [] : []);
  const storeRows = () => storeAll().filter((row) => !storeType || row.type === storeType);
  const storeRow = () => storeRows().find((row) => row.name === storePick);
  const storeKey = () => `${serverName}/${storePick}`;
  const accessKey = () => `${serverName}/${accessTab}`;
  const accessRead = () => (access.key === accessKey() ? access.read : undefined);
  const accessRows = () => (accessRead()?.items ?? []).filter((item) => !accessText.trim() || accessMatches(item, accessText));
  const accessRow = () => accessRows().find((item) => accessId(item) === accessPick[accessTab]);
  const accessMoreKey = (item: AccessItem) => `${serverName}/${item.tab}/${accessId(item)}`;
  /** Where the rules on the screen are: the level or the open group. */
  const wallScope = (): RuleScope => (wallGroup ? { kind: "group", group: wallGroup } : wallLevel);
  const wallLevelKey = () => `${serverName}/${scopeId(wallLevel)}`;
  const wallKeyIn = (scope: RuleScope, tab: WallTab) => `${serverName}/${scopeId(scope)}/${tab}`;
  const wallKey = () => wallKeyIn(wallScope(), wallTab);
  const wallState = () => (wallNow.key === wallLevelKey() ? wallNow.state : undefined);
  /** The options are part of the state, and the only list that is not read apart. */
  const wallRead = (): WallRead | undefined => {
    if (wallTab !== "options") return wallList.key === wallKey() ? wallList.read : undefined;
    const state = wallState();
    return state && { items: wallOptions(state.summary), digest: null, notRead: [] };
  };
  const wallRows = () => (wallRead()?.items ?? []).filter((item) => !wallText.trim() || wallMatches(item, wallText));
  const wallRow = () => wallRows().find((item) => wallId(item) === wallPicks[wallKey()]);
  const wallMoreKey = (item: WallItem) => `${wallKey()}/${wallId(item)}`;
  const wallGuest = (vmid: number) => clean(server()?.guests.find((g) => g.vmid === vmid)?.name ?? "");
  const wallNameOf = (scope: RuleScope) => scopeName(scope, scope.kind === "guest" ? wallGuest(scope.vmid) : "");
  /** The levels to choose from: the datacenter, one node and the selected machine. */
  const wallLevels = (): FirewallScope[] => {
    const row = guest();
    return [CLUSTER, ...(wallNode ? [{ kind: "node" as const, node: wallNode }] : []), ...(row?.connection === serverName ? [{ kind: "guest" as const, vmid: row.vmid }] : [])];
  };
  /** The node of the level, when it does not answer. */
  const wallOffline = (): string | undefined => {
    const level = wallLevel;
    const name = level.kind === "node" ? level.node : level.kind === "guest" ? server()?.guests.find((g) => g.vmid === level.vmid)?.node : undefined;
    return server()?.nodes.find((n) => n.name === name)?.status === "offline" ? name : undefined;
  };
  const wallBroken = (): Failure | undefined => (wallTab === "options" ? (wallNow.key === wallLevelKey() ? wallNow.failure : undefined) : wallList.key === wallKey() ? wallList.failure : undefined);
  /** The panel of the firewall takes the whole width when there is no detail to show beside it. */
  const wallWide = () => focus === "firewall" && (wallLog !== undefined || wallOffline() !== undefined || wallBroken() !== undefined);
  const clusterKey = () => `${serverName}/${clusterTab}`;
  const clusterState = () => (clusterNow.key === serverName ? clusterNow.state : undefined);
  /** The nodes are part of the state, and the only list that is not read apart. */
  const clusterRead = (): ClusterRead | undefined => {
    const state = clusterState();
    return clusterTab === "nodes" ? state && nodeRead(state) : clusterList.key === clusterKey() ? clusterList.read : undefined;
  };
  const clusterRows = () => (clusterRead()?.items ?? []).filter((item) => !clusterText.trim() || clusterMatches(item, clusterText));
  const clusterRow = () => clusterRows().find((item) => clusterId(item) === clusterPicks[clusterKey()]);
  const clusterBroken = (): Failure | undefined => (clusterTab === "nodes" ? (clusterNow.key === serverName ? clusterNow.failure : undefined) : clusterList.key === clusterKey() ? clusterList.failure : undefined);
  /** The panel of the cluster takes the whole width when there is no detail to show beside it. */
  const clusterWide = () => focus === "cluster" && (joinData !== undefined || clusterBroken() !== undefined);
  /** The machine of a `vm:100`, with its name when the server gave it. */
  const clusterNameOf = (sid: string) => { const vmid = Number(sid.split(":")[1]); const found = server()?.guests.find((g) => g.vmid === vmid); return found ? machineName(found) : clean(sid); };
  const snippetsRead = () => (snippets.key === serverName ? snippets.read : undefined);
  const snippetRows = () => (snippetsRead()?.snippets ?? []).filter((item) => !snippetText.trim() || snippetMatches(item, snippetText));
  const snippetRow = () => snippetRows().find((item) => snippetId(item) === snippetPick);
  const snippetKey = (item: Snippet) => `${serverName}/${snippetId(item)}`;
  const disksRead = () => (platter.key === serverName ? platter.read : undefined);
  const diskRows = () => (disksRead()?.disks.disks ?? []).filter((item) => (!diskFree || item.unused) && (!diskText.trim() || diskMatches(item, diskText)));
  const poolRows = () => (disksRead()?.pools?.pools ?? []).filter((item) => !diskText.trim() || poolMatches(item, diskText));
  const diskRow = () => (diskTab === "disks" ? diskRows().find((item) => diskId(item) === diskPicks.disks) : undefined);
  const poolRow = () => (diskTab === "pools" ? poolRows().find((item) => poolId(item) === diskPicks.pools) : undefined);
  const diskKeys = () => (diskTab === "disks" ? diskRows().map(diskId) : poolRows().map(poolId));
  const diskMoreKey = () => `${serverName}/${diskTab}/${diskPicks[diskTab]}`;
  /** Without a disk to show, what is wrong takes the whole width. */
  const diskLost = () => focus === "disks" && platter.key === serverName && platter.failure !== undefined;
  /** Only SetupVibe on the node itself reads and writes the content of these files. */
  const onNode = (name = serverName) => views?.find((view) => view.connection.name === name)?.connection.url === null;
  /** Proxmox does not have the whole file yet, so it can still be given up. */
  const cuttable = () => mode === "running" && upload !== undefined && !upload.cut.signal.aborted && !upid && upload.sent < upload.total;
  /** What the person has to run on the node, when the plan on the screen is not confirmed here. */
  const manual = () => (job && mode === "plan" && !plan.loading && !plan.failure ? manualOf(job, plan.data) : undefined);
  const manualOf = (current: Job, data: unknown) => clusterManual(current, data as Plan | undefined) ?? disksManual(current, data);
  /** The jobs, the images and the storages belong to the server and take the place of the guests. */
  const ofServer = () => focus === "jobs" || focus === "images" || focus === "stores" || focus === "access" || focus === "firewall" || focus === "cluster" || focus === "files" || focus === "disks" || focus === "node" || focus === "history" || focus === "groups";
  /** These take the place of the guests. */
  const covering = () => ofServer() || focus === "cloud" || focus === "network";
  const coveringPanel = () => (focus === "jobs" ? schedules : focus === "images" ? pictures : focus === "network" ? wires : focus === "stores" ? shelves : focus === "access" ? people : focus === "firewall" ? walls : focus === "cluster" ? quorum : focus === "files" ? papers : focus === "disks" ? platters : focus === "node" ? nodePanel.scroller() : focus === "history" ? charts : focus === "groups" ? groupsBox : clouds);
  const netKey = () => `${serverName}/${netNode}`;
  const netList = () => (network.key === netKey() ? network.list : undefined);
  /** Every interface of the node, and the ones the filter lets through. */
  const netAll = () => nodeRows(netList(), netNode);
  const netRows = () => netAll().filter((row) => !netType || row.type === netType);
  const netRow = () => netRows().find((row) => row.name === netPick);
  const netState = () => nodeState(netList(), netNode);
  const netOnline = () => server()?.nodes.find((n) => n.name === netNode)?.status === "online";
  /** Why the network of the node is not on the screen, when it is not only a matter of waiting. */
  const netFailure = () => (!netOnline() ? server()?.failure : network.key === netKey() ? network.failure : undefined);
  /** Without a network to show, what is wrong takes the whole width. */
  const netLost = () => !netOnline() || netFailure() !== undefined;
  /** The same for the storages. */
  const storeLost = () => focus === "stores" && stores.key === serverName && stores.failure !== undefined;
  /** The panel of the access takes the whole width: there is no detail beside what is in effect. */
  const accessWide = () => focus === "access" && (held !== undefined || accessLost());
  const accessLost = () => focus === "access" && access.key === accessKey() && access.failure !== undefined;
  /** Cloud-init of the selected guest; undefined until it is read, and on a container. */
  const cloud = () => (infoKey === guestKey ? info?.cloudInit ?? undefined : undefined);
  const cloudChoices = () => { const found = cloud(); return found ? cloudActions(found) : []; };
  /** What is running keeps the screen: an action of Proxmox, or a session with the terminal. */
  const busy = () => mode === "running" || mode === "session";
  const viewOf = (row: GuestRow) => views?.find((v) => v.connection.name === row.connection);
  const many = () => (views?.length ?? 0) > 1;
  const color = (tone: Tone): Theme["text"] => {
    const { theme } = ctx;
    return tone === "ok" ? theme.ok : tone === "warn" ? theme.warn : tone === "error" ? theme.error : tone === "dim" ? theme.textDim : theme.text;
  };
  const actionTitle = (id: GuestAction | "test" | "remove") => tr(`px.a.${id}` as TextKey);
  const isLifecycle = (current: Job): current is LifecycleJob => current.kind === "snapshot" || current.kind === "clone" || current.kind === "erase";
  const guestLabel = (row: GuestRow) => `${clean(row.name) || "-"} (${row.vmid})`;
  const jobTitle = (current: Job) => isGroupsJob(current) ? groupsTitle(current) : isNodeJob(current) ? nodeTitle(current) : isDisksJob(current) ? disksTitle(current) : isFilesJob(current) ? filesTitle(current) : isClusterJob(current) ? clusterTitle(current) : isWallJob(current) ? wallTitle(current) : isAccessJob(current) ? accessTitle(current) : isStorageJob(current) ? storageTitle(current) : isNetworkJob(current) ? networkTitle(current) : isCloudJob(current) ? cloudTitle(current) : isMediaJob(current) ? mediaTitle(current) : isHardwareJob(current) ? hardwareTitle(current) : isProvisionJob(current) ? provisionTitle(current) : isScheduleJob(current) ? scheduleTitle(current) : isBackupJob(current) ? backupTitle(current) : isLifecycle(current) ? lifecycleTitle(current) : actionTitle(current.kind === "guest" ? current.action : current.kind);
  const jobTarget = (current: Job) => isGroupsJob(current) ? groupsTarget(current) : !("row" in current) ? clean(current.name) : `${current.kind === "snapshot" ? `${current.name} · ` : ""}${guestLabel(current.row)}`;
  const jobKey = (current: Job) => isGroupsJob(current) ? groupsKeyOf(current) : isNodeJob(current) ? nodeKeyOf(current) : isDisksJob(current) ? disksKeyOf(current) : isFilesJob(current) ? filesKeyOf(current) : isClusterJob(current) ? clusterKeyOf(current) : isWallJob(current) ? wallKeyOf(current) : isAccessJob(current) ? accessKeyOf(current) : isStorageJob(current) ? storageKeyOf(current) : isNetworkJob(current) ? networkKeyOf(current) : isCloudJob(current) ? CLOUD_KEY : isMediaJob(current) ? mediaKeyOf(current) : isHardwareJob(current) ? hardwareKeyOf(current) : isProvisionJob(current) ? provisionKeyOf(current) : isScheduleJob(current) ? scheduleKeyOf(current) : isBackupJob(current) ? backupKeyOf(current) : isLifecycle(current) ? lifecycleKey(current) : current.kind === "guest" ? ACTION_KEYS[current.action] : "x";
  /** Text the person types to confirm: a vmid, a name or a volume, for what deletes data or cuts the power. */
  const typed = (current: Job) => isGroupsJob(current) ? groupsTyped(current, plan.data) : isNodeJob(current) ? (nodeWaits(current, plan.data) ? undefined : nodeTyped(current)) : isDisksJob(current) ? disksTyped(current, plan.data) : isFilesJob(current) ? filesTyped(current, plan.data) : isClusterJob(current) ? clusterTyped(current, plan.data) : isWallJob(current) ? wallTyped(current, plan.data) : isAccessJob(current) ? accessTyped(current, plan.data) : isStorageJob(current) ? storageTyped(current, plan.data) : isNetworkJob(current) ? networkTyped(current, plan.data) : isHardwareJob(current) ? hardwareTyped(current) : isCloudJob(current) || isMediaJob(current) || isProvisionJob(current) ? undefined : isScheduleJob(current) ? scheduleTyped(current) : isBackupJob(current) ? backupTyped(current) : isLifecycle(current) ? lifecycleTyped(current) : current.kind === "remove" ? current.name : current.kind === "guest" && thisMachineTyped(current.row, current.action) ? thisMachineTyped(current.row, current.action) : current.kind === "guest" && current.action === "stop" ? String(current.row.vmid) : undefined;
  /** Proxmox answers these at once: there is no task to follow. */
  const instant = (current: Job) => (isScheduleJob(current) && current.kind !== "jobRun") || current.kind === "editBackup";
  const request = (current: Job): CommandRequest => isGroupsJob(current) ? groupsRequest(current, plan.data) : isNodeJob(current) ? nodeRequest(current) : isDisksJob(current) ? disksRequest(current) : isFilesJob(current) ? filesRequest(current, plan.data) : isClusterJob(current) ? clusterRequest(current) : isWallJob(current) ? wallRequest(current, plan.data) : isAccessJob(current) ? accessRequest(current, plan.data) : isStorageJob(current) ? storageRequest(current, plan.data) : isNetworkJob(current) ? networkRequest(current, plan.data) : isCloudJob(current) ? cloudRequest(current) : isMediaJob(current) ? mediaRequest(current) : isHardwareJob(current) ? hardwareRequest(current) : isProvisionJob(current) ? provisionRequest(current) : isScheduleJob(current) ? scheduleRequest(current) : isBackupJob(current) ? backupRequest(current) : isLifecycle(current) ? lifecycleRequest(current) : current.kind === "guest" ? guestRequest(current.row.connection, current.row.vmid, current.action, thisMachineTyped(current.row, current.action))
    : { path: ["connection", current.kind], args: [current.name], options: current.kind === "remove" ? { confirm: current.name } : {} };

  /** What Enter brings after a failure: the form or, for what has none, the plan of now. */
  const againText = () => tr(job && isPendingJob(job) ? "px.b.planAgain" : "px.b.form");
  const againHint = (): TextKey => (job && isPendingJob(job) ? "px.key.planAgain" : "px.key.form");

  /* ------------------------------------------------------------- Pieces */

  const clear = (box: BoxRenderable) => { for (const child of box.getChildren()) child.destroyRecursively(); };

  /** A symbol and its text, which wraps under itself and not under the symbol. Gives back the symbol. */
  function marked(box: BoxRenderable, mark: string, content: string | StyledText, tone: Theme["text"], click?: () => void) {
    const { theme, renderer } = ctx;
    const row = new BoxRenderable(renderer, { flexDirection: "row", flexShrink: 0, columnGap: 1 });
    if (click) row.onMouseDown = (event) => { event.stopPropagation(); click(); };
    const node = new TextRenderable(renderer, { content: mark, fg: tone, bg: theme.surface, flexShrink: 0, selectable: !click });
    row.add(node);
    row.add(new TextRenderable(renderer, { content, fg: tone, bg: theme.surface, wrapMode: "word", flexShrink: 1, flexGrow: 1, minWidth: 0, selectable: !click }));
    box.add(row);
    return node;
  }

  /** With `width` a text only breaks at spaces: `web (100)` and `Sys.Audit` stay whole. */
  function line(box: BoxRenderable, content: string | StyledText, tone?: Theme["text"], click?: () => void, selected = false, width = 0) {
    if (width && typeof content === "string") content = wrapped(content, width).join("\n");
    const symbol = typeof content === "string" && !click ? content.match(/^([✗✓→!○…◆]) (.+)$/su) : null;
    if (symbol) return marked(box, symbol[1]!, symbol[2]!, tone ?? ctx.theme.text);
    const node = new TextRenderable(ctx.renderer, { content, fg: tone ?? ctx.theme.text, flexShrink: 0, wrapMode: "word", selectable: !click, bg: selected ? ctx.theme.surfaceHigh : ctx.theme.surface });
    if (click) node.onMouseDown = (event) => { event.stopPropagation(); click(); };
    box.add(node);
    return node;
  }

  /** Buttons side by side; they wrap when the panel is narrow. */
  function buttons(entries: Array<[string, () => void]>, panel: BoxRenderable = detail) {
    const box = new BoxRenderable(ctx.renderer, { flexDirection: "row", flexWrap: "wrap", columnGap: 2, flexShrink: 0 });
    for (const [label, click] of entries) {
      const node = new TextRenderable(ctx.renderer, { content: label, fg: ctx.theme.accent, bg: ctx.theme.surface, flexShrink: 0, wrapMode: "none", selectable: false });
      node.onMouseDown = (event) => { event.stopPropagation(); click(); };
      box.add(node);
    }
    panel.add(box);
  }

  /** Detail row: dim label in a fixed column; long values wrap under the value, not under the label. */
  function field(label: TextKey, value: string | TextChunk[], tone?: Tone, panel: BoxRenderable = detail, labelWidth = 15) {
    const { renderer, theme } = ctx;
    const row = new BoxRenderable(renderer, { flexDirection: "row", flexShrink: 0 });
    row.add(new TextRenderable(renderer, { content: fit(tr(label), labelWidth), fg: theme.textDim, bg: theme.surface, flexShrink: 0, selectable: false }));
    const node = new TextRenderable(renderer, { content: typeof value === "string" ? value : new StyledText(value), fg: color(tone), bg: theme.surface, wrapMode: "word", flexShrink: 1, flexGrow: 1, minWidth: 0 });
    row.add(node);
    panel.add(row);
    return node;
  }

  /** Title of a panel in its border; the border drops a title that does not fit, so it is cut here. */
  function title(box: BoxRenderable, width: number, glyph: string, parts: string[]) {
    const mark = icon(glyph);
    const text = `${mark ? `${mark}  ` : ""}${parts.filter(Boolean).join(" · ")}`;
    const room = width - 6;
    box.title = ` ${text.length > room ? fit(text, room) : text} `;
  }

  const bar = (used: number | null, total: number | null, width: number): TextChunk[] => {
    const { theme } = ctx;
    const percent = percentOf(used, total);
    if (percent === undefined) return [fg(theme.textDim)(fit(tr("px.unmeasured"), width + 5))];
    return [...meter(theme, percent, 100, width), fg(theme.text)(` ${String(percent).padStart(3)}%`)];
  };
  const sizes = (used: number | null, total: number | null) => used === null ? (total === null ? "-" : formatBytes(total)) : tr("px.of", { used: formatBytes(used), total: total === null ? "-" : formatBytes(total) });

  /* ------------------------------------------------------------- Layout */

  /** Widths and heights of the panels for the terminal size, in one place. */
  function layout() {
    const { width, height } = ctx.renderer;
    const total = width - 2;
    const wide = width >= WIDE;
    const serverWidth = width < 100 ? 30 : width < WIDE ? 36 : 40;
    const rest = total - serverWidth - 1;
    const storageWidth = wide ? Math.floor(rest * 0.45) : 0;
    const listWidth = Math.max(28, Math.min(60, Math.floor(total * 0.36)));
    const nodes = views?.reduce((sum, view) => sum + view.nodes.length, 0) ?? 0;
    const stores = storageRows(views ?? []).length;
    const wanted = 2 + Math.max(1 + nodes + (wide ? 0 : stores), 2 * (views?.length ?? 1), wide ? 2 * stores : 0, 3);
    // The jobs, the images and the cloud-init take the lines that the summary scrolls anyway.
    const most = height <= 24 ? (covering() ? JOBS_TOP : 8) : height < 32 ? 9 : Math.floor(height * 0.32);
    const topHeight = Math.min(wanted, most);
    // Header, module bar, notice and key bar take five lines.
    const bodyHeight = height - 5 - topHeight;
    const room = bodyHeight - DETAIL_ROWS;
    const both = room >= 2 * PANEL_ROWS;
    // Borders, buttons, two lines for each item and two more for the selected one, or the text of the other states.
    const wantedRows = (items: unknown[] | undefined) => Math.max(PANEL_ROWS, 5 + 2 * (items?.length ?? 0));
    const [snapsWanted, backsWanted] = [wantedRows(snapshotList()), wantedRows(backupList())];
    // When both are long each one gets half; what one does not use goes to the other.
    const snapsHeight = Math.min(snapsWanted, both ? Math.max(Math.floor(room / 2), room - backsWanted) : Math.max(PANEL_ROWS, room));
    const backsHeight = Math.min(backsWanted, both ? room - snapsHeight : Math.max(PANEL_ROWS, room));
    return { tall: bodyHeight >= TALL, both, bodyHeight, snapsHeight, backsHeight, wide, serverWidth, storageWidth, summaryWidth: rest - (wide ? storageWidth + 1 : 0), listWidth, detailWidth: total - listWidth - 1, topHeight };
  }

  function look(box: BoxRenderable, tone: Theme["text"], active: boolean) {
    box.borderColor = active ? tone : ctx.theme.border;
    box.titleColor = active ? tone : ctx.theme.textDim;
  }

  /* -------------------------------------------------------------- Paint */

  function statusText(): StyledText {
    const { theme } = ctx;
    const failed = views?.find((view) => view.failure);
    const text = notice || (listFailure ? `✗ ${listFailure}` : !views || views.every((view) => view.loading) && views.length ? tr("px.reading")
      : failed ? `! ${failed.connection.name}: ${failureText(failed.failure!).cause}` : views.length ? tr("px.live", { s: REFRESH_SECONDS }) : "");
    const tone = text.startsWith("✗") ? theme.error : text.startsWith("!") ? theme.warn : text.startsWith("✓") ? theme.ok : text.startsWith("…") ? theme.accent : theme.textDim;
    return t`${fg(tone)(text)}`;
  }

  function paint() {
    // The secret of a new token is only on its result: leaving it, by any way, forgets it.
    if (mode !== "result" && outcome && carriesSecret(job)) outcome = undefined;
    if (!usable()) return;
    const size = layout();
    status.visible = mode !== "filter";
    filterRow.visible = mode === "filter";
    status.content = statusText();
    const none = views !== undefined && !views.length;
    top.visible = body.visible = !none;
    empty.visible = none;
    if (none) paintEmpty();
    else {
      top.height = size.topHeight;
      summary.width = size.summaryWidth;
      servers.width = size.serverWidth;
      storage.visible = size.wide;
      if (size.wide) storage.width = size.storageWidth;
      const browsing = mode === "browse" || mode === "filter";
      const onServer = covering();
      const reads = focus === "cloud" && dump !== undefined && browsing;
      const split = ctx.renderer.width >= JOBS_SPLIT;
      if (onServer) {
        const total = ctx.renderer.width - 2;
        size.listWidth = split ? Math.max(46, Math.min(72, Math.floor(total * 0.4))) : total;
        size.detailWidth = split ? total - size.listWidth - 1 : total;
      }
      list.visible = !onServer;
      schedules.visible = focus === "jobs" && (split || browsing);
      pictures.visible = focus === "images" && (split || browsing);
      clouds.visible = focus === "cloud" && (split || browsing);
      right.visible = !reads && (!onServer || split || !browsing);
      shelves.visible = focus === "stores" && (split || browsing);
      people.visible = focus === "access" && (split || browsing);
      walls.visible = focus === "firewall" && (split || browsing);
      quorum.visible = focus === "cluster" && (split || browsing);
      papers.visible = focus === "files" && (split || browsing);
      platters.visible = focus === "disks" && (split || browsing);
      machine.visible = focus === "node" && (split || browsing);
      groupsBox.visible = focus === "groups" && (split || browsing);
      // The charts take the whole width: they have no detail beside them.
      const onHistory = focus === "history" && browsing;
      charts.visible = onHistory;
      const onNetwork = focus === "network";
      const lost = browsing && (onNetwork ? netLost() : storeLost() || diskLost() || nodePanel.wide() || accessWide() || wallWide() || clusterWide() || onHistory);
      wires.visible = onNetwork && (lost || split || (browsing && !netWaits));
      if (onNetwork && browsing) right.visible = !lost && (split || netWaits);
      if ((storeLost() || diskLost() || nodePanel.wide() || accessWide() || wallWide() || clusterWide() || onHistory) && browsing) right.visible = false;
      if (reads || lost) size.listWidth = ctx.renderer.width - 2;
      list.width = schedules.width = pictures.width = clouds.width = wires.width = shelves.width = people.width = walls.width = quorum.width = papers.width = platters.width = machine.width = charts.width = groupsBox.width = size.listWidth;
      right.width = detail.width = snaps.width = backs.width = waits.width = detailWidth = size.detailWidth;
      const alone = !size.tall && browsing && (focus === "snapshots" || focus === "backups");
      // The notice of a console has the whole height: its address goes last and has to be seen.
      const under = size.tall && focus !== "servers" && !onServer && mode !== "console" && mode !== "session" && guest() !== undefined;
      snaps.visible = alone ? focus === "snapshots" : under && (size.both || lower === "snapshots");
      backs.visible = alone ? focus === "backups" : under && (size.both || lower === "backups");
      const shared = onNetwork && browsing && !netWaits && split && size.tall;
      waits.visible = onNetwork && browsing && (netWaits || shared);
      detail.visible = !alone && !(onNetwork && browsing && netWaits);
      // A scroll box does not shrink for its neighbors: every height is given.
      snaps.height = alone ? "100%" : size.snapsHeight;
      backs.height = alone ? "100%" : size.backsHeight;
      // What waits takes what the detail leaves; without a difference it is only a sentence.
      const waitsHeight = netState()?.pending ? size.bodyHeight - DETAIL_ROWS : 6;
      waits.height = shared ? waitsHeight : "100%";
      const taken = (snaps.visible ? size.snapsHeight : 0) + (backs.visible ? size.backsHeight : 0) + (shared ? waitsHeight : 0);
      detail.height = taken ? size.bodyHeight - taken : "100%";
      if (snaps.visible) paintSnapshots(size);
      if (backs.visible) paintBackups(size);
      if (waits.visible) paintWaits(size);
      paintSummary(size);
      paintServers(size);
      if (focus === "jobs") paintJobs(size, !split);
      else if (focus === "images") paintImages(size, !split);
      else if (onNetwork) paintNetwork(size, !split);
      else if (focus === "stores") paintStores(size, !split);
      else if (focus === "access") paintAccess(size, !split);
      else if (focus === "firewall") paintWall(size, !split);
      else if (focus === "cluster") paintCluster(size, !split);
      else if (focus === "files") paintSnippets(size, !split);
      else if (focus === "disks") paintDisks(size, !split);
      else if (focus === "node") nodePanel.paint(size.listWidth, !split, size.bodyHeight);
      else if (focus === "history") historyPanel.paint(size.listWidth, size.bodyHeight);
      else if (focus === "groups") groupsPanel.paint(size.listWidth, !split);
      else if (reads) paintDump(size);
      else if (focus === "cloud") paintCloud(size, !split);
      else paintList(size);
      // A field being typed stays where it is; everything else is drawn again.
      if (!editor && detail.visible) paintDetail(size);
    }
    ctx.refreshKeys?.();
  }

  function paintEmpty() {
    const { theme } = ctx;
    clear(empty);
    title(empty, ctx.renderer.width - 2, "peers", [tr("px.empty")]);
    look(empty, theme.accent, true);
    line(empty, listFailure ? `✗ ${listFailure}` : tr("px.none"), listFailure ? theme.error : theme.textStrong);
    line(empty, tr("px.noneBody"), theme.textDim);
    line(empty, " ");
    line(empty, `[a] ${tr("px.a.add")}`, theme.accent, openDialog);
    line(empty, " ");
    line(empty, tr("px.help.title"), theme.textStrong);
    for (const key of ["px.help.1", "px.help.2", "px.help.3"] as const) line(empty, tr(key), theme.textDim);
  }

  function paintSummary({ summaryWidth, storageWidth, wide }: ReturnType<typeof layout>) {
    const { theme } = ctx;
    const dim = fg(theme.textDim);
    clear(summary);
    title(summary, summaryWidth, "health", [tr("px.summary")]);
    look(summary, theme.accent, false);
    const all = views ?? [];
    const n = totalsOf(all);
    const inner = summaryWidth - 5;
    const lxcs = tr("px.lxcs");
    const vms = tr("px.vms");
    const share = Math.max(4, Math.min(24, Math.floor((inner - vms.length - lxcs.length - 4 - `${n.vmsOn}/${n.vms}${n.lxcsOn}/${n.lxcs}`.length - 2) / 2)));
    const strong = (text: string) => bold(fg(theme.textStrong)(text));
    if (!all.some((view) => view.nodes.length)) {
      line(summary, all.some((view) => view.loading) ? tr("px.reading") : tr("px.noNodes"), all.some((view) => view.loading) ? theme.accent : theme.textDim);
    } else {
      const count = (label: string, on: number, total: number) => [dim(`${label} `), ...meter(theme, on, total, share, theme.ok), strong(` ${on}/${total}`)];
      line(summary, new StyledText([...count(vms, n.vmsOn, n.vms), dim("  "), ...count(lxcs, n.lxcsOn, n.lxcs)]));
      const labels = all.flatMap((view) => view.nodes.map((node) => ({ node, label: many() ? `${view.connection.name}/${node.name}` : node.name })));
      const width = Math.min(Math.floor(inner / 3), Math.max(...labels.map(({ label }) => label.length)));
      const cells = Math.max(4, Math.min(24, Math.floor((inner - width - 21) / 2)));
      for (const { node, label } of labels) {
        const name = fg(theme.textStrong)(fit(clean(label), width));
        if (node.status !== "online") line(summary, new StyledText([name, fg(theme.error)(`  ${node.status === "offline" ? tr("px.offline") : `? ${tr("px.state.unknown")}`}`)]));
        else line(summary, new StyledText([name, dim("  CPU "), ...bar(node.cpu, 1, cells), dim(" RAM "), ...bar(node.memUsedBytes, node.memTotalBytes, cells)]));
      }
    }
    const target = wide ? storage : summary;
    if (wide) {
      clear(storage);
      title(storage, storageWidth, "volumes", [tr("px.storage")]);
      look(storage, theme.accent, false);
    }
    const stores = storageRows(all);
    const room = (wide ? storageWidth : summaryWidth) - 5;
    const names = stores.map((s) => clean(many() ? `${s.connection}/${s.name}` : s.name) + (s.shared ? "" : ` ${clean(s.node)}`));
    const width = Math.min(Math.floor(room * 0.45), Math.max(0, ...names.map((name) => name.length)));
    const cells = Math.max(5, Math.min(24, room - width - 2 - 5));
    stores.forEach((s, i) => {
      const name = fg(theme.textStrong)(fit(names[i]!, width));
      const use = s.active ? bar(s.usedBytes, s.totalBytes, cells) : [fg(theme.error)(tr("px.inactive"))];
      line(target, new StyledText([name, dim("  "), ...use]));
      if (wide) line(target, fit(`  ${[s.active ? sizes(s.usedBytes, s.totalBytes) : "", s.type, s.shared ? tr("px.shared") : "", s.content.join(", ")].filter(Boolean).join(" · ")}`, room), theme.textDim);
    });
    if (wide && !stores.length) line(storage, all.some((view) => view.loading) ? tr("px.reading") : tr("px.noStorage"), theme.textDim);
  }

  function paintServers({ serverWidth }: ReturnType<typeof layout>) {
    const { theme } = ctx;
    clear(servers);
    title(servers, serverWidth, "peers", ["c", tr("px.connections"), String(views?.length ?? "…")]);
    look(servers, theme.accent, focus === "servers" && (mode === "browse" || mode === "filter"));
    const inner = serverWidth - 5;
    for (const view of views ?? []) {
      const { connection } = view;
      const active = connection.name === serverName;
      const lit = active && focus === "servers";
      const state = connectionState(view);
      const label = `${state.symbol} ${state.word}`;
      const under = connection.warning ? fg(theme.warn)(fit(tr("px.c.tls"), inner - 2)) : fg(theme.textDim)(fit(clean(connection.mode === "local" ? tr("px.c.local") : connection.url!.replace("https://", "")), inner - 2));
      const node = line(servers, new StyledText([
        fg(active ? theme.accent : theme.border)(active ? "▌ " : "  "), bold(fg(lit ? theme.accent : theme.textStrong)(fit(connection.name, inner - 3 - label.length))), fg(color(state.tone))(` ${label}`),
        fg(active ? theme.accent : theme.border)(active ? "\n▌ " : "\n  "), under,
      ]), undefined, () => pickServer(connection.name), lit);
      if (active) servers.scrollChildIntoView(node);
    }
    if (listFailure) line(servers, `✗ ${listFailure}`, theme.error);
  }

  function paintList({ listWidth }: ReturnType<typeof layout>) {
    const { theme } = ctx;
    clear(list);
    const shown = groups();
    const total = views?.reduce((sum, view) => sum + view.guests.length, 0) ?? 0;
    const count = shown.reduce((sum, group) => sum + group.rows.length, 0);
    const filterParts = [filters.text ? `/${clean(filters.text)}` : "", filters.type ? tr(`px.type.${filters.type}`) : "", filters.status ? tr(`px.state.${filters.status}`) : "", markedKeys.size ? tr(markedKeys.size === 1 ? "px.gr.markedOne" : "px.gr.markedCount", { n: markedKeys.size }) : ""].filter(Boolean);
    // A filter takes the place of the name of the list, which would not fit beside it.
    title(list, listWidth, "vm", ["g", filterParts.length ? "" : tr("px.guests"), `${count}/${total}`, ...filterParts]);
    look(list, theme.accent, focus === "guests" && (mode === "browse" || mode === "filter"));
    const loading = views === undefined || views.some((view) => view.loading);
    if (markedKeys.size) {
      buttons([
        [`[S] ${tr("px.a.start")}`, () => beginMarkedBulk("start")],
        [`[s] ${tr("px.a.shutdown")}`, () => beginMarkedBulk("shutdown")],
        [`[x] ${tr("px.a.stop")}`, () => beginMarkedBulk("stop")],
        [`[R] ${tr("px.a.reboot")}`, () => beginMarkedBulk("reboot")],
        [`[z] ${tr("px.a.suspend")}`, () => beginMarkedBulk("suspend")],
        [`[${GROUPS_KEYS.tag}] ${tr("px.gr.key.tag")}`, () => openGuestTagForm()],
      ], list);
    } else if (!creationRefusal(creationView())) buttons([[`[${PROVISION_KEYS.create}] ${tr("px.a.new")}`, openKindForm]], list);
    if (!total && loading) line(list, tr("px.reading"), theme.accent);
    else if (!total) line(list, tr("px.noGuests"), theme.textDim);
    else if (!count) line(list, tr("px.noMatch"), theme.textDim);
    const inner = listWidth - 5;
    const first = shown.find((group) => group.rows.length)?.rows[0];
    if (total) for (const group of shown) {
      const name = clean(many() ? `${group.connection} · ${group.node}` : group.node);
      line(list, new StyledText([bold(fg(theme.textStrong)(name)), ...(group.offline ? [fg(theme.textDim)(" · "), fg(theme.error)(tr("px.offline"))] : [fg(theme.textDim)(` · ${group.running}/${group.total}`)])]));
      for (const row of group.rows) {
        const key = rowKey(row);
        const active = key === guestKey;
        const lit = active && focus === "guests";
        const checked = markedKeys.has(key);
        const state = guestState(row);
        const label = `${state.symbol} ${state.word}`;
        const use = row.status === "running" ? [row.cpu === null ? "" : `CPU ${percentOf(row.cpu, 1)}%`, row.memUsedBytes === null ? "" : formatBytes(row.memUsedBytes)] : [row.memTotalBytes === null ? "" : formatBytes(row.memTotalBytes)];
        // A narrow list drops the last measures instead of cutting a number in half; the detail has them all.
        const start = `${tr(`px.type.${row.type}`)} ${row.vmid}${row.thisMachine ? ` · ${tr("px.tm.mark")}` : ""}`;
        const under = use.filter(Boolean).reduce((text, part) => (`${text} · ${part}`.length <= inner - 2 ? `${text} · ${part}` : text), start);
        const mark = fg(active ? theme.accent : theme.border)(active ? "▌ " : "  ");
        const boxPrefix = markedKeys.size ? [fg(checked ? theme.accent : theme.textDim)(checked ? "■ " : "□ ")] : [];
        const boxWidth = markedKeys.size ? 2 : 0;
        const node = line(list, new StyledText([
          mark, ...boxPrefix, bold(fg(lit || checked ? theme.accent : theme.textStrong)(fit(clean(row.name) || "-", Math.max(6, inner - 3 - boxWidth - label.length)))), fg(color(state.tone))(` ${label}`),
          fg(theme.textDim)("\n"), mark, fg(theme.textDim)(fit(under, inner - 2)),
        ]), undefined, () => pickGuest(key), lit);
        // The first one brings the button and the heading over it.
        if (active && row === first) list.scrollTop = 0;
        else if (active) list.scrollChildIntoView(node);
      }
    }
  }

  /** Text cut in lines of at most `width`, at the spaces. */
  function wrapped(text: string, width: number): string[] {
    const lines = [""];
    for (const word of text.split(/\s+/).filter(Boolean)) {
      const last = lines[lines.length - 1]!;
      if (!last) lines[lines.length - 1] = word;
      else if (last.length + 1 + word.length <= width) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    return lines.flatMap((text) => text.match(new RegExp(`.{1,${width}}`, "gu")) ?? [""]);
  }

  const dateText = (iso: string | null | undefined) => (iso ? `${iso.slice(0, 16).replace("T", " ")} UTC` : tr("px.sn.noDate"));

  function paintSnapshots({ detailWidth }: ReturnType<typeof layout>) {
    const { theme } = ctx;
    const row = guest();
    const found = snapshotList();
    const failure = snapshots.key === guestKey ? snapshots.failure : undefined;
    const active = focus === "snapshots" && (mode === "browse" || mode === "filter");
    clear(snaps);
    title(snaps, detailWidth, "images", [LIFECYCLE_KEYS.panel, tr("px.sn.title"), found && !row?.template ? String(found.length) : "", focus === "snapshots" && row ? clean(row.name) : ""]);
    look(snaps, theme.accent, active);
    if (!row) return void line(snaps, tr("px.pick"), theme.textDim);
    if (row.template) return void line(snaps, tr("px.sn.template"), theme.textDim);
    if (row.status === "unknown") return void line(snaps, tr("px.sn.noState"), theme.textDim);
    const chosen = snapshot();
    const { create, rollback, remove, panel } = LIFECYCLE_KEYS;
    // With the focus on the backups, n is a new backup: this panel only offers to open.
    buttons(focus === "backups" ? [[`[${panel}] ${tr("px.sn.open")}`, () => pickSnapshot(snapName)]] : [
      [`[${create}] ${tr("px.a.snap.create")}`, openSnapshotForm],
      // Without the focus, b and d belong to nothing or to the guest: the panel only offers to open.
      ...(!chosen ? [] : focus === "snapshots" ? [
        [`[${rollback}] ${tr("px.sn.back")}`, () => beginSnapshot("rollback")], [`[${remove}] ${tr("px.sn.delete")}`, () => beginSnapshot("remove")],
      ] as Array<[string, () => void]> : [[`[${panel}] ${tr("px.sn.open")}`, () => pickSnapshot(snapName)]] as Array<[string, () => void]>),
    ], snaps);
    if (failure) {
      line(snaps, `✗ ${tr("px.c.failed")}`, theme.error);
      return paintFailure(failure, snaps);
    }
    if (!found) return void line(snaps, tr("px.sn.reading"), theme.accent);
    if (!found.length) {
      line(snaps, tr("px.sn.none"), theme.textStrong);
      return void line(snaps, tr("px.sn.noneBody"), theme.textDim);
    }
    const inner = detailWidth - 5;
    for (const item of found) {
      const picked = item.name === snapName;
      const lit = picked && focus === "snapshots";
      const right = item.vmstate ? ` ${tr("px.sn.withMemory")}` : "";
      const mark = fg(picked ? theme.accent : theme.border)(picked ? "▌ " : "  ");
      const about = `${dateText(item.createdAt)}${item.description ? ` · ${clean(item.description).replace(/\s+/g, " ")}` : ""}`;
      // The selected one shows the whole description and where it came from.
      const under = lit ? [...wrapped(about, inner - 2), ...(item.parent ? wrapped(tr("px.sn.parent", { name: clean(item.parent) }), inner - 2) : [])] : [about];
      const node = line(snaps, new StyledText([
        mark, bold(fg(lit ? theme.accent : theme.textStrong)(fit(clean(item.name), inner - 2 - right.length))), fg(theme.text)(right),
        ...under.flatMap((text) => [fg(theme.textDim)("\n"), mark, fg(theme.textDim)(fit(text, inner - 2))]),
      ]), undefined, () => pickSnapshot(item.name), lit);
      if (picked) snaps.scrollChildIntoView(node);
    }
  }

  const protection = (item: Pick<ProxmoxBackup, "protected">) => tr(item.protected ? "px.bk.protected" : "px.bk.unprotected");
  const sizeText = (bytes: number | null) => (bytes === null ? "-" : formatBytes(bytes));

  function paintBackups({ detailWidth }: ReturnType<typeof layout>) {
    const { theme } = ctx;
    const row = guest();
    const found = backupList();
    const failure = backups.key === guestKey ? backups.failure : undefined;
    const focused = focus === "backups";
    clear(backs);
    title(backs, detailWidth, "volumes", [BACKUP_KEYS.panel, tr("px.bk.title"), found ? String(found.length) : "", focused && row ? clean(row.name) : ""]);
    look(backs, theme.accent, focused && (mode === "browse" || mode === "filter"));
    if (!row) return void line(backs, tr("px.pick"), theme.textDim);
    const entries: Array<[string, () => void]> = [];
    // Without the focus, the keys of the actions belong to the snapshots or to the guest: the panel only offers to open.
    if (!focused) entries.push([`[${BACKUP_KEYS.panel}] ${tr("px.sn.open")}`, () => pickBackup(backupPick)]);
    else {
      if (row.status !== "unknown") entries.push([`[${BACKUP_KEYS.create}] ${tr("px.a.backup")}`, openBackupForm]);
      if (backup()) entries.push([`[${BACKUP_KEYS.edit}] ${tr("px.jb.edit")}`, openEditForm], [`[${BACKUP_KEYS.restore}] ${tr("px.bk.restore")}`, openRestoreForm], [`[${BACKUP_KEYS.remove}] ${tr("px.sn.delete")}`, beginBackupRemoval]);
      entries.push([`[${JOB_KEYS.panel}] ${tr("px.jb.title")}`, openJobs]);
    }
    buttons(entries, backs);
    if (failure) {
      line(backs, `✗ ${tr("px.c.failed")}`, theme.error);
      return paintFailure(failure, backs);
    }
    if (!found) return void line(backs, tr("px.bk.reading"), theme.accent);
    if (!found.length) {
      line(backs, tr("px.bk.none"), theme.textStrong);
      return void line(backs, tr("px.bk.noneBody"), theme.textDim);
    }
    const inner = detailWidth - 5;
    for (const item of found) {
      const id = backupId(item);
      const picked = id === backupPick;
      const lit = picked && focused;
      const label = ` ${protection(item)}`;
      const mark = fg(picked ? theme.accent : theme.border)(picked ? "▌ " : "  ");
      const notes = item.notes ? clean(item.notes).replace(/\s+/g, " ") : "";
      const about = [sizeText(item.size), clean(item.storage), notes].filter(Boolean).join(" · ");
      // The selected one shows the whole notes and the volume, which is its id.
      const under = lit ? [...wrapped(about, inner - 2), ...wrapped(clean(item.volid), inner - 2)] : [about];
      const node = line(backs, new StyledText([
        mark, bold(fg(lit ? theme.accent : theme.textStrong)(fit(dateText(item.createdAt), inner - 2 - label.length))), fg(item.protected ? theme.ok : theme.textDim)(label),
        ...under.flatMap((text) => [fg(theme.textDim)("\n"), mark, fg(theme.textDim)(fit(text, inner - 2))]),
      ]), undefined, () => pickBackup(id), lit);
      if (picked) backs.scrollChildIntoView(node);
    }
  }

  /** The jobs of the server. `alone` puts in the selected row what the detail would say beside it. */
  function paintJobs({ listWidth }: ReturnType<typeof layout>, alone: boolean) {
    const { theme } = ctx;
    const found = jobList();
    const failure = jobs.key === serverName ? jobs.failure : undefined;
    const names = server()?.guests ?? [];
    clear(schedules);
    title(schedules, listWidth, "clock", [JOB_KEYS.panel, tr("px.jb.title"), found ? String(found.length) : "", clean(serverName)]);
    look(schedules, theme.accent, mode === "browse" || mode === "filter");
    const chosen = schedule();
    if (found) buttons([
      [`[${JOB_KEYS.create}] ${tr("px.jb.new")}`, () => openJobForm()],
      ...(chosen ? [
        [`[${JOB_KEYS.edit}] ${tr("px.jb.edit")}`, () => openJobForm(chosen)],
        [`[${JOB_KEYS.run}] ${tr("px.a.jobRun")}`, beginJobRun],
        [`[${JOB_KEYS.toggle}] ${tr(chosen.enabled ? "px.jb.turnOff" : "px.jb.turnOn")}`, beginJobSwitch],
        [`[${JOB_KEYS.remove}] ${tr("px.sn.delete")}`, beginJobRemoval],
      ] as Array<[string, () => void]> : []),
    ], schedules);
    if (failure) {
      line(schedules, `✗ ${tr("px.c.failed")}`, theme.error);
      return paintFailure(failure, schedules, listWidth - 7);
    }
    if (!found) return void line(schedules, tr("px.jb.reading"), theme.accent);
    const { uncovered } = jobs.read!;
    if (!uncovered) line(schedules, tr("px.jb.uncoveredFailed"), theme.textDim);
    else if (uncovered.length) line(schedules, tr("px.jb.uncovered", { names: guestNames(uncovered, 6) }), theme.warn, undefined, false, listWidth - 7);
    if (!found.length) {
      line(schedules, tr("px.jb.none"), theme.textStrong);
      return void line(schedules, tr("px.jb.noneBody"), theme.textDim);
    }
    const inner = listWidth - 5;
    for (const item of found) {
      const picked = item.id === jobPick;
      const state = jobState(item);
      const label = ` ${state.symbol} ${state.word}`;
      const mark = fg(picked ? theme.accent : theme.border)(picked ? "▌ " : "  ");
      const more = picked && alone ? [
        `${tr("px.jb.covers")}: ${coversText()}`,
        ...packed([
          clean(item.storage ?? ""), modeWords(item.mode), compressWords(item.compress), item.node ? clean(item.node) : tr("px.jb.anyNode"),
          ...[["px.d.notes", item.notesTemplate], ["px.jb.comment", item.comment]].map(([name, text]) => (text ? `${tr(name as TextKey)}: ${clean(text)}` : "")),
        ], inner - 2),
      ].flatMap((text) => wrapped(text, inner - 2)) : [];
      const node = line(schedules, new StyledText([
        mark, bold(fg(picked ? theme.accent : theme.textStrong)(fit(clean(item.id), inner - 2 - label.length))), fg(color(state.tone))(label),
        ...packed(jobParts(item, names, dateText), inner - 2).flatMap((text) => [fg(theme.textDim)("\n"), mark, fg(theme.text)(fit(text, inner - 2))]),
        ...more.flatMap((text) => [fg(theme.textDim)("\n"), mark, fg(theme.textDim)(fit(text, inner - 2))]),
      ]), undefined, () => pickJob(item.id), picked);
      if (picked) schedules.scrollChildIntoView(node);
    }
  }

  /** The images of the server, by kind and, with the filter, of one kind. `alone` puts the volume in the selected row, which has no detail beside it. */
  function paintImages({ listWidth }: ReturnType<typeof layout>, alone: boolean) {
    const { theme } = ctx;
    const found = imageList();
    const rows = imageRows();
    const failure = images.key === serverName ? images.failure : undefined;
    clear(pictures);
    title(pictures, listWidth, "images", [HARDWARE_KEYS.images, tr("px.im.title"), !found ? "" : imageType ? `${rows.length}/${found.length}` : String(found.length), imageType ? tr(`px.im.kind.${imageType}`) : "", clean(serverName)]);
    look(pictures, theme.accent, mode === "browse" || mode === "filter");
    if (found) buttons([
      [`[${HARDWARE_KEYS.download}] ${tr("px.a.imageDownload")}`, () => openDownloadForm()],
      [`[${FILE_KEYS.upload}] ${tr("px.fl.a.imageUpload")}`, () => openUploadForm()],
      ...(image()?.kind === "disk" ? [[`[${FILE_KEYS.template}] ${tr("px.fl.a.imageTemplate")}`, () => openTemplateForm()] as [string, () => void]] : []),
      ...(kindsOf(found).length > 1 ? [[`[${FILE_KEYS.type}] ${tr("px.fl.type")}`, stepImageType] as [string, () => void]] : []),
      ...(image() ? [[`[${HARDWARE_KEYS.remove}] ${tr("px.sn.delete")}`, beginImageRemoval] as [string, () => void]] : []),
    ], pictures);
    if (failure) {
      line(pictures, `✗ ${tr("px.c.failed")}`, theme.error);
      return paintFailure(failure, pictures, listWidth - 7);
    }
    if (!found) return void line(pictures, tr("px.im.reading"), theme.accent);
    if (!found.length) {
      line(pictures, tr("px.im.none"), theme.textStrong);
      return void line(pictures, tr("px.im.noneBody"), theme.textDim, undefined, false, listWidth - 7);
    }
    const inner = listWidth - 5;
    for (const kind of ALL_IMAGE_KINDS) {
      const items = rows.filter((i) => i.kind === kind);
      if (!items.length) continue;
      line(pictures, new StyledText([bold(fg(theme.textStrong)(tr(`px.im.group.${kind}`))), fg(theme.textDim)(` · ${items.length}`)]));
      for (const item of items) {
        const id = imageId(item);
        const picked = id === imagePick;
        const mark = fg(picked ? theme.accent : theme.border)(picked ? "▌ " : "  ");
        const under = [`${item.format ? `${clean(item.format)} · ` : ""}${clean(item.storage)} · ${clean(item.node)} · ${sizeText(item.sizeBytes)}`, ...(picked && alone ? wrapped(clean(item.volume), inner - 2) : [])];
        const node = line(pictures, new StyledText([
          mark, bold(fg(picked ? theme.accent : theme.textStrong)(fit(clean(item.name), inner - 2))),
          ...under.flatMap((text) => [fg(theme.textDim)("\n"), mark, fg(theme.textDim)(fit(text, inner - 2))]),
        ]), undefined, () => pickImage(id), picked);
        // The first one brings the buttons and the heading over it.
        if (picked && item === rows[0]) pictures.scrollTop = 0;
        else if (picked) pictures.scrollChildIntoView(node);
      }
    }
  }

  /** The interfaces of the node, by type. `alone` puts under the selected one what the detail would say beside it. */
  function paintNetwork({ listWidth }: ReturnType<typeof layout>, alone: boolean) {
    const { theme } = ctx;
    const width = listWidth - 7;
    const state = netState();
    const all = netAll();
    const shown = netRows();
    clear(wires);
    title(wires, listWidth, "network", [NETWORK_KEYS.panel, tr("px.nt.title"), clean(netNode), netList() ? (netType ? `${shown.length}/${all.length}` : String(all.length)) : "", netType ? typeWord(netType) : ""]);
    look(wires, theme.accent, (mode === "browse" || mode === "filter") && !netWaits);
    const chosen = netRow();
    const entries: Array<[string, () => void]> = [];
    if (state) entries.push([`[${NETWORK_KEYS.create}] ${tr("px.nt.new")}`, openNetworkKindForm]);
    if (chosen && !changeRefusal(chosen)) entries.push([`[${NETWORK_KEYS.edit}] ${tr("px.jb.edit")}`, () => openNetworkForm(chosen.type, chosen)]);
    if (chosen && !removalRefusal(chosen)) entries.push([`[${NETWORK_KEYS.remove}] ${tr("px.a.remove")}`, beginNetworkRemoval]);
    if (state && !waits.visible) entries.push([`[Tab] ${tr("px.nt.see")}`, () => showWaits(true)]);
    if ((server()?.nodes.length ?? 0) > 1) entries.push(["[←]", () => stepNode(-1)], [`[→] ${tr("px.nt.nextNode")}`, () => stepNode(1)]);
    if (entries.length) buttons(entries, wires);
    const failure = netFailure();
    if (failure) {
      line(wires, `✗ ${tr("px.c.failed")}`, theme.error);
      return paintFailure(failure, wires, width);
    }
    if (!netNode) return void line(wires, tr("px.nt.noNodes"), theme.textDim);
    if (!netOnline()) {
      line(wires, tr("px.offline"), theme.error);
      line(wires, tr("px.nt.offline", { node: clean(netNode) }), theme.textStrong, undefined, false, width);
      return void line(wires, tr("px.nt.offlineBody"), theme.textDim, undefined, false, width);
    }
    if (!state) return void line(wires, tr("px.nt.reading"), theme.accent);
    if (state.pending) line(wires, `! ${tr("px.nt.hasPending", { node: clean(netNode) })}`, theme.warn, undefined, false, width);
    else if (!waits.visible) line(wires, state.pendingKnown ? `✓ ${tr("px.nt.noneShort")}` : `! ${tr("px.nt.unknownShort")}`, state.pendingKnown ? theme.textDim : theme.warn, undefined, false, width);
    if (!all.length) {
      line(wires, tr("px.nt.empty", { node: clean(netNode) }), theme.textStrong, undefined, false, width);
      return void line(wires, tr("px.nt.emptyBody"), theme.textDim, undefined, false, width);
    }
    if (!state.management.length) line(wires, `! ${tr("px.nt.noManagement")}`, theme.warn, undefined, false, width);
    if (!all.some((row) => row.type === "bridge")) line(wires, `! ${tr("px.nt.noBridge")}`, theme.warn, undefined, false, width);
    const inner = listWidth - 5;
    for (const type of TYPE_ORDER) {
      const items = shown.filter((row) => row.type === type);
      if (!items.length) continue;
      line(wires, new StyledText([bold(fg(theme.textStrong)(typeWord(type))), fg(theme.textDim)(` · ${items.length}`)]));
      for (const row of items) {
        const picked = row.name === netPick;
        const look = interfaceState(row);
        const label = ` ${look.symbol} ${look.word}`;
        const mark = fg(picked ? theme.accent : theme.border)(picked ? "▌ " : "  ");
        const marks = interfaceMarks(row);
        const under = packed(interfaceParts(row), inner - 2).flatMap((text) => [fg(theme.textDim)("\n"), mark, fg(theme.textDim)(fit(text, inner - 2))]);
        const signs = marks.flatMap(({ text, tone }, i) => [fg(theme.textDim)(i ? "  " : ""), fg(tone === undefined ? theme.accentSecondary : color(tone))(text)]);
        const used = marks.reduce((sum, { text }, i) => sum + text.length + (i ? 2 : 0), 0);
        const node = line(wires, new StyledText([
          mark, bold(fg(picked ? theme.accent : theme.textStrong)(fit(clean(row.name), inner - 2 - label.length))), fg(color(look.tone))(label),
          ...under, ...(marks.length ? [fg(theme.textDim)("\n"), mark, ...signs, fg(theme.textDim)(" ".repeat(Math.max(0, inner - 2 - used)))] : []),
        ]), undefined, () => pickInterface(row.name), picked);
        if (picked && alone) {
          const more = new BoxRenderable(ctx.renderer, { flexDirection: "column", flexShrink: 0, paddingLeft: 2 });
          wires.add(more);
          paintInterface(row, more, width - 2);
        }
        const at = `${netKey()}/${row.name}/${alone}`;
        if (!picked || at === netAt) continue;
        netAt = at;
        // The first one brings the buttons and the heading over it; with its fields under it, another one goes to the top.
        if (row === shown[0]) wires.scrollTop = 0;
        else wires.scrollChildIntoView(node, { align: alone ? "start" : "nearest" });
      }
    }
  }

  /** The fields of an interface, who uses it and why some action is not offered. */
  function paintInterface(row: NetworkInterface, panel: BoxRenderable, width: number) {
    const { theme } = ctx;
    if (row.management) line(panel, `! ${tr("px.nt.isManagement", { node: clean(row.node) })}`, theme.warn, undefined, false, width);
    if (row.pending) line(panel, `! ${tr("px.nt.isPending")}`, theme.warn, undefined, false, width);
    for (const { label, value, tone } of interfaceLines(row)) field(label, wrapped(value, width - 15).join("\n"), tone, panel);
    if (netUse.key !== `${netKey()}/${row.name}`) field("px.nt.usedBy", tr("px.nt.useReading"), "dim", panel);
    else if (netUse.failure) field("px.nt.usedBy", failureText(netUse.failure).cause, "warn", panel);
    else for (const { label, value, tone } of useLines(netUse.use!)) field(label, wrapped(value, width - 15).join("\n"), tone, panel);
    const why = changeRefusal(row) ?? (row.management ? undefined : removalRefusal(row));
    if (why) line(panel, why, theme.textDim, undefined, false, width);
  }

  function paintInterfaceDetail() {
    const row = netRow();
    if (row) return paintInterface(row, detail, detailWidth - 7);
    line(detail, netState() ? "-" : tr("px.nt.reading"), ctx.theme.textDim);
  }

  /** The storages the server defines. `alone` puts under the selected one what the detail would say beside it. */
  function paintStores({ listWidth }: ReturnType<typeof layout>, alone: boolean) {
    const { theme } = ctx;
    const width = listWidth - 7;
    const all = storeAll();
    const shown = storeRows();
    const found = stores.key === serverName ? stores.list : undefined;
    clear(shelves);
    title(shelves, listWidth, "volumes", [STORAGE_KEYS.panel, tr("px.sg.title"), storeType ? "" : clean(serverName), found ? (storeType ? `${shown.length}/${all.length}` : String(all.length)) : "", storeType ? storageTypeWord(storeType) : ""]);
    look(shelves, theme.accent, mode === "browse" || mode === "filter");
    const chosen = storeRow();
    const entries: Array<[string, () => void]> = found ? [[`[${STORAGE_KEYS.create}] ${tr("px.sg.new")}`, openStorageKindForm]] : [];
    if (chosen && !storageChangeRefusal(chosen)) entries.push([`[${STORAGE_KEYS.edit}] ${tr("px.jb.edit")}`, () => openStorageForm(chosen.type as EditableStorageType, chosen)]);
    if (chosen && !storageRemovalRefusal(chosen)) entries.push([`[${STORAGE_KEYS.remove}] ${tr("px.a.remove")}`, beginStorageRemoval]);
    if (entries.length) buttons(entries, shelves);
    if (stores.key === serverName && stores.failure) {
      line(shelves, `✗ ${tr("px.c.failed")}`, theme.error);
      return paintFailure(stores.failure, shelves, width);
    }
    if (!found) return void line(shelves, tr("px.sg.reading"), theme.accent);
    if (found.offlineNodes.length) line(shelves, `! ${tr("px.sg.offline", { names: found.offlineNodes.map(clean).join(", ") })}`, theme.warn, undefined, false, width);
    if (found.nodesNotRead.length) line(shelves, `! ${tr("px.sg.notRead", { names: found.nodesNotRead.map(clean).join(", ") })}`, theme.warn, undefined, false, width);
    const inner = listWidth - 5;
    const cells = Math.max(8, Math.min(24, inner - 34));
    for (const row of shown) {
      const picked = row.name === storePick;
      const state = storageState(row);
      const label = ` ${state.symbol} ${state.word}`;
      const mark = fg(picked ? theme.accent : theme.border)(picked ? "▌ " : "  ");
      const next = fg(theme.textDim)("\n");
      const use = storageUse(row);
      const under = wrapped(storageParts(row).join(" · "), inner - 2).flatMap((text) => [next, mark, fg(theme.textDim)(fit(text, inner - 2))]);
      const measure = [next, mark, ...bar(use?.used ?? null, use?.total ?? null, cells), fg(theme.textDim)(fit(use ? `  ${sizes(use.used, use.total)}` : "", inner - 2 - cells - 5))];
      const marks = storageMarks(row);
      const used = marks.reduce((sum, { text }, i) => sum + text.length + (i ? 2 : 0), 0);
      const signs = marks.flatMap(({ text, tone }, i) => [fg(theme.textDim)(i ? "  " : ""), fg(tone === undefined ? theme.accentSecondary : color(tone))(text)]);
      const node = line(shelves, new StyledText([
        mark, bold(fg(picked ? theme.accent : theme.textStrong)(fit(clean(row.name), inner - 2 - label.length))), fg(color(state.tone))(label),
        ...under, ...measure, ...(marks.length ? [next, mark, ...signs, fg(theme.textDim)(" ".repeat(Math.max(0, inner - 2 - used)))] : []),
      ]), undefined, () => pickStorage(row.name), picked);
      if (picked && alone) {
        const more = new BoxRenderable(ctx.renderer, { flexDirection: "column", flexShrink: 0, paddingLeft: 2 });
        shelves.add(more);
        paintStorage(row, more, width - 2);
      }
      const at = `${serverName}/${row.name}/${alone}`;
      // Off the screen, under a plan, there is nothing to scroll yet.
      if (!picked || !shelves.visible || at === storeAt) continue;
      storeAt = at;
      // The first one brings the buttons over it; with its fields under it, another one goes to the top.
      if (row === shown[0]) shelves.scrollTop = 0;
      else shelves.scrollChildIntoView(node, { align: alone ? "start" : "nearest" });
    }
  }

  /** The use of a storage on each node, its definition, who uses it and why some action is not offered. */
  function paintStorage(row: StorageDefinition, panel: BoxRenderable, width: number) {
    const { theme } = ctx;
    const rows = (lines: Line[]) => { for (const { label, value, tone } of lines) field(label, wrapped(value, width - 15).join("\n"), tone, panel); };
    const cells = Math.max(6, Math.min(24, width - 15 - 27));
    for (const { node, active, used, total } of row.usage) {
      field(clean(node) as TextKey, active ? [...bar(used, total, cells), fg(theme.textDim)(`  ${sizes(used, total)}`)] : tr("px.inactive"), active ? undefined : "error", panel);
    }
    rows(definitionLines(row));
    if (storeUse.key !== `${serverName}/${row.name}`) field("px.nt.usedBy", tr("px.nt.useReading"), "dim", panel);
    else if (storeUse.failure) field("px.nt.usedBy", failureText(storeUse.failure).cause, "warn", panel);
    else rows(storageUseLines(storeUse.detail!.usedBy));
    const why = storageRemovalRefusal(row);
    if (why) line(panel, why, theme.textDim, undefined, false, width);
  }

  function paintStorageDetail() {
    const row = storeRow();
    if (!row) return void line(detail, stores.key === serverName ? "-" : tr("px.sg.reading"), ctx.theme.textDim);
    const state = storageState(row);
    field("px.d.state", `${state.symbol} ${state.word}`, state.tone);
    paintStorage(row, detail, detailWidth - 7);
  }

  /** What is in effect: each path with its privileges by area. */
  function paintHeld(shown: NonNullable<typeof held>, listWidth: number) {
    const { theme, renderer } = ctx;
    const width = listWidth - 7;
    const name = clean(shown.name);
    clear(people);
    title(people, listWidth, "peers", [ACCESS_KEYS.effective, tr("px.ac.effective"), name, clean(shown.path)]);
    look(people, theme.accent, mode === "browse");
    buttons([[`[${ACCESS_KEYS.filter}] ${tr("px.ac.path")}`, openHeldPath], [tr("px.co.close"), closeHeld]], people);
    if (shown.failure) {
      line(people, `✗ ${tr("px.c.failed")}`, theme.error);
      return paintFailure(shown.failure, people, width);
    }
    if (!shown.found) return void line(people, tr("px.ac.reading.effective"), theme.accent);
    const paths = effectiveLines(shown.found);
    if (!paths.length) {
      line(people, tr(shown.path ? "px.ac.nothingOn" : "px.ac.nothing", { name, path: clean(shown.path) }), theme.textStrong, undefined, false, width);
      return void line(people, tr("px.ac.nothingBody"), theme.textDim, undefined, false, width);
    }
    line(people, tr("px.ac.effectiveAbout"), theme.textDim, undefined, false, width);
    for (const { path, lines } of paths) {
      line(people, path, theme.textStrong, undefined, false, width);
      const under = new BoxRenderable(renderer, { flexDirection: "column", flexShrink: 0, paddingLeft: 2 });
      people.add(under);
      for (const { label, value, tone } of lines) field(label, wrapped(value, width - 17).join("\n"), tone, under);
    }
  }

  /** One list of the access. `alone` puts under the selected line what the detail would say beside it. */
  function paintAccess({ listWidth }: ReturnType<typeof layout>, alone: boolean) {
    if (held && (mode === "browse" || mode === "filter")) return paintHeld(held, listWidth);
    const { theme, renderer } = ctx;
    const width = listWidth - 7;
    const found = accessRead();
    const shown = accessRows();
    const total = found?.items.length ?? 0;
    clear(people);
    title(people, listWidth, "peers", [ACCESS_KEYS.panel, tr("px.ac.title"), clean(serverName), tr(`px.ac.tab.${accessTab}`), found ? (accessText.trim() ? `${shown.length}/${total}` : String(total)) : ""]);
    look(people, theme.accent, mode === "browse" || mode === "filter");
    const tabs = new BoxRenderable(renderer, { flexDirection: "row", flexWrap: "wrap", columnGap: 2, flexShrink: 0 });
    for (const tab of ACCESS_TABS) {
      const on = tab === accessTab;
      const node = new TextRenderable(renderer, { content: `${on ? "◉" : "○"} ${tr(`px.ac.tab.${tab}`)}`, fg: on ? theme.accent : theme.text, bg: theme.surface, flexShrink: 0, wrapMode: "none", selectable: false });
      node.onMouseDown = (event) => { event.stopPropagation(); showAccess(tab); };
      tabs.add(node);
    }
    people.add(tabs);
    const chosen = accessRow();
    const entries: Array<[string, () => void]> = found ? [[`[${ACCESS_KEYS.create}] ${tr(`px.ac.new.${accessTab}`)}`, () => openAccessForm()]] : [];
    if (chosen && !accessChangeRefusal(chosen)) entries.push([`[${ACCESS_KEYS.edit}] ${tr("px.jb.edit")}`, () => openAccessForm(chosen)]);
    if (chosen && !accessRemovalRefusal(chosen)) entries.push([`[${ACCESS_KEYS.remove}] ${tr(accessTab === "permissions" ? "px.ac.take" : "px.a.remove")}`, beginAccessRemoval]);
    if (accessHasEffective(chosen)) entries.push([`[${ACCESS_KEYS.effective}] ${tr("px.ac.effective")}`, () => openHeld(accessId(chosen!))]);
    if (entries.length) buttons(entries, people);
    if (accessLost()) {
      line(people, `✗ ${tr("px.c.failed")}`, theme.error);
      return paintFailure(access.failure!, people, width);
    }
    if (!found) return void line(people, tr(`px.ac.reading.${accessTab}`), theme.accent);
    if (accessText.trim()) line(people, `/${clean(accessText)}`, theme.textDim);
    if (!found.complete) line(people, `! ${tr("px.ac.partial")}`, theme.warn, undefined, false, width);
    if (!total) {
      line(people, tr(`px.ac.empty.${accessTab}`), theme.textStrong);
      return void line(people, tr(`px.ac.emptyBody.${accessTab}`), theme.textDim, undefined, false, width);
    }
    if (!shown.length) return void line(people, tr("px.noMatch"), theme.textDim, undefined, false, width);
    const inner = listWidth - 5;
    for (const item of shown) {
      const id = accessId(item);
      const picked = id === accessPick[accessTab];
      const state = accessState(item);
      const label = ` ${state.symbol} ${state.word}`;
      const mark = fg(picked ? theme.accent : theme.border)(picked ? "▌ " : "  ");
      const next = fg(theme.textDim)("\n");
      // A value stays beside its label: the line only breaks between two parts.
      const parts = accessParts(item).reduce<string[]>((lines, part) => {
        const longer = lines.length ? `${lines.at(-1)} · ${part}` : part;
        return lines.length && longer.length <= inner - 2 ? [...lines.slice(0, -1), longer] : [...lines, part];
      }, []);
      const under = parts.slice(0, 2).flatMap((text) => [next, mark, fg(theme.textDim)(fit(text, inner - 2))]);
      const signs = accessMarks(item).flatMap(({ text, tone }) => [next, mark, fg(tone === undefined ? theme.accentSecondary : color(tone))(fit(text, inner - 2))]);
      const node = line(people, new StyledText([
        mark, bold(fg(picked ? theme.accent : theme.textStrong)(fit(clean(accessName(item)), inner - 2 - label.length))), fg(color(state.tone))(label), ...under, ...signs,
      ]), undefined, () => pickAccess(id), picked);
      if (picked && alone) {
        const more = new BoxRenderable(renderer, { flexDirection: "column", flexShrink: 0, paddingLeft: 2 });
        people.add(more);
        paintAccessItem(item, more, width - 2);
      }
      const at = `${accessKey()}/${id}/${alone}`;
      // Off the screen, under a plan, there is nothing to scroll yet.
      if (!picked || !people.visible || at === accessAt) continue;
      accessAt = at;
      // The first one brings the lists and the buttons over it; with its fields under it, another one goes to the top.
      if (item === shown[0]) people.scrollTop = 0;
      else people.scrollChildIntoView(node, { align: alone ? "start" : "nearest" });
    }
  }

  /** The fields of a line of the access, what is read apart and why some action is not offered. */
  function paintAccessItem(item: AccessItem, panel: BoxRenderable, width: number) {
    const { theme } = ctx;
    const rows = (lines: Line[]) => { for (const { label, value, tone } of lines) field(label, wrapped(value, width - 15).join("\n"), tone, panel); };
    rows(accessLines(item));
    if (accessHasMore(item)) {
      const label: TextKey = item.tab === "users" ? "px.ac.tab.permissions" : "px.ac.usedIn";
      if (accessMore.key !== accessMoreKey(item)) field(label, tr("px.nt.useReading"), "dim", panel);
      else if (accessMore.failure) field(label, failureText(accessMore.failure).cause, "warn", panel);
      else rows(accessMoreLines(accessMore.found!));
    }
    const why = accessRemovalRefusal(item);
    if (why) line(panel, why, theme.textDim, undefined, false, width);
  }

  function paintAccessDetail() {
    const item = accessRow();
    if (!item) return void line(detail, accessRead() ? "-" : tr(`px.ac.reading.${accessTab}`), ctx.theme.textDim);
    const state = accessState(item);
    field("px.d.state", `${state.symbol} ${state.word}`, state.tone);
    paintAccessItem(item, detail, detailWidth - 7);
  }

  /** Choices side by side, the open one marked. */
  function chips(entries: Array<{ label: string; on: boolean; click: () => void }>, panel: BoxRenderable) {
    const { theme, renderer } = ctx;
    const box = new BoxRenderable(renderer, { flexDirection: "row", flexWrap: "wrap", columnGap: 2, flexShrink: 0 });
    for (const { label, on, click } of entries) {
      const node = new TextRenderable(renderer, { content: `${on ? "◉" : "○"} ${label}`, fg: on ? theme.accent : theme.text, bg: theme.surface, flexShrink: 0, wrapMode: "none", selectable: false });
      node.onMouseDown = (event) => { event.stopPropagation(); click(); };
      box.add(node);
    }
    panel.add(box);
  }

  /** What can be done in the list of the firewall and with its selected line. */
  function wallButtons(item: WallItem | undefined): Array<[string, () => void]> {
    const found = wallRead();
    const button = (key: string, text: TextKey, click: () => void): [string, () => void] => [`[${key}] ${tr(text)}`, click];
    const { create, edit, remove, up, down, toggle, log, entryAdd, entryRemove } = WALL_KEYS;
    return [
      ...(wallGroup ? [button("Esc", "px.fw.toGroups", closeWallGroup)] : []),
      ...(found && wallTab !== "options" ? [button(create, `px.fw.new.${wallTab}`, openNewWall)] : []),
      ...(item && !wallChangeRefusal(item) ? [button(edit, wallTab === "options" ? "px.fw.editOptions" : "px.jb.edit", editWall)] : []),
      ...(item?.tab === "groups" ? [button("Enter", "px.fw.seeRules", () => openWallGroup(item.entry.group))] : []),
      ...(item?.tab === "ipsets" ? [button(entryAdd, "px.fw.new.entry", () => openWallForm({ what: "entry", set: item.entry.name })), ...(item.entry.entries ? [button(entryRemove, "px.fw.takeEntry", () => openWallForm({ what: "take", set: item.entry.name }))] : [])] : []),
      ...(item?.tab === "rules" ? [button(up, "px.fw.up", () => moveRule(-1)), button(down, "px.fw.down", () => moveRule(1)), button(toggle, item.entry.enabled ? "px.fw.turnOff" : "px.fw.turnOn", switchWall)] : []),
      ...(item?.tab === "options" ? [button(toggle, wallState()?.summary.enabled ? "px.fw.fwOff" : "px.fw.fwOn", switchWall)] : []),
      ...(item && item.tab !== "options" ? [button(remove, "px.a.remove", beginWallRemoval)] : []),
      ...(wallLevel.kind === "cluster" ? [] : [button(log, "px.fw.logShow", openWallLog)]),
    ];
  }

  /** One list of the firewall of a level, under its state. `alone` puts under the selected line what the detail would say beside it. */
  function paintWall({ listWidth }: ReturnType<typeof layout>, alone: boolean) {
    const { theme, renderer } = ctx;
    const width = listWidth - 7;
    const browsing = mode === "browse" || mode === "filter";
    clear(walls);
    look(walls, theme.accent, browsing);
    if (wallLog && browsing) return paintWallLog(wallLog, listWidth);
    const found = wallRead();
    const shown = wallRows();
    const total = found?.items.length ?? 0;
    const count = !found || wallTab === "options" ? "" : wallText.trim() ? `${shown.length}/${total}` : String(total);
    const parts = wallGroup ? [WALL_KEYS.panel, tr("px.fw.title"), wallNameOf(wallScope()), count] : [WALL_KEYS.panel, tr("px.fw.title"), tr(`px.fw.tab.${wallTab}`), count, wallNameOf(wallLevel)];
    // The server is also marked in its own panel: it only comes along where there is room.
    const whole = [...parts, clean(serverName)];
    title(walls, listWidth, "security", whole.filter(Boolean).join(" · ").length <= listWidth - 9 ? whole : parts);
    const names = (server()?.nodes ?? []).length;
    chips(wallLevels().map((level) => ({ label: fit(wallNameOf(level), 34).trimEnd(), on: scopeId(level) === scopeId(wallLevel), click: () => showWallLevel(level) })), walls);
    if (wallLevel.kind === "node" && names > 1) buttons([[`[${WALL_KEYS.node}] ${tr("px.fw.otherNode")}`, stepWallNode]], walls);
    chips(wallTabs(wallLevel).map((tab) => ({ label: tr(`px.fw.tab.${tab}`), on: tab === (wallGroup ? "groups" : wallTab), click: () => showWallTab(tab) })), walls);
    const offline = wallOffline();
    if (offline) {
      line(walls, `✗ ${tr("px.fw.offline", { name: clean(offline) })}`, theme.error, undefined, false, width);
      return void line(walls, tr("px.fw.offlineBody"), theme.textDim, undefined, false, width);
    }
    const state = wallState();
    const broken = wallBroken();
    if (state) {
      // A policy stays beside the word of it: the line only breaks between two parts.
      const lines: Array<ReturnType<typeof wallStateParts>> = [];
      for (const part of wallStateParts(state.summary)) {
        const last = lines.at(-1);
        if (last && last.reduce((sum, { text }) => sum + text.length + 3, 0) + part.text.length <= width) last.push(part);
        else lines.push([part]);
      }
      for (const entry of lines) line(walls, new StyledText(entry.flatMap(({ text, tone }, i) => [fg(theme.textDim)(i ? " · " : ""), fg(color(tone))(text)])));
      for (const { text, tone } of wallNotices(state)) line(walls, text, color(tone), undefined, false, width);
    } else if (wallNow.key === wallLevelKey() && wallNow.failure && !broken) line(walls, `! ${tr("px.fw.unread")}: ${failureText(wallNow.failure).cause}`, theme.warn, undefined, false, width);
    if (broken) {
      line(walls, `✗ ${tr("px.c.failed")}`, theme.error);
      return paintFailure(broken, walls, width);
    }
    const entries = wallButtons(wallRow());
    if (entries.length) buttons(entries, walls);
    if (!found) return void line(walls, tr("px.fw.reading"), theme.accent);
    if (wallText.trim()) line(walls, `/${clean(wallText)}`, theme.textDim);
    if (!total && wallTab !== "options") {
      line(walls, tr(wallGroup ? "px.fw.groupEmpty" : `px.fw.empty.${wallTab}`), theme.textStrong, undefined, false, width);
      return void (wallGroup || line(walls, tr(`px.fw.emptyBody.${wallTab}`), theme.textDim, undefined, false, width));
    }
    if (!shown.length) return void line(walls, tr("px.noMatch"), theme.textDim, undefined, false, width);
    const inner = listWidth - 5;
    const columns = shown.flatMap((item) => (item.tab === "rules" ? [ruleColumns(item.entry)] : []));
    const [posWidth, directionWidth, actionWidth] = [String(total - 1).length + 1, ...(["direction", "action"] as const).map((name) => Math.max(0, ...columns.map((c) => c[name].length)) + 1)] as [number, number, number];
    for (const item of shown) {
      const id = wallId(item);
      const picked = id === wallPicks[wallKey()];
      const look = wallItemState(item);
      const label = ` ${look.symbol} ${look.word}`;
      const mark = fg(picked ? theme.accent : theme.border)(picked ? "▌ " : "  ");
      const next = fg(theme.textDim)("\n");
      const strong = picked ? theme.accent : theme.textStrong;
      const room = inner - 2 - label.length;
      const head: TextChunk[] = [];
      const below: TextChunk[] = [];
      if (item.tab === "rules") {
        const { direction, action, tone, match } = ruleColumns(item.entry);
        const taken = posWidth + directionWidth + actionWidth;
        const beside = room - taken >= 24;
        head.push(bold(fg(strong)(id.padEnd(posWidth))), fg(theme.text)(direction.padEnd(directionWidth)), bold(fg(color(tone))(action.padEnd(actionWidth))), fg(theme.textStrong)(fit(beside ? match : "", Math.max(0, room - taken))));
        if (!beside) below.push(next, mark, fg(theme.textStrong)(fit(match, inner - 2)));
      } else head.push(bold(fg(strong)(fit(clean(wallName(item)), room))));
      const under = wallParts(item).reduce<string[]>((lines, part) => {
        const longer = lines.length ? `${lines.at(-1)} · ${part}` : part;
        return lines.length && longer.length <= inner - 2 ? [...lines.slice(0, -1), longer] : [...lines, part];
      }, []).slice(0, 2).flatMap((text) => [next, mark, fg(theme.textDim)(fit(text, inner - 2))]);
      const signs = wallMarks(item).flatMap(({ text, tone }) => [next, mark, fg(tone === undefined ? theme.accentSecondary : color(tone))(fit(text, inner - 2))]);
      const node = line(walls, new StyledText([mark, ...head, fg(color(look.tone))(label), ...below, ...under, ...signs]), undefined, () => pickWall(id), picked);
      if (picked && alone) {
        const more = new BoxRenderable(renderer, { flexDirection: "column", flexShrink: 0, paddingLeft: 2 });
        walls.add(more);
        paintWallItem(item, more, width - 2);
      }
      const at = `${wallKey()}/${id}/${alone}`;
      if (!picked || !walls.visible || at === wallAt) continue;
      wallAt = at;
      if (item === shown[0]) walls.scrollTop = 0;
      else walls.scrollChildIntoView(node, { align: alone ? "start" : "nearest" });
    }
  }

  /** The fields of a line of the firewall, and the rules or the entries that are read apart. */
  function paintWallItem(item: WallItem, panel: BoxRenderable, width: number) {
    const rows = (lines: Line[]) => { for (const { label, value, tone } of lines) field(label, wrapped(value, width - 15).join("\n"), tone, panel); };
    rows(wallLines(item, wallLevel.kind, wallRead()?.notRead));
    if (!wallHasMore(item)) return;
    const label: TextKey = item.tab === "groups" ? "px.fw.tab.rules" : "px.fw.entries";
    if (wallMore.key !== wallMoreKey(item)) field(label, tr("px.nt.useReading"), "dim", panel);
    else if (wallMore.failure) field(label, failureText(wallMore.failure).cause, "warn", panel);
    else rows(wallMoreLines(wallMore.found!));
  }

  function paintWallDetail() {
    const item = wallRow();
    if (!item) return void line(detail, wallRead() ? "-" : tr("px.fw.reading"), ctx.theme.textDim);
    const state = wallItemState(item);
    field("px.d.state", `${state.symbol} ${state.word}`, state.tone);
    paintWallItem(item, detail, detailWidth - 7);
  }

  /** The last lines of the log of the level, over its lists. */
  function paintWallLog({ lines, failure }: NonNullable<typeof wallLog>, listWidth: number) {
    const { theme, renderer } = ctx;
    title(walls, listWidth, "logs", [WALL_KEYS.panel, tr("px.fw.logTitle"), wallNameOf(wallLevel), lines ? String(lines.length) : ""]);
    buttons([[tr("px.co.close"), closeWallLog], [`[u] ${tr("px.fw.logAgain")}`, openWallLog]], walls);
    if (failure) {
      line(walls, `✗ ${tr("px.c.failed")}`, theme.error);
      return paintFailure(failure, walls, listWidth - 7);
    }
    if (!lines) return void line(walls, tr("px.fw.logReading"), theme.accent);
    if (!lines.length) return void line(walls, tr("px.fw.logEmpty"), theme.textDim, undefined, false, listWidth - 7);
    walls.add(new TextRenderable(renderer, { content: lines.join("\n"), fg: theme.text, bg: theme.surface, wrapMode: "char", flexShrink: 0 }));
  }

  /** What can be done in the list of the cluster and with its selected line. */
  function clusterButtons(item: ClusterItem | undefined): Array<[string, () => void]> {
    const state = clusterState();
    const found = clusterRead();
    const button = (key: string, text: TextKey, click: () => void): [string, () => void] => [`[${key}] ${tr(text)}`, click];
    const { create, edit, remove, migrate, relocate, join } = CLUSTER_KEYS;
    if (clusterTab === "nodes") {
      if (!state) return [];
      if (!state.clustered) return [button(create, "px.clu.a.clusterCreate", openNewCluster), button(join, "px.clu.a.clusterJoin", openJoin)];
      return [button(join, "px.clu.joinData", openJoin), ...(item?.tab === "nodes" && !nodeRemovalRefusal(item.entry) ? [button(remove, "px.clu.removeNode", beginClusterRemoval)] : [])];
    }
    return [
      ...(found?.supported && (clusterTab === "ha" || clusterTab === "groups") ? [button(create, `px.clu.new.${clusterTab}`, openNewCluster)] : []),
      ...(item ? [button(edit, item.tab === "options" ? "px.clu.editOptions" : "px.jb.edit", editCluster)] : []),
      ...(item?.tab === "ha" ? [button(migrate, "px.clu.a.haMigrate", () => moveMachine("haMigrate")), button(relocate, "px.clu.a.haRelocate", () => moveMachine("haRelocate"))] : []),
      ...(item && item.tab !== "options" ? [button(remove, item.tab === "ha" ? "px.clu.take" : "px.a.remove", beginClusterRemoval)] : []),
    ];
  }

  /** The quorum and the votes of the cluster or, on a server alone, that there is none. */
  function paintQuorum(state: ClusterStatus, width: number) {
    const { theme } = ctx;
    if (!state.clustered) {
      line(quorum, `○ ${tr("px.clu.alone")}`, theme.textStrong, undefined, false, width);
      if (clusterTab === "nodes") line(quorum, tr("px.clu.aloneBody"), theme.textDim, undefined, false, width);
      return;
    }
    const look = quorumLook(state);
    const head = `${look.symbol} ${look.word}`;
    const shown = [fg(color(look.tone))(fit(head, Math.min(head.length, width)))];
    if (state.votes) {
      const { total, expected, needed } = state.votes;
      const label = `${tr("px.clu.votes")} `;
      const tally = [fg(theme.textDim)(label), ...meter(theme, total, expected, 12, color(look.tone)), fg(theme.textStrong)(` ${total}/${expected}`)];
      const beside = head.length + label.length + 22 <= width;
      line(quorum, new StyledText([...shown, fg(theme.textDim)(beside ? "   " : "\n"), ...tally]));
      if (!state.quorate) line(quorum, `! ${tr("px.clu.noQuorum", { needed })}`, theme.warn, undefined, false, width);
    } else line(quorum, new StyledText(shown));
  }

  /** The files of cloud-init of the server. `alone` puts under the selected one what the detail would say beside it. */
  function paintSnippets({ listWidth }: ReturnType<typeof layout>, alone: boolean) {
    const { theme, renderer } = ctx;
    const width = listWidth - 7;
    const found = snippetsRead();
    const shown = snippetRows();
    const total = found?.snippets.length ?? 0;
    clear(papers);
    look(papers, theme.accent, mode === "browse" || mode === "filter");
    title(papers, listWidth, "details", [FILE_KEYS.panel, tr("px.fl.title"), !found ? "" : snippetText.trim() ? `${shown.length}/${total}` : String(total), clean(serverName)]);
    const failure = snippets.key === serverName ? snippets.failure : undefined;
    if (failure) {
      line(papers, `✗ ${tr("px.c.failed")}`, theme.error);
      return paintFailure(failure, papers, width);
    }
    if (!found) return void line(papers, tr("px.fl.reading"), theme.accent);
    const [create, edit] = [`[${FILE_KEYS.create}] ${tr("px.fl.new")}`, `[${FILE_KEYS.edit}] ${tr("px.fl.update")}`];
    const drop: Array<[string, () => void]> = snippetRow() ? [[`[${FILE_KEYS.remove}] ${tr("px.a.remove")}`, beginSnippetRemoval]] : [];
    if (found.configured && onNode()) buttons([[create, () => openSnippetForm()], ...(snippetRow() ? [[edit, () => openSnippetForm(snippetRow())] as [string, () => void]] : []), ...drop], papers);
    else if (found.configured) {
      if (drop.length) buttons(drop, papers);
      marked(papers, "○", `${[create, ...(snippetRow() ? [edit] : [])].join(" · ")} · ${tr("px.fl.localOnly")}`, theme.textDim, () => openSnippetForm());
    }
    if (!found.configured) {
      line(papers, tr("px.fl.off"), theme.textStrong, undefined, false, width);
      line(papers, tr("px.fl.offBody"), theme.textDim, undefined, false, width);
      if (found.hint) line(papers, found.hint, theme.accent, undefined, false, width);
      return;
    }
    if (snippetText.trim()) line(papers, `/${clean(snippetText)}`, theme.textDim);
    if (found.unchecked.length) line(papers, `! ${tr("px.fl.unchecked", { ids: found.unchecked.join(", ") })}`, theme.warn, undefined, false, width);
    if (!total) {
      line(papers, tr("px.fl.none"), theme.textStrong, undefined, false, width);
      return void line(papers, tr(onNode() ? "px.fl.noneBody" : "px.fl.hidden"), theme.textDim, undefined, false, width);
    }
    if (!shown.length) return void line(papers, tr("px.noMatch"), theme.textDim, undefined, false, width);
    const inner = listWidth - 5;
    for (const item of shown) {
      const id = snippetId(item);
      const picked = id === snippetPick;
      const { symbol, word, tone } = snippetState(item);
      const label = ` ${symbol} ${word}`;
      const mark = fg(picked ? theme.accent : theme.border)(picked ? "▌ " : "  ");
      const node = line(papers, new StyledText([mark, bold(fg(picked ? theme.accent : theme.textStrong)(fit(clean(item.name), inner - 2 - label.length))), fg(color(tone))(label), fg(theme.textDim)("\n"), mark, fg(theme.textDim)(fit(snippetParts(item), inner - 2))]), undefined, () => pickSnippet(id), picked);
      if (picked && alone) {
        const more = new BoxRenderable(renderer, { flexDirection: "column", flexShrink: 0, paddingLeft: 2 });
        papers.add(more);
        paintSnippet(item, more, width - 2);
      }
      const at = `${serverName}/${id}/${alone}`;
      if (!picked || !papers.visible || at === snippetAt) continue;
      snippetAt = at;
      if (item === shown[0]) papers.scrollTop = 0;
      else papers.scrollChildIntoView(node, { align: alone ? "start" : "nearest" });
    }
  }

  /** Who uses the file, where it is and its content, which comes masked. */
  function paintSnippet(item: Snippet, panel: BoxRenderable, width: number) {
    const { theme } = ctx;
    const read = snippetBody.key === snippetKey(item) ? snippetBody : undefined;
    panel.add(new TextRenderable(ctx.renderer, { content: clean(item.volume), fg: theme.textStrong, bg: theme.surface, wrapMode: "char", flexShrink: 0 }));
    for (const { label, value, tone } of snippetLines(item, read?.path ?? snippetPath(item.storage, item.name))) field(label, wrapped(value, width - 15).join("\n"), tone, panel);
    line(panel, " ");
    line(panel, tr("px.fl.content"), theme.textDim);
    if (!onNode()) return void line(panel, `○ ${tr("px.fl.contentApi")}`, theme.textDim, undefined, false, width);
    if (read?.failure) return paintFailure(read.failure, panel, width);
    if (read?.content === undefined) return void line(panel, tr("px.fl.contentReading"), theme.accent);
    line(panel, `! ${tr("px.fl.masked")}`, theme.warn, undefined, false, width);
    // As it is: the indentation of a YAML is part of it.
    panel.add(new TextRenderable(ctx.renderer, { content: read.content.trimEnd().split("\n").map(clean).join("\n"), fg: theme.text, bg: theme.surface, wrapMode: "char", flexShrink: 0 }));
  }

  /** What can be done with the selected line. What is off comes apart, with the reason. */
  function diskButtons(): { on: Array<[string, () => void]>; off?: string } {
    const button = (key: string, text: string, click: () => void): [string, () => void] => [`[${key}] ${text}`, click];
    const [disk, pool] = [diskRow(), poolRow()];
    const on = [button(DISK_KEYS.create, tr("px.dk.new"), () => openPoolForm()), ...(diskTab === "disks" ? [button(DISK_KEYS.unused, tr(diskFree ? "px.dk.showAll" : "px.dk.onlyFree"), toggleFree)] : [])];
    const why = pool ? poolRefusal(pool) : disk?.system ? wipeRefusal(disk) : undefined;
    if (why) return { on, off: `◆ ${why}` };
    if (pool) return { on: [...on, button(DISK_KEYS.remove, tr("px.a.remove"), () => openPoolRemoval())] };
    if (!disk) return { on };
    const [init, wipe] = [button(DISK_KEYS.init, tr("px.dk.init"), () => beginDisk("diskInit")), button(DISK_KEYS.remove, tr("px.dk.wipe"), () => beginDisk("diskWipe"))];
    const [noInit, noWipe] = [initRefusal(disk), wipeRefusal(disk)];
    const off = [...(noInit ? [init[0]] : []), ...(noWipe ? [wipe[0]] : [])];
    return { on: [...on, ...(noInit ? [] : [init]), ...(noWipe ? [] : [wipe])], ...(off.length ? { off: `○ ${off.join(" · ")} · ${noWipe ?? noInit}` } : {}) };
  }

  /** Why the selected line has actions off. */
  const paintOff = (off: string | undefined, panel: BoxRenderable, width: number) => { if (off) line(panel, off, off.startsWith("◆") ? ctx.theme.warn : ctx.theme.textDim, undefined, false, width); };

  /** Parts that only break between two of them, so that no serial number is cut. */
  const packedParts = (parts: string[], width: number): string[] => parts.reduce<string[]>((lines, part) => {
    const longer = lines.length ? `${lines.at(-1)} · ${part}` : part;
    return lines.length && longer.length <= width ? [...lines.slice(0, -1), longer] : [...lines, part];
  }, []);

  /** Pools over the disks: one line of each, and what is free; a short terminal only has how many there are. */
  function paintPoolSummary(pools: DiskPool[], width: number) {
    const { theme } = ctx;
    const sick = pools.filter((pool) => pool.healthy === false);
    const head = [bold(fg(theme.textStrong)(`${tr("px.dk.pools")} · ${pools.length}`)), ...(sick.length ? [fg(theme.error)(`  ✗ ${tr("px.dk.sickCount", { n: sick.length })}`)] : [])];
    line(platters, new StyledText(head), undefined, () => showDiskTab("pools"));
    if (ctx.renderer.height < 40) return;
    // The ones with a problem come first: they are what has to be seen.
    const shown = [...sick, ...pools.filter((pool) => !sick.includes(pool))].slice(0, 6);
    for (const pool of shown) line(platters, poolText(pool, width, false), undefined, () => pickDisk(poolId(pool), "pools"));
    if (pools.length > shown.length) line(platters, tr("px.dk.morePools", { n: pools.length - shown.length }), theme.textDim, () => showDiskTab("pools"));
    line(platters, " ");
  }

  /** A pool in the list: how it is, what is free on a meter, and where it is. */
  function poolText(pool: DiskPool, width: number, picked: boolean): StyledText {
    const { theme } = ctx;
    const { symbol, word, tone } = poolState(pool);
    const label = ` ${symbol} ${word}`;
    const mark = fg(picked ? theme.accent : theme.border)(picked ? "▌ " : "  ");
    const next = fg(theme.textDim)("\n");
    const free = poolFree(pool);
    const text = freeText(pool);
    const cells = Math.max(4, Math.min(18, width - text.length - 9));
    return new StyledText([
      mark, bold(fg(picked ? theme.accent : theme.textStrong)(fit(clean(pool.name), Math.max(4, width - 2 - label.length)))), fg(color(tone))(label),
      ...packedParts(poolParts(pool), width - 2).flatMap((part) => [next, mark, fg(theme.textDim)(fit(part, width - 2))]),
      next, mark, ...(free ? [...bar(free.size - free.free, free.size, cells), fg(theme.textDim)(`  ${text}`)] : [fg(theme.textDim)(text)]),
    ]);
  }

  /** A disk in the list: what tells it from another one, and its health, wear and owner. */
  function diskLook(item: DiskInfo, width: number, picked: boolean): StyledText {
    const { theme } = ctx;
    const { symbol, word, tone } = diskState(item);
    const label = ` ${symbol} ${word}`;
    const mark = fg(picked ? theme.accent : theme.border)(picked ? "▌ " : "  ");
    const next = fg(theme.textDim)("\n");
    let used = 0;
    const marks = diskMarks(item).flatMap(({ text, tone: of }) => {
      const breaks = used > 0 && used + text.length + 3 > width - 2;
      const before = breaks ? [next, mark] : used ? [fg(theme.textDim)(" · ")] : [];
      used = breaks || !used ? text.length : used + text.length + 3;
      return [...before, fg(color(of))(text)];
    });
    return new StyledText([
      mark, bold(fg(picked ? theme.accent : theme.textStrong)(fit(clean(item.path), Math.max(4, width - 2 - label.length)))), fg(color(tone))(label),
      ...packedParts(diskParts(item), width - 2).flatMap((part) => [next, mark, fg(theme.text)(fit(part, width - 2))]), next, mark, ...marks,
    ]);
  }

  /** The disks of the nodes, under a summary of the pools, or the pools. `alone` puts under the selected line what the detail would say beside it. */
  function paintDisks({ listWidth }: ReturnType<typeof layout>, alone: boolean) {
    const { theme, renderer } = ctx;
    const width = listWidth - 7;
    const inner = listWidth - 5;
    const found = disksRead();
    const onDisks = diskTab === "disks";
    const items: Array<DiskInfo | DiskPool> = onDisks ? diskRows() : poolRows();
    const total = (onDisks ? found?.disks.disks : found?.pools?.pools)?.length ?? 0;
    clear(platters);
    look(platters, theme.accent, mode === "browse" || mode === "filter");
    const count = !found ? "" : diskText.trim() || (onDisks && diskFree) ? `${items.length}/${total}` : String(total);
    title(platters, listWidth, "details", [DISK_KEYS.panel, tr(onDisks ? "px.dk.title" : "px.dk.pools"), count, clean(serverName)]);
    if (platter.key === serverName && platter.failure) {
      line(platters, `✗ ${tr("px.c.failed")}`, theme.error);
      return paintFailure(platter.failure, platters, width);
    }
    chips(DISK_TABS.map((tab) => ({ label: tr(`px.dk.${tab}`), on: tab === diskTab, click: () => showDiskTab(tab) })), platters);
    if (!found) return void line(platters, tr("px.dk.reading"), theme.accent);
    const { on, off } = diskButtons();
    buttons(on, platters);
    const { offlineNodes, nodesNotRead, healthNotRead } = found.disks;
    for (const [names, key] of [[nodesNotRead, "px.dk.nodesUnread"], [healthNotRead, "px.dk.slow"]] as const) if (names.length) line(platters, `! ${tr(key, { names: names.map(clean).join(", ") })}`, theme.warn, undefined, false, width);
    if (offlineNodes.length) line(platters, `○ ${tr("px.dk.offline", { names: offlineNodes.map(clean).join(", ") })}`, theme.textDim, undefined, false, width);
    if (found.poolsFailure) {
      const { cause, fix } = failureText(disksFailure(found.poolsFailure));
      line(platters, `! ${tr("px.dk.poolsUnread")}: ${cause}`, theme.warn, undefined, false, width);
      if (fix) line(platters, `→ ${fix}`, theme.text, undefined, false, width);
    }
    for (const note of onDisks ? [] : found.pools?.notes ?? []) line(platters, `! ${clean(note)}`, theme.warn, undefined, false, width);
    if (onDisks && found.pools?.pools.length) paintPoolSummary(found.pools.pools, inner);
    if (diskText.trim()) line(platters, `/${clean(diskText)}`, theme.textDim);
    if (!items.length) {
      const none = diskText.trim() && total ? undefined : onDisks ? (total ? ["px.dk.noFree", "px.dk.noFreeBody"] as const : ["px.dk.none", "px.dk.noneBody"] as const) : ["px.dk.noPools", "px.dk.noPoolsBody"] as const;
      if (!none) return void line(platters, tr("px.noMatch"), theme.textDim, undefined, false, width);
      if (!onDisks && !found.pools) return;
      line(platters, tr(none[0]), theme.textStrong, undefined, false, width);
      return void line(platters, tr(none[1]), theme.textDim, undefined, false, width);
    }
    let node = "";
    for (const item of items) {
      const isPool = "kind" in item;
      if (item.node !== node) {
        node = item.node;
        line(platters, new StyledText([bold(fg(theme.textStrong)(`${clean(node)} · ${items.filter((other) => other.node === node).length}`))]));
      }
      const id = isPool ? poolId(item) : diskId(item);
      const picked = id === diskPicks[diskTab];
      const row = new BoxRenderable(renderer, { flexDirection: "column", flexShrink: 0 });
      platters.add(row);
      line(row, isPool ? poolText(item, inner, picked) : diskLook(item, inner, picked), undefined, () => pickDisk(id), picked);
      // The reason goes with the line, and not with the buttons: in a long list they may be out of sight.
      const more = picked && (alone || off) ? new BoxRenderable(renderer, { flexDirection: "column", flexShrink: 0, paddingLeft: 2 }) : undefined;
      if (more) {
        row.add(more);
        paintOff(off, more, width - 2);
        if (alone) paintDiskItem(more, width - 2);
      }
      const at = `${serverName}/${diskTab}/${id}/${alone}`;
      if (!picked || !platters.visible || at === diskAt) continue;
      diskAt = at;
      if (item === items[0]) platters.scrollTop = 0;
      else platters.scrollChildIntoView(row, { align: alone ? "start" : "nearest" });
    }
  }

  /** The selected disk or pool, whole. */
  function paintDiskItem(panel: BoxRenderable, width: number) {
    const [disk, pool] = [diskRow(), poolRow()];
    const more = diskMore.key === diskMoreKey() ? diskMore : undefined;
    if (disk) return paintDisk(disk, more, panel, width);
    if (pool) return paintPool(pool, more, panel, width);
    line(panel, disksRead() ? "-" : tr("px.dk.reading"), ctx.theme.textDim);
  }

  function paintDisk(item: DiskInfo, more: typeof diskMore | undefined, panel: BoxRenderable, width: number) {
    const { theme } = ctx;
    for (const text of diskAdvice(item)) line(panel, `✗ ${text}`, theme.error, undefined, false, width);
    const wear = item.wearoutUsedPercent;
    const tone = wearTone(item);
    const lines = diskLines(item);
    const column = clusterFields(lines, panel, width);
    field("px.dk.wearLabel", wear === null ? `○ ${tr("px.dk.wearNone")}` : [fg(color(tone))(tone === "ok" ? "✓ " : tone === "warn" ? "! " : "✗ "), ...meter(theme, wear, 100, 14, color(tone)), fg(theme.text)(` ${wear}%`)], wear === null ? "dim" : undefined, panel, column);
    if (!item.partitions.length) field("px.dk.partitions", tr("px.dk.noPartitions"), "dim", panel, column);
    item.partitions.forEach((partition, i) => field(i ? (" " as TextKey) : "px.dk.partitions", wrapped(partitionText(partition), width - column).join("\n"), undefined, panel, column));
    line(panel, " ");
    line(panel, tr("px.dk.smart"), theme.textDim);
    if (more?.failure) return paintFailure(more.failure, panel, width);
    const smart = more?.found?.disk?.smart;
    if (!smart) return void line(panel, tr("px.dk.readingMore"), theme.accent);
    if (smart.reason) return void line(panel, `! ${tr("px.dk.smartFailed")}: ${clean(smart.reason)}`, theme.warn, undefined, false, width);
    const plain = (text: string, of: Theme["text"], wrapMode: "none" | "char") => panel.add(new TextRenderable(ctx.renderer, { content: text, fg: of, bg: theme.surface, wrapMode, flexShrink: 0 }));
    if (smart.attributes.length) {
      const { head, rows } = smartTable(smart.attributes, width);
      plain(head, theme.textDim, "none");
      for (const { text, tone: of } of rows) plain(text, color(of), "none");
    }
    // As it is: the columns of the text are part of it.
    if (smart.text?.trim()) plain(smart.text.trimEnd().split("\n").map(clean).join("\n"), theme.text, "char");
    if (!smart.attributes.length && !smart.text?.trim()) line(panel, `○ ${tr("px.dk.smartNone")}`, theme.textDim, undefined, false, width);
  }

  function paintPool(item: DiskPool, more: typeof diskMore | undefined, panel: BoxRenderable, width: number) {
    const { theme } = ctx;
    const column = clusterFields(poolLines(item), panel, width);
    if (item.disksInferred) line(panel, `○ ${tr(item.disks.length ? "px.dk.inferred" : "px.dk.diskUnknown")}`, theme.textDim, undefined, false, width);
    else if (!item.disks.length) line(panel, `○ ${tr("px.dk.diskUnknown")}`, theme.textDim, undefined, false, width);
    if (more?.failure) return paintFailure(more.failure, panel, width);
    for (const note of more?.found?.notes ?? []) line(panel, `! ${clean(note)}`, theme.warn, undefined, false, width);
    if (item.kind !== "zfs") return;
    line(panel, " ");
    const pool = more?.found?.pool;
    if (!pool) return void line(panel, tr("px.dk.readingPool"), theme.accent);
    const { zfs } = pool;
    if (!zfs) return;
    line(panel, tr("px.dk.devices"), theme.textDim, undefined, false, width);
    for (const { text, tone } of deviceRows(zfs.devices)) line(panel, new StyledText([fg(color(tone))(text)]));
    line(panel, " ");
    const said: Line[] = [{ label: "px.dk.scan", value: clean(zfs.scan ?? tr("px.dk.noScan")) }, ...(zfs.status ? [{ label: "px.dk.notice" as const, value: clean(zfs.status), tone: "warn" as const }] : []), ...(zfs.action ? [{ label: "px.dk.advice" as const, value: clean(zfs.action) }] : []), ...(zfs.errors ? [{ label: "px.dk.errors" as const, value: clean(zfs.errors) }] : [])];
    for (const { label, value, tone } of said) field(label, wrapped(value, width - column).join("\n"), tone, panel, column);
  }

  /** One list of the cluster, under its state. `alone` puts under the selected line what the detail would say beside it. */
  function paintCluster({ listWidth }: ReturnType<typeof layout>, alone: boolean) {
    const { theme, renderer } = ctx;
    const width = listWidth - 7;
    const browsing = mode === "browse" || mode === "filter";
    clear(quorum);
    look(quorum, theme.accent, browsing);
    if (joinData && browsing) return paintJoinData(joinData, listWidth);
    const found = clusterRead();
    const shown = clusterRows();
    const total = found?.items.length ?? 0;
    const parts = [CLUSTER_KEYS.panel, tr("px.clu.title"), tr(`px.clu.tab.${clusterTab}`), !found || (clusterTab === "options" && !clusterText.trim()) ? "" : clusterText.trim() ? `${shown.length}/${total}` : String(total)];
    // The server is also marked in its own panel: it only comes along where there is room.
    const whole = [...parts, clean(serverName)];
    const fits = (texts: string[]) => texts.filter(Boolean).join(" · ").length <= listWidth - 9;
    title(quorum, listWidth, "peers", fits(whole) ? whole : fits(parts) ? parts : parts.filter((_, i) => i !== 1));
    const state = clusterState();
    chips(clusterTabs(state).map((tab) => ({ label: tr(`px.clu.tab.${tab}`), on: tab === clusterTab, click: () => showClusterTab(tab) })), quorum);
    const broken = clusterBroken();
    if (state) paintQuorum(state, width);
    else if (clusterNow.key === serverName && clusterNow.failure && !broken) {
      const { cause, fix } = failureText(clusterNow.failure);
      line(quorum, `! ${tr("px.clu.unread")}: ${cause}`, theme.warn, undefined, false, width);
      if (fix) line(quorum, `→ ${fix}`, theme.text, undefined, false, width);
    }
    if (broken) {
      line(quorum, `✗ ${tr("px.c.failed")}`, theme.error);
      return paintFailure(broken, quorum, width);
    }
    if (clusterTab === "ha" && found) line(quorum, new StyledText(managerParts(found.manager).flatMap(({ text, tone }, i) => [fg(theme.textDim)(i ? " · " : ""), fg(color(tone))(text)])));
    const entries = clusterButtons(clusterRow());
    if (entries.length) buttons(entries, quorum);
    if (!found) return void line(quorum, tr("px.clu.reading"), theme.accent);
    if (clusterText.trim()) line(quorum, `/${clean(clusterText)}`, theme.textDim);
    if (!found.complete) line(quorum, `! ${tr("px.clu.partial")}`, theme.warn, undefined, false, width);
    if (!found.supported) {
      line(quorum, tr("px.clu.gone"), theme.textStrong, undefined, false, width);
      return void line(quorum, tr("px.clu.goneBody"), theme.textDim, undefined, false, width);
    }
    if (!total && (clusterTab === "ha" || clusterTab === "groups")) {
      line(quorum, tr(`px.clu.empty.${clusterTab}`), theme.textStrong, undefined, false, width);
      return void line(quorum, tr(`px.clu.emptyBody.${clusterTab}`), theme.textDim, undefined, false, width);
    }
    if (!shown.length) return void line(quorum, tr("px.noMatch"), theme.textDim, undefined, false, width);
    const inner = listWidth - 5;
    for (const item of shown) {
      const id = clusterId(item);
      const picked = id === clusterPicks[clusterKey()];
      const { symbol, word, tone } = clusterItemState(item);
      const label = ` ${symbol} ${word}`;
      const mark = fg(picked ? theme.accent : theme.border)(picked ? "▌ " : "  ");
      const next = fg(theme.textDim)("\n");
      // A value stays beside its label: the line only breaks between two parts.
      const under = clusterParts(item).reduce<string[]>((lines, part) => {
        const longer = lines.length ? `${lines.at(-1)} · ${part}` : part;
        return lines.length && longer.length <= inner - 2 ? [...lines.slice(0, -1), longer] : [...lines, part];
      }, []).slice(0, 2).flatMap((text) => [next, mark, fg(theme.textDim)(fit(text, inner - 2))]);
      const signs = clusterMarks(item).flatMap((text) => [next, mark, fg(theme.accentSecondary)(fit(text, inner - 2))]);
      const node = line(quorum, new StyledText([mark, bold(fg(picked ? theme.accent : theme.textStrong)(fit(clusterName(item), inner - 2 - label.length))), fg(color(tone))(label), ...under, ...signs]), undefined, () => pickCluster(id), picked);
      if (picked && alone) {
        const more = new BoxRenderable(renderer, { flexDirection: "column", flexShrink: 0, paddingLeft: 2 });
        quorum.add(more);
        paintClusterItem(item, more, width - 2);
      }
      const at = `${clusterKey()}/${id}/${alone}`;
      if (!picked || !quorum.visible || at === clusterAt) continue;
      clusterAt = at;
      if (item === shown[0]) quorum.scrollTop = 0;
      else quorum.scrollChildIntoView(node, { align: alone ? "start" : "nearest" });
    }
  }

  /** Rows of the cluster: their labels are longer than the ones of the other details, and the column has the width of the longest, which it gives back. `least` lines it up with the group over it. */
  function clusterFields(lines: Line[], panel: BoxRenderable, width: number, least = 15): number {
    const { theme } = ctx;
    const column = Math.max(least, ...lines.map(({ label }) => tr(label).length + 1));
    for (const { label, value, from, tone } of lines) field(label, from === undefined ? wrapped(value, width - column).join("\n") : [fg(theme.textDim)(`${from} → `), fg(theme.textStrong)(value)], tone, panel, column);
    return column;
  }

  /** The fields of a line of the cluster, and why its node is not removed from here. */
  function paintClusterItem(item: ClusterItem, panel: BoxRenderable, width: number) {
    clusterFields(clusterLines(item, clusterNameOf), panel, width);
    const why = item.tab === "nodes" && clusterState()?.clustered ? nodeRemovalRefusal(item.entry) : undefined;
    if (why) line(panel, `○ ${tr("px.clu.removeNode")}: ${why}`, ctx.theme.textDim, undefined, false, width);
  }

  function paintClusterDetail() {
    const item = clusterRow();
    if (item) return paintClusterItem(item, detail, detailWidth - 7);
    line(detail, clusterRead() ? "-" : tr("px.clu.reading"), ctx.theme.textDim);
  }

  /** What another node needs to join this cluster, over its lists. None of it is a credential. */
  function paintJoinData({ found, failure }: NonNullable<typeof joinData>, listWidth: number) {
    const { theme } = ctx;
    const width = listWidth - 7;
    title(quorum, listWidth, "peers", [CLUSTER_KEYS.panel, tr("px.clu.joinData"), clean(found?.cluster ?? clusterState()?.name ?? serverName)]);
    buttons([[tr("px.co.close"), closeJoin]], quorum);
    if (failure) {
      line(quorum, `✗ ${tr("px.c.failed")}`, theme.error);
      return paintFailure(failure, quorum, width);
    }
    if (!found) return void line(quorum, tr("px.clu.joinReading"), theme.accent);
    line(quorum, tr("px.clu.joinIntro"), theme.text, undefined, false, width);
    clusterFields(joinLines(found), quorum, width);
    if (!found.address || !found.fingerprint) return;
    line(quorum, tr("px.clu.joinCommand"), theme.text, undefined, false, width);
    paintNodeCommand(joinCommand(found.address, found.fingerprint), quorum);
  }

  /** A command to copy: it breaks anywhere, so that no part of it is cut. */
  const paintNodeCommand = (command: string, panel: BoxRenderable) => panel.add(new TextRenderable(ctx.renderer, { content: clean(command), fg: ctx.theme.accentSecondary, bg: ctx.theme.surface, wrapMode: "char", flexShrink: 0 }));

  /** The plan of what does not run from here: why, the command to run on the node and what it costs. There is nothing to confirm. */
  function paintManual(current: ClusterJob | DisksJob, { why, node, command }: NonNullable<ReturnType<typeof manualOf>>) {
    const { theme } = ctx;
    const width = detailWidth - 7;
    if (isClusterJob(current) && current.kind !== "clusterJoin") line(detail, tr("px.refused"), theme.error);
    line(detail, isDisksJob(current) ? `! ${why}` : why, isDisksJob(current) ? theme.warn : theme.text, undefined, false, width);
    line(detail, node, theme.textStrong, undefined, false, width);
    paintNodeCommand(command, detail);
    buttons([...(again ? [[againText(), reopen] as [string, () => void]] : []), [tr("px.b.cancel"), cancel]]);
    paintNotes(current, width);
    clusterFields(isDisksJob(current) ? disksPlanLines(current, plan.data) : clusterPlanLines(current, plan.data, () => ""), detail, width);
  }

  function paintNotes(current: ClusterJob | DisksJob, width: number) {
    for (const note of isDisksJob(current) ? disksNotes(current, plan.data) : clusterNotes(current, plan.data, clusterNameOf)) line(detail, note, note.startsWith("!") ? ctx.theme.warn : ctx.theme.text, undefined, false, width);
  }

  /** What waits to be applied in the node, as the difference of the two network files. */
  function paintWaits({ detailWidth }: ReturnType<typeof layout>) {
    const { theme } = ctx;
    const state = netState();
    const width = detailWidth - 7;
    clear(waits);
    title(waits, detailWidth, "changes", [tr("px.nt.waits"), clean(netNode)]);
    look(waits, state?.pending ? theme.warn : theme.accent, netWaits);
    const entries: Array<[string, () => void]> = state?.pending ? [[`[${NETWORK_KEYS.apply}] ${tr("px.nt.apply")}`, () => beginPending("netApply")], [`[${NETWORK_KEYS.revert}] ${tr("px.nt.revert")}`, () => beginPending("netRevert")]] : [];
    if (netWaits) entries.push([`[Tab] ${tr("px.nt.list")}`, () => showWaits(false)]);
    if (entries.length) buttons(entries, waits);
    if (!state) return void line(waits, tr("px.nt.reading"), theme.accent);
    if (!state.pendingKnown) return void line(waits, `! ${tr("px.nt.unknown")}`, theme.warn, undefined, false, width);
    if (!state.pending) return void line(waits, `✓ ${tr("px.nt.inUse")}`, theme.ok, undefined, false, width);
    line(waits, tr("px.nt.diffBody"), theme.text, undefined, false, width);
    paintDifference(state.pending, waits);
  }

  /** A line longer than the panel breaks anywhere, so that no part of it is cut. */
  function paintDifference(difference: string, panel: BoxRenderable) {
    const { theme, renderer } = ctx;
    const chunks = diffLines(difference).flatMap(({ text, tone }, i) => [fg(theme.text)(i ? "\n" : ""), fg(color(tone))(text)]);
    panel.add(new TextRenderable(renderer, { content: new StyledText(chunks), fg: theme.text, bg: theme.surface, wrapMode: "char", flexShrink: 0 }));
  }

  /** What can be done with the cloud-init of the VM. `alone` puts its fields under the actions, as there is no detail beside them. */
  function paintCloud({ listWidth }: ReturnType<typeof layout>, alone: boolean) {
    const { theme } = ctx;
    const row = guest();
    const found = cloud();
    clear(clouds);
    title(clouds, listWidth, "settings", [CLOUD_KEY, "Cloud-init", row ? guestLabel(row) : ""]);
    look(clouds, theme.accent, mode === "browse" || mode === "filter");
    if (!row) return;
    if (!found) return void paintCloudState(clouds, listWidth);
    const choices = cloudActions(found);
    if (!choices.includes(cloudPick)) cloudPick = choices[0]!;
    const inner = listWidth - 5;
    for (const action of choices) {
      const picked = action === cloudPick;
      const { label, body } = CLOUD_ACTIONS[action];
      const mark = fg(picked ? theme.accent : theme.border)(picked ? "▌ " : "  ");
      // Beside the fields there is room for what each action does.
      const under = alone ? [] : wrapped(tr(body), inner - 2).flatMap((text) => [fg(theme.textDim)("\n"), mark, fg(theme.textDim)(fit(text, inner - 2))]);
      line(clouds, new StyledText([mark, bold(fg(picked ? theme.accent : theme.textStrong)(fit(tr(label), inner - 2))), ...under]), undefined, () => runCloud(action), picked);
    }
    if (alone) paintCloudFields(clouds, listWidth);
  }

  /** Why the cloud-init is not on the screen yet. */
  function paintCloudState(panel: BoxRenderable, width: number) {
    if (infoFailure && infoKey === guestKey) {
      line(panel, `✗ ${tr("px.c.failed")}`, ctx.theme.error);
      return paintFailure(infoFailure, panel, width - 7);
    }
    line(panel, tr("px.cf.reading"), ctx.theme.accent);
  }

  function paintCloudFields(panel: BoxRenderable, width: number) {
    const found = cloud();
    if (!found) return paintCloudState(panel, width);
    for (const text of cloudNotices(found)) line(panel, text, ctx.theme.warn, undefined, false, width - 7);
    const column = found.custom ? FILE_COLUMN : 15;
    for (const { label, value, tone } of cloudLines(found)) field(label, value, tone, panel, column);
  }

  /** One part of the generated configuration, as Proxmox gives it to the VM. */
  function paintDump({ listWidth }: ReturnType<typeof layout>) {
    const { theme, renderer } = ctx;
    const { type, text, failure } = dump!;
    const row = guest();
    clear(clouds);
    title(clouds, listWidth, "details", [CLOUD_KEY, tr("px.ci.dumpTitle"), tr(`px.ci.part.${type}`), row ? guestLabel(row) : ""]);
    look(clouds, theme.accent, true);
    const parts = new BoxRenderable(renderer, { flexDirection: "row", columnGap: 3, height: 1, flexShrink: 0 });
    const part = (content: string, tone: Theme["text"], click: () => void) => {
      const node = new TextRenderable(renderer, { content, fg: tone, bg: theme.surface, flexShrink: 0, wrapMode: "none", selectable: false });
      node.onMouseDown = (event) => { event.stopPropagation(); click(); };
      parts.add(node);
    };
    part(`[Esc] ${tr("px.sn.back")}`, theme.accent, closeDump);
    for (const id of CLOUDINIT_DUMP_TYPES) part(`${id === type ? "◉" : "○"} ${tr(`px.ci.part.${id}`)}`, id === type ? theme.accent : theme.text, () => openDump(id));
    clouds.add(parts);
    const files = cloud()?.custom;
    if (files) line(clouds, `! ${tr("px.ci.customDump", { files: clean(files) })}`, theme.warn, undefined, false, listWidth - 7);
    if (failure) {
      line(clouds, `✗ ${tr("px.ci.dumpFailed")}`, theme.error);
      return paintFailure(failure, clouds, listWidth - 7);
    }
    if (text === undefined) return void line(clouds, tr("px.ci.dumpReading"), theme.accent);
    line(clouds, " ");
    // A key is one long word: it breaks anywhere, so that no part of it is cut.
    clouds.add(new TextRenderable(renderer, { content: clean(text), fg: theme.text, bg: theme.surface, wrapMode: "char", flexShrink: 0 }));
  }

  function paintImageDetail() {
    const { theme } = ctx;
    const item = image();
    if (!item) {
      if (images.key === serverName && images.failure) return void line(detail, `✗ ${tr("px.c.failed")}`, theme.error);
      return void line(detail, tr(imageList() ? "px.im.none" : "px.im.reading"), theme.textDim);
    }
    // The volume is the identity of the image: it has the whole width.
    detail.add(new TextRenderable(ctx.renderer, { content: clean(item.volume), fg: theme.textStrong, bg: theme.surface, wrapMode: "char", flexShrink: 0 }));
    field("px.d.type", tr(`px.im.kind.${item.kind}`));
    if (item.format) field("px.fl.format", clean(item.format));
    field("px.d.size", sizeText(item.sizeBytes));
    field("px.cl.storage", clean(item.storage));
    field("px.d.node", clean(item.node));
  }

  /** A value of the detail that only breaks at spaces. */
  const whole = (text: string) => wrapped(text, detailWidth - 21).join("\n");

  /** The machines the selected job covers now, read apart from the list. */
  function coversText(): string {
    if (covered.key !== coveredKey()) return tr("px.jb.coversReading");
    if (covered.failure) return failureText(covered.failure).cause;
    return covered.guests ? guestNames(covered.guests) || tr("px.jb.coversNone") : tr("px.jb.coversReading");
  }

  function paintJobDetail() {
    const { theme } = ctx;
    const item = schedule();
    if (!item) {
      if (jobs.key === serverName && jobs.failure) return void line(detail, `✗ ${tr("px.c.failed")}`, theme.error);
      return void line(detail, tr(jobList() ? "px.jb.none" : "px.jb.reading"), theme.textDim);
    }
    const state = jobState(item);
    field("px.d.state", `${state.symbol} ${state.word}`, state.tone);
    field("px.jb.schedule", [fg(theme.textStrong)(scheduleText(item.schedule)), ...(item.schedule && scheduleText(item.schedule) !== item.schedule ? [fg(theme.textDim)(`  ${clean(item.schedule)}`)] : [])]);
    field("px.jb.next", item.nextRun ? dateText(item.nextRun) : tr("px.jb.noNext"), item.nextRun ? undefined : "dim");
    field("px.jb.machines", selectionWords(item.selection, server()?.guests ?? []));
    field("px.jb.covers", whole(coversText()));
    paintJobRest({ ...item, compressNote: null });
  }

  /** What the detail of a job and the plan of a new one say alike. */
  function paintJobRest(item: { storage?: string | null; node?: string | null; mode?: string; compress?: string | null; compressNote: string | null | undefined; retention?: JobRetention | null; notesTemplate?: string | null; comment?: string | null }) {
    field("px.jb.retention", retentionOf(item.retention ?? null));
    field("px.cl.storage", clean(item.storage ?? "") || "-");
    field("px.d.node", item.node ? clean(item.node) : tr("px.jb.anyNode"));
    field("px.bk.mode", modeWords(item.mode ?? null));
    field("px.bk.compress", item.compressNote ? tr("px.bk.compressPbs") : compressWords(item.compress ?? null));
    if (item.notesTemplate) field("px.d.notes", clean(item.notesTemplate));
    if (item.comment) field("px.jb.comment", clean(item.comment));
  }

  function paintDetail({ detailWidth }: ReturnType<typeof layout>) {
    const { theme } = ctx;
    clear(detail);
    progressLine = mismatch = purgeBox = commandLine = undefined;
    if (talk && (mode === "console" || mode === "session")) return paintConsole(talk);
    const working = job && mode !== "browse" && mode !== "filter" ? job : undefined;
    const now = working ? `${mode === "type" ? "plan" : mode}:${jobTitle(working)}:${jobTarget(working)}` : focus === "servers" ? `server:${serverName}` : focus === "jobs" ? `job:${jobPick}` : focus === "images" ? `image:${imagePick}` : focus === "network" ? `network:${netKey()}/${netPick}` : focus === "stores" ? `storage:${storeKey()}` : focus === "access" ? `access:${accessKey()}/${accessPick[accessTab]}` : focus === "firewall" ? `firewall:${wallKey()}/${wallPicks[wallKey()]}` : focus === "cluster" ? `cluster:${clusterKey()}/${clusterPicks[clusterKey()]}` : focus === "files" ? `files:${serverName}/${snippetPick}` : focus === "disks" ? `disks:${diskMoreKey()}` : focus === "node" ? nodePanel.subject() : focus === "groups" ? groupsPanel.subject() : `${focus === "cloud" ? "cloud" : "guest"}:${guestKey}`;
    if (now !== subject) detail.scrollTop = 0;
    subject = now;
    if (working) {
      const failed = mode === "result" && (outcome?.ok === false || partial() !== undefined);
      const tone = mode === "running" ? theme.accent : mode === "result" ? (wasCut() ? theme.textDim : failed ? theme.error : theme.ok) : theme.warn;
      const [glyph, name] = mode === "running" ? ["update", "px.progress"] as const : mode === "result" ? wasCut() ? ["details", "px.result"] as const : [failed ? "error" : "ok", "px.result"] as const : ["plan", "px.plan"] as const;
      title(detail, detailWidth, glyph, [tr(name), jobTitle(working), jobTarget(working)]);
      look(detail, tone, true);
      if (mode === "running") paintProgress(working);
      else if (mode === "result") paintResult(working);
      else paintPlan(working);
      return;
    }
    const row = guest();
    title(detail, detailWidth, "details", [tr("px.details"), focus === "servers" ? serverName : focus === "jobs" ? clean(jobPick) : focus === "images" ? clean(image()?.name ?? "") : focus === "network" ? clean(netRow()?.name ?? "") : focus === "stores" ? clean(storePick) : focus === "access" ? [accessRow()].map((item) => (item ? clean(accessName(item)) : ""))[0]! : focus === "firewall" ? [wallRow()].map((item) => (item ? clean(wallName(item)) : ""))[0]! : focus === "cluster" ? [clusterRow()].map((item) => (item ? clusterName(item) : ""))[0]! : focus === "files" ? clean(snippetRow()?.name ?? "") : focus === "disks" ? clean(diskRow()?.path ?? poolRow()?.name ?? "") : focus === "node" ? nodePanel.detailTitle() : focus === "groups" ? groupsPanel.detailTitle() : row ? clean(row.name) : ""]);
    look(detail, theme.accent, false);
    if (focus === "servers") paintServerDetail();
    else if (focus === "jobs") paintJobDetail();
    else if (focus === "images") paintImageDetail();
    else if (focus === "network") paintInterfaceDetail();
    else if (focus === "stores") paintStorageDetail();
    else if (focus === "access") paintAccessDetail();
    else if (focus === "firewall") paintWallDetail();
    else if (focus === "cluster") paintClusterDetail();
    else if (focus === "files") {
      const item = snippetRow();
      if (item) paintSnippet(item, detail, detailWidth - 7);
      else if (snippets.key === serverName && snippets.failure) line(detail, `✗ ${tr("px.c.failed")}`, theme.error);
      else line(detail, tr(snippetsRead() ? (snippetsRead()!.configured ? "px.fl.none" : "px.fl.off") : "px.fl.reading"), theme.textDim, undefined, false, detailWidth - 7);
    }
    else if (focus === "disks") paintDiskItem(detail, detailWidth - 7);
    else if (focus === "node") nodePanel.paintItem(detail, detailWidth - 7);
    else if (focus === "groups") groupsPanel.paintItem(detail, detailWidth - 7);
    else if (row && focus === "cloud") paintCloudFields(detail, detailWidth);
    else if (row) paintGuestDetail(row, detailWidth);
    else line(detail, views === undefined || views.some((view) => view.loading) ? tr("px.reading") : tr("px.pick"), theme.textDim);
  }

  /** The console of a guest or the shell of a node: the notice, why it does not open, or how it failed. */
  function paintConsole(current: ConsoleTalk) {
    const { theme } = ctx;
    const name = consoleTitle(current);
    const now = `console:${current.step}:${name.join()}`;
    if (now !== subject) detail.scrollTop = 0;
    subject = now;
    const failed = current.step === "failed";
    title(detail, detailWidth, failed ? "error" : "details", name);
    look(detail, failed ? theme.error : current.step === "notice" && current.notice.open ? theme.warn : theme.accent, true);
    const width = detailWidth - 7;
    const close: [string, () => void] = [tr("px.co.close"), closeConsole];
    if (current.step === "pick") return paintNodes(close);
    if (current.step === "open") return void line(detail, tr("px.co.opening"), theme.accent);
    if (current.step === "read") {
      line(detail, tr("px.co.reading"), theme.accent);
      return buttons([close]);
    }
    if (current.step === "failed") {
      line(detail, `✗ ${tr(current.ended ? "px.co.failed" : "px.co.unread")}`, theme.error);
      paintFailure(current.failure, detail, width);
      return buttons([[tr("px.co.again"), rereadConsole], close]);
    }
    const { open, about, fix, lines, address, rest = [] } = current.notice;
    line(detail, open ? about : `! ${about}`, open ? theme.text : theme.warn, undefined, false, width);
    if (fix) line(detail, open ? fix : `→ ${fix}`, open ? theme.textDim : theme.text, undefined, false, width);
    buttons(open ? [[tr("px.co.enter"), () => void enterConsole()], [tr("px.b.cancel"), closeConsole]] : [close, [tr("px.co.reread"), rereadConsole]]);
    paintLines(lines);
    if (address) paintAddress(address, width);
    paintLines(rest);
  }

  function paintAddress(address: { about: string; url: string | null }, width: number) {
    const { theme } = ctx;
    line(detail, address.url === null ? `○ ${tr("px.co.noAddress")}` : address.about, theme.textDim, undefined, false, width);
    // One long word: it breaks anywhere, so that no part of it is cut.
    if (address.url !== null) detail.add(new TextRenderable(ctx.renderer, { content: clean(address.url), fg: theme.accentSecondary, bg: theme.surface, wrapMode: "char", flexShrink: 0 }));
  }

  /** The nodes of the server, to choose the one of the shell. */
  function paintNodes(close: [string, () => void]) {
    const { theme } = ctx;
    line(detail, tr("px.co.pick"), theme.textStrong);
    buttons([[tr("px.co.open"), () => pickNode(nodePick)], close]);
    const inner = detailWidth - 5;
    for (const node of server()?.nodes ?? []) {
      const picked = node.name === nodePick;
      const online = node.status === "online";
      const label = online ? "✓ online" : node.status === "offline" ? tr("px.offline") : `? ${tr("px.state.unknown")}`;
      const row = line(detail, new StyledText([
        fg(picked ? theme.accent : theme.border)(picked ? "▌ " : "  "), bold(fg(picked ? theme.accent : theme.textStrong)(fit(clean(node.name), inner - 3 - label.length))), fg(online ? theme.ok : theme.error)(` ${label}`),
      ]), undefined, () => pickNode(node.name), picked);
      if (picked && node !== server()!.nodes[0]) detail.scrollChildIntoView(row);
    }
  }

  function paintServerDetail() {
    const { theme } = ctx;
    const view = server();
    if (!view) return void line(detail, tr("px.reading"), theme.accent);
    const { connection, failure } = view;
    const state = connectionState(view);
    buttons([[`[t] ${tr("px.a.test")}`, () => begin({ kind: "test", name: connection.name })], [`[x] ${tr("px.a.remove")}`, () => begin({ kind: "remove", name: connection.name })], ...(view.nodes.length ? [[`[${CONSOLE_KEY}] ${tr("px.co.shell")}`, openShell] as [string, () => void]] : []), [`[a] ${tr("px.a.add")}`, openDialog]]);
    // Spec 0121: the parts of the server in the five groups of the web, each on its own line.
    const parts: Array<[TextKey, Array<[string, () => void]>]> = [
      ["px.gr.machines", creationRefusal(view) ? [] : [[`[${PROVISION_KEYS.create}] ${tr("px.a.new")}`, openKindForm]]],
      ["px.gr.storage", [[`[${STORAGE_KEYS.panel}] ${tr("px.sg.title")}`, openStores], [`[${HARDWARE_KEYS.images}] ${tr("px.im.title")}`, openImages]]],
      ["px.gr.backups", [[`[${JOB_KEYS.panel}] ${tr("px.jb.title")}`, openJobs]]],
      ["px.gr.network", [...(view.nodes.length ? [[`[${NETWORK_KEYS.panel}] ${tr("px.nt.title")}`, openNetwork] as [string, () => void]] : []), [`[${WALL_KEYS.panel}] ${tr("px.fw.title")}`, openWall]]],
      ["px.gr.advanced", [[`[${ACCESS_KEYS.panel}] ${tr("px.ac.title")}`, openAccess], [`[${CLUSTER_KEYS.panel}] ${tr("px.clu.title")}`, openCluster], [`[${FILE_KEYS.panel}] ${tr("px.fl.title")}`, openSnippets]]],
    ];
    for (const [group, entries] of parts) {
      line(detail, new StyledText([bold(fg(theme.textStrong)(tr(group)))]));
      if (entries.length) buttons(entries);
    }
    for (const fixLine of permissionFixLines(view)) line(detail, fixLine, fixLine.startsWith("  ") ? theme.accent : theme.warn);
    field("px.d.state", `${state.symbol} ${state.word}`, state.tone);
    if (failure) paintFailure(failure);
    field("px.d.address", connection.url ?? tr("px.c.local"));
    if (connection.tokenId) field("px.d.token", clean(connection.tokenId));
    if (connection.warning) line(detail, `! ${tr("px.c.tlsHint")}`, theme.warn);
    if (connection.version) field("px.d.version", clean(connection.version));
    field("px.d.tested", connection.testedAt ? connection.testedAt.slice(0, 16).replace("T", " ") + " UTC" : tr("px.d.never"), connection.testedAt ? undefined : "dim");
    const n = totalsOf([view]);
    if (view.nodes.length) {
      field("px.d.nodes", `${n.nodesOn}/${n.nodes}`);
      field("px.vms", `${n.vmsOn}/${n.vms}`);
      field("px.lxcs", `${n.lxcsOn}/${n.lxcs}`);
    }
  }

  function paintFailure(failure: Failure, panel: BoxRenderable = detail, width = 0) {
    const { theme } = ctx;
    const { cause, fix } = failureText(failure);
    line(panel, cause, theme.error, undefined, false, width);
    if (fix) line(panel, `→ ${fix}`, theme.text, undefined, false, width);
    // The message of the server says the rest: the UPID, the address, the path.
    if (cause !== failure.message) line(panel, failure.message, theme.textDim, undefined, false, width);
  }

  function paintGuestDetail(row: GuestRow, width: number) {
    const { theme } = ctx;
    const more = infoKey === rowKey(row) ? info : undefined;
    const state = guestState(row);
    const actions = guestActions(row);
    if (!actions.length) line(detail, tr(row.template ? "px.noActionsTemplate" : "px.noActions"), row.template ? theme.textDim : theme.warn);
    const counted = (key: string, name: TextKey, items: unknown[] | undefined) => `[${key}] ${tr(name)}${items ? ` ${items.length}` : ""}`;
    const openBackups: [string, () => void] = [counted(BACKUP_KEYS.panel, "px.bk.title", backupList()), () => pickBackup(backupPick)];
    // The backups of a guest without a state are still in the storage.
    if (row.status === "unknown" && !backs.visible) buttons([openBackups]);
    // In a narrow panel one more button is one more line, which would push the disks off a short terminal: it goes to the line of the cloud-init.
    const narrow = width < 60;
    const cloudButton: Array<[string, () => void]> = row.type === "vm" ? [[`[${CLOUD_KEY}] Cloud-init`, () => openCloud()]] : [];
    const consoleButton: Array<[string, () => void]> = [[`[${CONSOLE_KEY}] Console`, openConsole]];
    if (row.status !== "unknown") {
      buttons([
        ...actions.map((action): [string, () => void] => [`[${ACTION_KEYS[action]}] ${actionTitle(action)}`, () => begin({ kind: "guest", action, row })]),
        // A panel that is on the screen needs no button.
        ...(snaps.visible || row.template ? [] : [[counted(LIFECYCLE_KEYS.panel, "px.sn.title", snapshotList()), () => pickSnapshot(snapName)] as [string, () => void]]),
        ...(backs.visible ? [] : [openBackups]),
        [`[${LIFECYCLE_KEYS.clone}] ${tr("px.a.clone")}`, openCloneForm],
        [`[${BACKUP_KEYS.migrate}] ${tr("px.a.migrate")}`, openMigrateForm],
        [`[${PROVISION_KEYS.settings}] ${tr("px.jb.edit")}`, () => openSettingsForm()],
        // The hardware of a template does not change.
        ...(row.template ? [] : [
          [`[${PROVISION_KEYS.resize}] ${tr("px.a.resize")}`, () => openResizeForm()], [`[${HARDWARE_KEYS.disks}] ${tr("px.d.disks")}`, () => openHardware("disks")], [`[${HARDWARE_KEYS.nics}] ${tr("px.nc.cards")}`, () => openHardware("nics")],
          // A container has neither.
          ...(row.type === "vm" ? [[`[${MEDIA_KEYS.media}] ${tr("px.md.media")}`, () => openMediaForm()], [`[${MEDIA_KEYS.boot}] ${tr("px.bo.short")}`, () => openBootForm()]] : []),
        ] as Array<[string, () => void]>),
        ...(narrow ? [] : [...cloudButton, ...consoleButton]),
        [`[${LIFECYCLE_KEYS.erase}] ${tr("px.a.erase")}`, () => begin({ kind: "erase", row, purge: false })],
      ]);
    }
    field("px.d.state", `${state.symbol} ${state.word}`, state.tone);
    const cells = Math.max(6, Math.min(24, width - 48));
    const cores = more?.cores ?? row.cores;
    const cpu = percentOf(row.cpu, 1);
    if (row.status === "running" && cpu !== undefined) field("CPU" as TextKey, [...meter(theme, cpu, 100, cells), fg(theme.text)(` ${cores === null ? `${cpu}%` : tr("px.cores", { p: cpu, n: cores })}`)]);
    else if (cores !== null) field("CPU" as TextKey, tr("px.coresOnly", { n: cores }));
    const memory = percentOf(row.memUsedBytes, row.memTotalBytes);
    if (row.status === "running" && memory !== undefined) field("px.d.memory", [...meter(theme, memory, 100, cells), fg(theme.text)(` ${sizes(row.memUsedBytes, row.memTotalBytes)}`)]);
    else field("px.d.memory", sizes(null, row.memTotalBytes));
    if (more) {
      const disks = more.disks.filter((disk) => !disk.cdrom);
      disks.forEach((disk, i) => field(i ? " " as TextKey : "px.d.disks", [disk.id, clean(disk.source), disk.sizeBytes === null ? "" : formatBytes(disk.sizeBytes), disk.mountPoint ?? ""].filter(Boolean).join("  ")));
      more.unusedDisks.forEach((disk, i) => field(i || disks.length ? " " as TextKey : "px.d.disks", [disk.id, clean(disk.volume), tr("px.dk.unused")].join("  "), "dim"));
      field("px.co.console", consoleSummary(more.console), more.console.text ? undefined : "dim");
      if (row.type === "vm") {
        cdDrives(more).forEach((drive, i) => field(i ? " " as TextKey : "px.md.media", [drive.id, mediaOf(drive) === null ? tr("px.md.none") : clean(drive.source)].join("  "), mediaOf(drive) === null ? "dim" : undefined));
        if (more.bootOrder) field("px.bo.title", orderText(more.bootOrder), more.bootOrder.length ? undefined : "dim");
        const summary = cloudSummary(more.cloudInit);
        if (summary) field("Cloud-init" as TextKey, summary);
      }
      if (narrow) buttons([...cloudButton, ...consoleButton]);
      more.networks.forEach((net, i) => field(i ? " " as TextKey : "px.d.networks", [net.id, net.bridge ?? "", net.vlan === null ? "" : `VLAN ${net.vlan}`, net.ip ?? net.ip6 ?? "", net.mac ?? ""].filter(Boolean).map(clean).join("  ")));
    } else if (infoFailure && infoKey === rowKey(row)) paintFailure(infoFailure);
    else if (row.status !== "unknown") line(detail, tr("px.readingGuest"), theme.accent);
    // Proxmox measures the use of the disk only in containers.
    if (row.type === "lxc" && row.diskUsedBytes !== null) field("px.d.disk", sizes(row.diskUsedBytes, row.diskTotalBytes));
    field("px.d.type", `${tr(`px.type.${row.type}`)} ${row.vmid}`);
    field("px.d.node", clean(many() ? `${row.connection} · ${row.node}` : row.node));
    if (more && osLabel(more.os)) field("px.d.system", osLabel(more.os)!);
    if (row.uptimeSeconds) field("px.d.uptime", formatDuration(row.uptimeSeconds));
    if (more) field("px.d.boot", tr(more.onBoot ? "px.yes" : "px.no"));
    if (row.tags.length) field("px.d.tags", row.tags.map(clean).join(", "));
    if (more?.description) field("px.d.notes", clean(more.description).trim());
  }

  function paintPlan(current: Job) {
    const { theme } = ctx;
    if (plan.loading) {
      line(detail, tr("px.planning"), theme.accent);
      buttons([[tr("px.b.cancel"), cancel]]);
      return;
    }
    if (plan.failure) {
      line(detail, tr("px.refused"), theme.error);
      paintFailure(plan.failure, detail, isAccessJob(current) || isWallJob(current) || isClusterJob(current) || isFilesJob(current) || isDisksJob(current) || isNodeJob(current) || isGroupsJob(current) ? detailWidth - 7 : 0);
      buttons([...(again ? [[againText(), reopen] as [string, () => void]] : []), [tr("px.b.cancel"), cancel]]);
      return;
    }
    if (plan.data?.noop) {
      line(detail, tr("px.planNoop"), theme.ok);
      buttons([[tr("px.b.back"), cancel]]);
      return;
    }
    const own = manual();
    if (own && (isClusterJob(current) || isDisksJob(current))) return paintManual(current, own);
    const about = isClusterJob(current) || isFilesJob(current) || isDisksJob(current) || isNodeJob(current) || isGroupsJob(current) ? "" : isWallJob(current) ? wallAbout(current, plan.data) : isAccessJob(current) ? accessAbout(current, plan.data) : isStorageJob(current) ? storageAbout(current, plan.data, plannedStorage()) : isNetworkJob(current) ? networkAbout(current, plan.data, netState()) : isCloudJob(current) ? cloudAbout(current, plan.data) : isMediaJob(current) ? mediaAbout(current, plan.data) : isHardwareJob(current) ? hardwareAbout(current, plan.data, server()?.connection.name === plan.data?.connection ? server() : undefined) : isProvisionJob(current) ? provisionAbout(current, plan.data) : isScheduleJob(current) ? scheduleAbout(current, plan.data, server()?.guests) : isBackupJob(current) ? backupAbout(current, plan.data) : isLifecycle(current) ? aboutText(current, plan.data?.warning) : current.kind === "guest" && thisMachineTyped(current.row, current.action) ? `! ${tr("px.tm.title")}. ${tr("px.tm.body", { action: actionTitle(current.action), name: clean(current.row.name) || String(current.row.vmid) })}` : tr(`px.about.${current.kind === "guest" ? current.action : "remove"}` as TextKey);
    if (isClusterJob(current) || isDisksJob(current)) paintNotes(current, detailWidth - 7);
    else if (isFilesJob(current) || isNodeJob(current) || isGroupsJob(current)) for (const text of isGroupsJob(current) ? groupsNotes(current, plan.data) : isNodeJob(current) ? nodeNotes(current, plan.data) : filesNotes(current, plan.data)) line(detail, text, text.startsWith("✗") ? theme.error : text.startsWith("!") ? theme.warn : theme.text, undefined, false, detailWidth - 7);
    else line(detail, about, typed(current) === undefined && !about.startsWith("!") ? theme.text : theme.warn, undefined, false, detailWidth - 7);
    // The confirmation comes first: in a short terminal the details are the part that scrolls.
    const value = typed(current);
    const copies = current.kind === "migrate" && (plan.data?.localDisks?.length ?? 0) > 0;
    if (copies) marked(detail, `[Tab] ${current.values.localDisks ? "■" : "□"}`, tr("px.mg.copy"), theme.accent, toggleLocalDisks);
    if (plan.data?.needsLocalDisks) {
      // Nothing to confirm yet: the migration only runs with the copy.
      line(detail, tr("px.mg.copyHint"), theme.warn);
      buttons([[tr("px.b.cancel"), cancel]]);
      return paintPlanDetails(current);
    }
    const choice = nodeChoice(current, plan.data) ?? groupsChoice(current, plan.data);
    if (choice) marked(detail, `[Tab] ${choice.on ? "■" : "□"}`, choice.text, theme.accent, isGroupsJob(current) ? toggleGroupChoice : toggleAllowed);
    if (nodeWaits(current, plan.data) || groupsWaits(current, plan.data)) {
      // Nothing to confirm yet: it only runs with the choice.
      line(detail, tr(isGroupsJob(current) ? "px.gr.allowHint" : "px.nd.allowHint"), theme.warn);
      buttons([[tr("px.b.cancel"), cancel]]);
      return paintPlanDetails(current);
    }
    if (value === undefined) {
      line(detail, tr("px.planHint", { key: jobKey(current) }), theme.warn);
      buttons([[tr("px.b.confirm", { key: jobKey(current) }), () => void perform()], [tr("px.b.cancel"), cancel]]);
      return paintPlanDetails(current);
    }
    if (current.kind === "unbackup" || current.kind === "editBackup" || current.kind === "imageRemove") {
      line(detail, tr("px.typeVolume"), theme.warn);
      // Broken anywhere, so that no part of what has to be typed is cut.
      detail.add(new TextRenderable(ctx.renderer, { content: clean(value), fg: theme.textStrong, bg: theme.surface, wrapMode: "char", flexShrink: 0 }));
    } else line(detail, tr(isGroupsJob(current) ? groupsTypedText(current) : isDisksJob(current) ? disksTypedText(current) : isWallJob(current) ? wallTypedText(plan.data) : isAccessJob(current) ? "px.ac.typeConnection" : isNetworkJob(current) || isNodeJob(current) ? "px.typeNode" : current.kind === "guest" && thisMachineTyped(current.row, current.action) ? "px.tm.type" : current.kind === "remove" || current.kind === "snapshot" || isStorageJob(current) || isClusterJob(current) || isFilesJob(current) ? "px.typeName" : "px.typeId", { value }), theme.warn);
    const input = new InputRenderable(ctx.renderer, { backgroundColor: theme.surfaceHigh, textColor: theme.textStrong, focusedBackgroundColor: theme.surfaceHigh, focusedTextColor: theme.textStrong, maxLength: Math.max(64, value.length + 16) });
    input.on(InputRenderableEvents.ENTER, confirmTyped);
    // The field has the keyboard: Tab does not reach the screen on its own.
    // The page keys scroll the plan, which can be longer than a short terminal.
    input.onKeyDown = (key) => {
      if (key.name === "tab" && current.kind === "erase") { key.preventDefault(); togglePurge(); }
      if (key.name === "tab" && isNodeJob(current)) { key.preventDefault(); toggleAllowed(); }
      if (key.name === "tab" && isGroupsJob(current) && groupsChoice(current, plan.data)) { key.preventDefault(); toggleGroupChoice(); }
      if (key.name === "tab" && isWallJob(current) && offersManagement(plan.data)) { key.preventDefault(); createManagement(); }
      if (key.name === "pageup" || key.name === "pagedown") { key.preventDefault(); detail.scrollBy((key.name === "pageup" ? -1 : 1) * Math.max(1, detail.height - 3)); }
    };
    detail.add(input);
    editor = input;
    // The key that opened the field still reaches the focused renderable in the same event.
    queueMicrotask(() => { if (live && editor === input && !input.isDestroyed) input.focus(); });
    mismatch = line(detail, " ", theme.error);
    buttons([[tr("px.b.enter"), confirmTyped], ...(isWallJob(current) && offersManagement(plan.data) ? [[`[Tab] ${tr("px.fw.createManagement")}`, createManagement] as [string, () => void]] : []), [tr("px.b.cancel"), cancel]]);
    if (current.kind === "erase") purgeBox = marked(detail, purgeMark(current), tr("px.rm.purge"), theme.accent, togglePurge);
    paintPlanDetails(current);
  }

  const purgeMark = (current: LifecycleJob & { kind: "erase" }) => `[Tab] ${current.purge ? "■" : "□"}`;

  /** Whether the local disks are copied changes the plan itself, so it is made again. */
  function toggleLocalDisks() {
    if (mode === "plan" && !plan.loading && job?.kind === "migrate") begin({ ...job, values: { ...job.values, localDisks: !job.values.localDisks } });
  }

  /** Accepts what the plan of a node was refused for, or takes it back: the command tells its plan again. */
  function toggleAllowed() {
    if (!job || plan.loading || (mode !== "plan" && mode !== "type") || (job.kind !== "nodeService" && job.kind !== "nodePower") || !nodeChoice(job, plan.data)) return;
    begin({ ...job, allow: !job.allow }, again);
  }

  function toggleGroupChoice() {
    if (!job || plan.loading || (mode !== "plan" && mode !== "type") || !isGroupsJob(job)) return;
    if (job.kind === "groupPoolAdd") begin({ ...job, move: !job.move }, again);
    else if (job.kind === "nodeGuests" && job.action === "start") begin({ ...job, force: !job.force }, again);
    else if (job.kind === "nodeGuests" && job.action === "migrate") begin({ ...job, withLocalDisks: !job.withLocalDisks }, again);
  }

  /** Changes the option in place: drawing the panel again would lose what was typed. */
  function togglePurge() {
    if (mode !== "type" || job?.kind !== "erase") return;
    job.purge = !job.purge;
    if (purgeBox) purgeBox.content = purgeMark(job);
    if (commandLine) commandLine.content = commandText(request(job));
  }

  /** The whole storage that a removal takes, which its plan has where the others have a name. */
  const plannedStorage = () => (job?.kind === "storeRemove" ? plan.data?.storage as unknown as StorageDetail | undefined : undefined);

  /** What the plan is about to do, under its confirmation. */
  function paintPlanDetails(current: Job) {
    const { theme } = ctx;
    line(detail, tr("px.planHead"), theme.textDim);
    let column = 15;
    if (plan.data && isFilesJob(current)) {
      paintLines(filesPlanLines(current, plan.data).map((entry) => ({ ...entry, value: whole(entry.value) })));
      field("px.d.target", clean(`${current.name} · ${current.connection}`));
      field("px.d.request", filesRequests(plan.data));
    } else if (plan.data && isGroupsJob(current)) {
      column = clusterFields([
        ...groupsPlanLines(current, plan.data),
        { label: "px.d.target", value: clean(`${groupsTarget(current)} · ${current.connection}`) },
        ...(plan.data.method && plan.data.path ? [{ label: "px.d.request" as const, value: `${plan.data.method} ${plan.data.path}` }] : []),
      ], detail, detailWidth - 7);
    } else if (plan.data && isNodeJob(current)) {
      column = clusterFields([...nodePlanLines(current, plan.data), { label: "px.d.target", value: clean([...new Set([current.name, current.node, current.connection])].join(" · ")) }, { label: "px.d.request", value: `${plan.data.method} ${plan.data.path}` }], detail, detailWidth - 7);
    } else if (plan.data && isDisksJob(current)) {
      column = clusterFields([...disksPlanLines(current, plan.data), { label: "px.d.target", value: clean(`${current.name} · ${current.connection}`) }, { label: "px.d.request", value: `${plan.data.method} ${plan.data.path}` }], detail, detailWidth - 7);
    } else if (plan.data && isClusterJob(current)) {
      column = clusterFields([...clusterPlanLines(current, plan.data, (name) => clusterOptionDefault(name) ?? ""), { label: "px.d.target", value: clean(`${current.name} · ${current.connection}`) }, { label: "px.d.request", value: `${plan.data.method} ${plan.data.path}` }], detail, detailWidth - 7);
    } else if (plan.data && isWallJob(current)) {
      paintLines(wallPlanLines(current, plan.data).map((entry) => (entry.from === undefined ? { ...entry, value: whole(entry.value) } : entry)));
      field("px.d.target", clean([current.name, ...(current.kind.startsWith("fwRule") && current.kind !== "fwRuleAdd" || current.name === wallNameOf(current.scope) ? [] : [wallNameOf(current.scope)]), current.connection].join(" · ")));
      field("px.d.request", wallRequests(plan.data));
    } else if (plan.data && isAccessJob(current)) {
      paintLines(accessPlanLines(current, plan.data).map((entry) => (entry.from === undefined ? { ...entry, value: whole(entry.value) } : entry)));
      field("px.d.target", clean(`${current.name} · ${plan.data.connection}`));
      field("px.d.request", `${plan.data.method} ${plan.data.path}`);
    } else if (plan.data && isStorageJob(current)) {
      paintLines(storageLines(current, plan.data, plannedStorage()));
      field("px.d.target", clean(`${current.name} · ${plan.data.connection}`));
      field("px.d.request", `${plan.data.method} ${plan.data.path}`);
    } else if (plan.data && isNetworkJob(current)) {
      const { connection, node, method, path, pending } = plan.data;
      if (pending) paintDifference(pending, detail);
      paintLines(networkLines(current, plan.data));
      field("px.d.target", [clean(current.name), ...(isPendingJob(current) ? [] : [clean(node)]), clean(connection)].join(" · "));
      field("px.d.request", `${method} ${path}`);
    } else if (plan.data && (isProvisionJob(current) || isHardwareJob(current) || isMediaJob(current) || isCloudJob(current))) {
      const { connection, node, status: before, method, path } = plan.data;
      if (isCloudJob(current) && Object.keys("options" in current ? current.options : {}).some((name) => name.startsWith("custom-"))) column = FILE_COLUMN;
      paintLines(isCloudJob(current) ? cloudPlanLines(current, plan.data) : isMediaJob(current) ? mediaLines(current, plan.data) : isHardwareJob(current) ? hardwareLines(current, plan.data) : provisionLines(current, plan.data), column);
      field("px.d.target", [...("row" in current ? [jobTarget(current)] : []), clean(connection), clean(node)].join(" · "), undefined, detail, column);
      if (before) field("px.d.state", [stateChunk(before)], undefined, detail, column);
      field("px.d.request", `${method} ${path}`, undefined, detail, column);
    } else if (plan.data && isScheduleJob(current)) paintJobPlan(current, plan.data);
    else if (plan.data && isBackupJob(current)) paintBackupPlan(current, plan.data);
    else if (plan.data) {
      const { node, status: before, method, path, connection } = plan.data;
      const state = guestState({ status: before, template: false });
      if (current.kind === "clone") {
        const { newid, target, storage } = plan.data;
        field("px.d.newGuest", `${tr(`px.type.${current.row.type}`)} ${newid} · ${clean(current.values.name)}`);
        field("px.cl.mode", tr(`px.cl.${current.values.mode}`));
        field("px.d.node", clean(target ?? node));
        field("px.cl.storage", storage ? clean(storage) : tr("px.cl.sameStorage"));
      } else if (current.kind === "snapshot" && current.action === "create") {
        field("px.d.description", clean(plan.data.description ?? "") || "-");
        if (current.row.type === "vm") field("px.d.memory", tr(plan.data.vmstate ? "px.sn.kept" : "px.sn.notKept"));
      }
      plan.data.disks?.forEach((disk, i) => field(i ? " " as TextKey : "px.d.disks", [disk.id, clean(disk.source), disk.sizeBytes === null ? "" : formatBytes(disk.sizeBytes)].filter(Boolean).join("  ")));
      field("px.d.target", `${jobTarget(current)} · ${clean(connection)} · ${clean(node)}`);
      field("px.d.state", `${state.symbol} ${state.word}`, state.tone);
      field("px.d.request", `${method} ${path}`);
    }
    // Without its own breaks, the line may end between the two dashes and the name of an option.
    const command = commandText(request(current));
    commandLine = field("px.d.command", isFilesJob(current) || isAccessJob(current) || isWallJob(current) || isClusterJob(current) || isDisksJob(current) || isNodeJob(current) ? wrapped(command, detailWidth - 7 - column).join("\n") : command, undefined, detail, column);
  }

  const guestText = (row: { vmid: number; name: string }, type: GuestRow["type"]) => `${tr(`px.type.${type}`)} ${row.vmid} · ${clean(row.name) || "-"}`;
  const stateChunk = (guestStatus: GuestStatus): TextChunk => {
    const state = guestState({ status: guestStatus, template: false });
    return fg(color(state.tone))(`${state.symbol} ${state.word}`);
  };

  function paintLines(lines: Line[], column = 15) {
    const { theme } = ctx;
    for (const { label, value, from, tone } of lines) field(label, from === undefined ? value : [fg(theme.textDim)(`${from} → `), fg(theme.textStrong)(value)], tone, detail, column);
  }

  /** Each field that changes, with the value of now and the next one. */
  function paintChanges(changes: PlannedChange[]) {
    const { theme } = ctx;
    for (const change of changes) {
      const { label, current, next } = changeWords(change, server()?.guests ?? []);
      field(label, [fg(theme.textDim)(`${current} → `), fg(theme.textStrong)(next)]);
    }
  }

  /** What running a job now sends: the machines of each node, then how the backup is made. */
  function paintJobRun(current: ScheduleJob, data: Plan) {
    const runs = data.runs ?? [];
    if (runs.length > 1) line(detail, tr("px.jr.oneByOne"), ctx.theme.text, undefined, false, detailWidth - 7);
    for (const { node, guests } of runs) field(clean(node) as TextKey, whole(guestNames(guests)));
    paintJobRest({ ...data, node: data.job?.node, compressNote: null });
    const options = Object.entries(data.options ?? {});
    if (options.length) field("px.jr.options", whole(options.map(([name, value]) => `${name}=${Array.isArray(value) ? value.join(" ") : value}`).map(clean).join(", ")));
    field("px.d.target", clean(`${current.name} · ${data.connection}`));
    runs.forEach(({ method, path }, i) => field(i ? " " as TextKey : "px.d.request", `${method} ${path}`));
  }

  function paintJobPlan(current: ScheduleJob, data: Plan) {
    if (current.kind === "jobRun") return paintJobRun(current, data);
    if (current.kind === "jobCreate") {
      field("px.jb.schedule", scheduleText(data.schedule ?? null));
      if (data.selection) field("px.jb.machines", selectionWords(data.selection, server()?.guests ?? []));
      field("px.jb.covers", whole(guestNames(data.guests ?? []) || tr("px.jb.coversNone")));
      paintJobRest({ ...data, compressNote: data.compressNote });
      const state = jobState({ enabled: data.enabled !== false });
      field("px.d.state", `${state.symbol} ${state.word}`, state.tone);
    } else if (current.kind === "jobRemove") {
      if (data.job) {
        field("px.jb.schedule", scheduleText(data.job.schedule));
        field("px.jb.machines", selectionWords(data.job.selection, server()?.guests ?? []));
        field("px.jb.covers", whole(guestNames(data.job.guests ?? []) || tr("px.jb.coversNone")));
        paintJobRest({ ...data.job, compressNote: null });
      }
    } else {
      paintChanges(data.changes ?? []);
      if (data.guests) field("px.jb.covers", whole(guestNames(data.guests) || tr("px.jb.coversNone")));
    }
    field("px.d.target", clean(current.kind === "jobCreate" ? data.connection : `${current.name} · ${data.connection}`));
    field("px.d.request", `${data.method} ${data.path}`);
  }

  function paintBackupPlan(current: BackupJob, data: Plan) {
    const { theme } = ctx;
    const { row } = current;
    const strong = fg(theme.textStrong);
    if (current.kind === "backup") {
      field("px.cl.storage", clean(data.storage ?? "-"));
      field("px.bk.mode", modeText(current, data.mode));
      field("px.bk.compress", data.compress ? tr(`px.bk.compress.${data.compress}` as TextKey) : tr("px.bk.compressPbs"));
      field("px.d.notes", clean(data.notes ?? "") || "-");
      field("px.d.protection", protection({ protected: data.protected === true }), data.protected ? "ok" : "dim");
    } else if (current.kind === "migrate") {
      field("px.d.from", clean(data.node));
      field("px.d.to", clean(data.target ?? ""));
      field("px.d.mode", modeText(current, data.mode));
      field("px.cl.storage", data.targetStorage ? clean(data.targetStorage) : tr("px.mg.sameStorage"));
      data.localDisks?.forEach((disk, i) => field(i ? " " as TextKey : "px.d.localDisks", [clean(disk.volid), disk.sizeBytes === null ? "" : formatBytes(disk.sizeBytes)].filter(Boolean).join("  ")));
    } else {
      const item = current.backup;
      if (current.kind === "editBackup") paintChanges(data.changes ?? []);
      if (current.kind === "restore") {
        // The present guest and the backup one above the other: what goes and what comes.
        if (data.replaces) field("px.d.current", [strong(guestText(data.replaces, row.type)), fg(theme.text)("  "), stateChunk(data.replaces.status)]);
        else field("px.d.newGuest", `${tr(`px.type.${item.type === "lxc" ? "lxc" : "vm"}`)} ${data.vmid} · ${clean(data.node)}`);
      }
      field("px.d.backup", `${dateText(item.createdAt)} · ${sizeText(item.size)}`);
      field("px.d.volume", clean(item.volid));
      if (item.notes && current.kind !== "editBackup") field("px.d.notes", clean(item.notes));
      if (current.kind === "restore") {
        field("px.cl.storage", data.storage ? clean(data.storage) : tr(item.type === "lxc" ? "px.bk.anyStorage" : "px.bk.sameStorage"));
        field("px.d.network", tr(data.unique ? "px.bk.newMac" : "px.bk.sameMac"));
      }
    }
    field("px.d.target", `${jobTarget(current)} · ${clean(data.connection)} · ${clean(data.node)}`);
    if (data.status) field("px.d.state", [stateChunk(data.status)]);
    field("px.d.request", `${data.method} ${data.path}`);
  }

  const elapsed = () => tr("px.elapsed", { s: Math.floor((Date.now() - since) / 1000) });
  const steps = (current: Job): TextKey[] => {
    if (isGroupsJob(current)) return groupsSteps(current);
    if (isFilesJob(current)) return filesSteps(current);
    if (isNodeJob(current)) return nodeSteps(current);
    if (isDisksJob(current)) return disksSteps();
    if (isClusterJob(current)) return clusterSteps(current);
    if (isWallJob(current)) return wallSteps(current);
    if (isAccessJob(current)) return accessSteps(current);
    if (isStorageJob(current)) return storageSteps(current);
    if (isNetworkJob(current)) return networkSteps(current);
    if (current.kind === "cloudRegenerate") return ["px.step.request", "px.step.image"];
    if (isCloudJob(current)) return ["px.step.request", "px.step.task", ...(plan.data?.regenerates ? ["px.step.image" as const] : [])];
    if (current.kind === "diskMove") return ["px.step.request", "px.step.task", "px.step.disk"];
    if (current.kind === "media" || current.kind === "bootOrder") return ["px.step.request", "px.step.task"];
    if (current.kind === "settings" || current.kind === "resize") return ["px.step.request", current.kind === "settings" ? "px.step.settings" : "px.step.disk"];
    if (isHardwareJob(current)) return ["px.step.request", !("row" in current) ? "px.step.task" : current.kind === "diskAdd" ? "px.step.disk" : current.kind === "diskRemove" ? "px.step.diskGone" : "px.step.nic"];
    if (isScheduleJob(current)) return ["px.step.request", current.kind === "jobRemove" ? "px.step.jobGone" : "px.step.job"];
    if (current.kind === "editBackup") return ["px.step.request", "px.step.edited"];
    if (current.kind === "test" || current.kind === "remove") return [current.kind === "test" ? "px.step.test" : "px.step.remove"];
    // What is deleted has nothing to be read again.
    if (current.kind === "erase" || current.kind === "unbackup" || (current.kind === "snapshot" && current.action === "remove")) return ["px.step.request", "px.step.task"];
    return ["px.step.request", "px.step.task", current.kind === "backup" ? "px.step.backup" : current.kind === "migrate" ? "px.step.node" : current.kind === "clone" || current.kind === "restore" || current.kind === "create" ? "px.step.guest" : current.kind === "snapshot" && current.action === "create" ? "px.step.snapshot" : "px.step.state"];
  };

  function tick() {
    if (!usable() || mode !== "running" || !job || !progressLine || progressLine.isDestroyed) return;
    const { theme } = ctx;
    if (upload) {
      const { sent, total } = upload;
      const percent = total ? Math.floor((sent / total) * 100) : 0;
      progressLine.content = new StyledText([...meter(theme, sent, total, 18, theme.accent), fg(theme.textStrong)(` ${percent}%`), fg(theme.text)(`  ${tr("px.fl.sentOf", { sent: formatBytes(sent), total: formatBytes(total) })}`), fg(theme.textDim)(`  ${elapsed()}`)]);
      return;
    }
    if (job.kind === "bulkAction" && bulkProgress.size) {
      const all = [...bulkProgress.values()];
      const done = all.filter((e) => e.status === "ok" || e.status === "failed").length;
      progressLine.content = new StyledText([...meter(theme, done, all.length, 18, theme.accent), fg(theme.textStrong)(` ${done}/${all.length}`), fg(theme.textDim)(`  ${elapsed()}`)]);
      return;
    }
    const nodes = runningNodes(job);
    const total = nodes?.length ?? steps(job).length;
    const done = nodes ? nodes.findIndex((step) => step.symbol === "…") : upid ? 1 : 0;
    progressLine.content = new StyledText([...meter(theme, done, total, 18, theme.accent), fg(theme.textStrong)(` ${done}/${total}`), fg(theme.textDim)(`  ${elapsed()}`)]);
  }

  /** The nodes of a job that runs now, in the place of the steps of the other actions. */
  const runningNodes = (current: Job) => (current.kind === "jobRun" ? runSteps((plan.data?.runs ?? []).map((run) => run.node), upid) : undefined);

  function paintProgress(current: Job) {
    const { theme } = ctx;
    progressLine = line(detail, "");
    tick();
    if (current.kind === "imageUpload") return paintUpload(current);
    if (current.kind === "bulkAction" && bulkProgress.size) {
      for (const entry of bulkProgress.values()) {
        const symbol = entry.status === "ok" ? "✓" : entry.status === "failed" ? "✗" : entry.status === "running" ? "…" : "○";
        const tone = entry.status === "ok" ? theme.ok : entry.status === "failed" ? theme.error : entry.status === "running" ? theme.accent : theme.textDim;
        const word = tr(`px.gr.st.${entry.status}` as TextKey);
        marked(detail, symbol, `${entry.vmid} ${clean(entry.name || "-")} (${clean(entry.node)}) · ${word}${entry.error ? ` · ${clean(entry.error)}` : ""}`, tone);
      }
      line(detail, tr("px.progressHint"), theme.textDim);
      return;
    }
    const done = upid ? 1 : 0;
    const nodes = runningNodes(current);
    if (nodes) for (const { symbol, node, word, tone } of nodes) marked(detail, symbol, `${node} · ${word}`, symbol === "…" ? theme.accent : color(tone));
    else steps(current).forEach((step, i) => line(detail, t`${fg(i < done ? theme.ok : i === done ? theme.accent : theme.textDim)(i < done ? "✓" : i === done ? "…" : "○")} ${fg(i <= done ? theme.text : theme.textDim)(tr(step))}`));
    if (upid) field("px.d.task", upid);
    line(detail, tr("px.progressHint"), theme.textDim);
  }

  /** An upload: the file on its way, which can be given up, and then what Proxmox does with it. A copy on the node itself is one step. */
  function paintUpload(current: FilesJob) {
    const { theme } = ctx;
    const width = detailWidth - 7;
    const step = (at: number, now: number, text: TextKey) => line(detail, t`${fg(at < now ? theme.ok : at === now ? theme.accent : theme.textDim)(at < now ? "✓" : at === now ? "…" : "○")} ${fg(at <= now ? theme.text : theme.textDim)(tr(text))}`);
    if (!upload) {
      step(0, 0, "px.fl.step.write");
      line(detail, tr("px.fl.copying"), theme.textDim, undefined, false, width);
      return void line(detail, tr("px.progressHint"), theme.textDim, undefined, false, width);
    }
    const now = upid || upload.sent >= upload.total ? 1 : 0;
    step(0, now, "px.fl.step.send");
    step(1, now, "px.fl.step.store");
    if (upid) field("px.d.task", upid);
    if (upload.cut.signal.aborted) line(detail, tr("px.fl.cutting"), theme.warn);
    else if (cuttable()) {
      if (upload.asking) line(detail, `! ${tr("px.fl.cutAsk", { name: clean(current.name) })}`, theme.warn, undefined, false, width);
      buttons([[`[${FILE_KEYS.cancel}] ${tr("px.fl.cut")}`, cutNow], ...(upload.asking ? [[tr("px.fl.cutKeep"), keepSending] as [string, () => void]] : [])]);
    }
    line(detail, tr("px.progressHint"), theme.textDim, undefined, false, width);
  }

  /** The first time asks; the second one cuts the upload. */
  function cutNow() {
    if (!upload || !cuttable()) return;
    if (upload.asking) upload.cut.abort(); else upload.asking = true;
    paint();
  }
  function keepSending() {
    if (upload) upload.asking = false;
    paint();
  }
  /** The person gave the upload up: it did not fail. */
  const wasCut = () => outcome?.ok === false && outcome.failure.kind === CUT;

  /** How many nodes of a job that ran now failed, in words; undefined when none did or it is another action. */
  function partial(): string | undefined {
    if (job && outcome?.ok && isGroupsJob(job)) return groupsPartial(job, outcome.data);
    if (job && outcome?.ok && isFilesJob(job) && stoppedTemplate(job, outcome.data)) return tr("px.fl.stopped");
    if (job?.kind !== "jobRun" || !outcome?.ok) return undefined;
    const { runs } = outcome.data as JobRunResult;
    const n = runs.filter((run) => !run.ok).length;
    return n ? tr("px.jr.partial", { n, m: runs.length }) : undefined;
  }

  /** The end of each node, the message of the one that failed included. */
  function paintRunResult({ runs, plan: ran, log }: JobRunResult & { log?: string }) {
    const { theme } = ctx;
    for (const run of runs) {
      marked(detail, run.ok ? "✓" : "✗", `${clean(run.node)} · ${tr(run.ok ? "px.done" : "px.failed")}`, run.ok ? theme.ok : theme.error);
      const guests = ran.runs.find((r) => r.node === run.node)?.guests;
      field("px.jb.machines", whole(guests ? guestNames(guests) : run.vmids.join(", ")));
      if (run.ok) field("px.d.task", clean(run.message), run.message.startsWith("WARN") ? "warn" : "ok");
      else paintFailure(nodeFailure(run), detail, detailWidth - 7);
      if (run.upid) field("UPID" as TextKey, clean(run.upid));
    }
    if (log) field("px.d.log", log, "dim");
  }

  function paintResult(current: Job) {
    const { theme } = ctx;
    if (!outcome) return;
    if (!outcome.ok && wasCut()) {
      marked(detail, "○", t`${bold(fg(theme.textStrong)(jobTitle(current)))}${fg(theme.textDim)(` · ${jobTarget(current)} · ${tr("px.fl.cutDone")}`)}`, theme.textDim);
      line(detail, outcome.failure.message, theme.text, undefined, false, detailWidth - 7);
      return buttons([...(again ? [[againText(), reopen] as [string, () => void]] : []), [tr("px.b.list"), back]]);
    }
    const some = partial();
    const ok = outcome.ok && !some;
    marked(detail, ok ? "✓" : "✗", t`${bold(fg(ok ? theme.ok : theme.error)(jobTitle(current)))}${fg(theme.textDim)(` · ${jobTarget(current)} · ${some ?? tr(ok ? (current.kind === "nodePower" ? "px.nd.sent" : "px.done") : "px.failed")}`)}`, ok ? theme.ok : theme.error);
    if (!outcome.ok) paintFailure(outcome.failure, detail, isAccessJob(current) || isWallJob(current) || isClusterJob(current) || isFilesJob(current) || isDisksJob(current) || isNodeJob(current) || isGroupsJob(current) ? detailWidth - 7 : 0);
    else if (isGroupsJob(current)) {
      const log = (outcome.data as { log?: string } | undefined)?.log;
      for (const entry of groupsResultLines(current, outcome.data, plan.data)) line(detail, entry.text, color(entry.tone), undefined, false, detailWidth - 7);
      if (log) field("px.d.log", log, "dim");
    }
    else if (isFilesJob(current)) paintFilesResult(current, outcome.data as { upid?: string; exitStatus?: string; log?: string });
    else if (isNodeJob(current)) {
      const { upid: task, exitStatus, log } = outcome.data as { upid?: string; exitStatus?: string; log?: string };
      for (const text of nodeResult(current, outcome.data)) line(detail, text, text.startsWith("!") ? theme.warn : theme.text, undefined, false, detailWidth - 7);
      if (exitStatus) field("px.d.task", clean(exitStatus), exitStatus.startsWith("WARN") ? "warn" : "ok");
      if (task) field("UPID" as TextKey, clean(task));
      if (log) field("px.d.log", log, "dim");
    }
    else if (isDisksJob(current)) {
      const { upid: task, exitStatus, log } = outcome.data as { upid?: string; exitStatus?: string; log?: string };
      line(detail, disksResult(current), theme.text, undefined, false, detailWidth - 7);
      if (exitStatus) field("px.d.task", clean(exitStatus), exitStatus.startsWith("WARN") ? "warn" : "ok");
      if (task) field("UPID" as TextKey, clean(task));
      if (log) field("px.d.log", log, "dim");
    }
    else if (isClusterJob(current)) {
      const result = outcome.data as { changed?: boolean; comigrated?: string[]; upid?: string; log?: string };
      for (const said of clusterResult(current, result, clusterNameOf)) line(detail, said, theme.text, undefined, false, detailWidth - 7);
      if (result.upid) field("UPID" as TextKey, clean(result.upid));
      if (result.log) field("px.d.log", result.log, "dim");
    }
    else if (isWallJob(current)) {
      const { changed, log } = outcome.data as { changed: boolean; log?: string };
      line(detail, wallResult(current, changed), theme.text, undefined, false, detailWidth - 7);
      if (log) field("px.d.log", log, "dim");
    }
    else if (isAccessJob(current)) paintAccessResult(current, outcome.data as AccessOutcome);
    else if (isStorageJob(current)) paintStorageResult(current, outcome.data as { changed: boolean; log?: string });
    else if (isNetworkJob(current)) paintNetworkResult(current, outcome.data as NetworkOutcome);
    else if (current.kind === "jobRun") paintRunResult(outcome.data as JobRunResult);
    else if (isCloudJob(current) || isMediaJob(current) || isHardwareJob(current) || current.kind === "settings" || current.kind === "resize") paintProvisionResult(current, outcome.data as { changed: boolean; upid?: string; exitStatus?: string; log?: string });
    else if (instant(current)) paintInstantResult(current, outcome.data as InstantResult);
    else if (current.kind !== "test" && current.kind !== "remove") {
      const result = outcome.data as Pick<GuestActionResult, "upid" | "exitStatus"> & { plan: Plan; status?: GuestStatus; snapshot?: ProxmoxSnapshot | null; guest?: CloneResult["guest"]; backup?: BackupCreateResult["backup"]; node?: string; log?: string };
      if (result.guest) {
        const { vmid, name, type, node, status } = result.guest;
        const state = guestState({ status, template: false });
        field(current.kind === "restore" && current.values.replace ? "px.d.machine" : "px.d.newGuest", [fg(theme.textStrong)(`${tr(`px.type.${type}`)} ${vmid} · ${clean(name)} · ${clean(node)}`), fg(color(state.tone))(`  ${state.symbol} ${state.word}`)]);
      }
      if (current.kind === "backup") {
        field("px.d.volume", result.backup ? clean(result.backup.volid) : tr("px.bk.unread"), result.backup ? undefined : "warn");
        if (result.backup) field("px.d.size", sizeText(result.backup.size));
      }
      if (current.kind === "restore") field("px.d.backup", clean(current.backup.volid));
      if (current.kind === "unbackup") field("px.d.erased", clean(current.backup.volid));
      if (current.kind === "migrate" && result.node) {
        const moved = result.node === current.values.target;
        field("px.d.node", [fg(theme.text)(clean(result.plan.node)), fg(theme.textDim)(" → "), fg(theme.textStrong)(clean(current.values.target))]);
        if (!moved) line(detail, `! ${tr("px.mg.still", { node: clean(result.node) })}`, theme.warn);
      }
      if (current.kind === "snapshot") field("px.d.snapshot", clean(current.name));
      if (result.snapshot) field("px.d.date", dateText(result.snapshot.createdAt));
      if (current.kind === "erase") field("px.d.erased", [guestLabel(current.row), ...(result.plan.disks ?? []).map((disk) => clean(disk.source))].join(", "));
      if (result.status) {
        const [before, after] = [guestState({ status: result.plan.status, template: false }), guestState({ status: result.status, template: false })];
        field("px.d.state", [fg(color(before.tone))(`${before.symbol} ${before.word}`), fg(theme.textDim)(" → "), fg(color(after.tone))(`${after.symbol} ${after.word}`)]);
      }
      field("px.d.task", result.exitStatus ? clean(result.exitStatus) : tr("px.unchanged"), result.exitStatus?.startsWith("WARN") ? "warn" : "ok");
      if (result.upid) field("UPID" as TextKey, clean(result.upid));
      if (result.log) field("px.d.log", result.log, "dim");
    } else if (current.kind === "test") {
      const result = outcome.data as { version: string; nodes: number };
      field("px.d.version", clean(result.version));
      field("px.d.nodes", String(result.nodes));
    } else {
      const result = outcome.data as { log?: string };
      if (result.log) field("px.d.log", result.log, "dim");
    }
    buttons(!ok && again ? [[againText(), reopen], [tr("px.b.list"), back]] : [[tr("px.b.back"), back]]);
  }

  /** A template has each of its steps and, when one stopped it, what finishes it by hand. */
  function paintFilesResult(current: FilesJob, result: { upid?: string; exitStatus?: string; log?: string }) {
    const { theme } = ctx;
    const width = detailWidth - 7;
    const stopped = stoppedTemplate(current, result);
    if (current.kind === "imageTemplate") for (const { symbol, text, tone } of templateSteps(result as unknown as ImageTemplateResult)) marked(detail, symbol, text, color(tone));
    paintLines(filesResult(current, result));
    if (stopped) {
      line(detail, stopped.message, theme.error, undefined, false, width);
      line(detail, tr("px.fl.toFinish"), theme.textStrong, undefined, false, width);
      for (const command of stopped.finish) {
        if (stopped.finishNode && command.startsWith("qm ")) line(detail, tr("px.fl.onNode", { node: clean(stopped.finishNode) }), theme.textDim, undefined, false, width);
        line(detail, command, theme.accent, undefined, false, width);
      }
      line(detail, tr("px.fl.toRemove"), theme.textDim, undefined, false, width);
      line(detail, stopped.remove, theme.accent, undefined, false, width);
    } else if (result.exitStatus) field("px.d.task", clean(result.exitStatus), result.exitStatus.startsWith("WARN") ? "warn" : "ok");
    if (result.upid) field("UPID" as TextKey, clean(result.upid));
    if (result.log) field("px.d.log", result.log, "dim");
  }

  /** Resources, disks, network cards, CD drive, boot order, cloud-init and images: what changed and, when Proxmox made one, the task. */
  function paintProvisionResult(current: ProvisionJob | HardwareJob | MediaJob | CloudJob, result: { changed: boolean; upid?: string; exitStatus?: string; log?: string }) {
    if (!result.changed) line(detail, tr("px.planNoop"), ctx.theme.ok);
    paintLines(isCloudJob(current) ? cloudResult(current, result) : isMediaJob(current) ? mediaResult(current, result) : isHardwareJob(current) ? hardwareResult(current, result) : provisionResult(current, result));
    if (result.exitStatus) field("px.d.task", clean(result.exitStatus), result.exitStatus.startsWith("WARN") ? "warn" : "ok");
    if (result.upid) field("UPID" as TextKey, clean(result.upid));
    if (result.log) field("px.d.log", result.log, "dim");
  }

  function paintStorageResult(current: StorageJob, { changed, log }: { changed: boolean; log?: string }) {
    line(detail, storageResult(current, changed), ctx.theme.text, undefined, false, detailWidth - 7);
    if (log) field("px.d.log", log, "dim");
  }

  /** The secret of a new token comes first, whole, and with nothing around it that would be copied along. */
  function paintAccessResult(current: AccessJob, result: AccessOutcome) {
    const { theme } = ctx;
    const width = detailWidth - 7;
    if (result.secret) {
      line(detail, `! ${tr("px.ac.secretOnce")}`, theme.warn, undefined, false, width);
      line(detail, tr("px.ac.secret"), theme.textDim);
      detail.add(new TextRenderable(ctx.renderer, { content: result.secret, fg: theme.textStrong, bg: theme.surface, wrapMode: "char", flexShrink: 0 }));
      line(detail, " ");
    }
    for (const text of accessResult(current, result)) line(detail, text, theme.text, undefined, false, width);
    // With a secret on the screen, nothing competes with it.
    if (result.log && !result.secret) field("px.d.log", result.log, "dim");
  }

  function paintNetworkResult(current: NetworkJob, result: NetworkOutcome) {
    const text = networkResult(current, result);
    line(detail, text, text.startsWith("!") ? ctx.theme.warn : ctx.theme.text, undefined, false, detailWidth - 7);
    if (result.exitStatus) field("px.d.task", clean(result.exitStatus), result.exitStatus.startsWith("WARN") ? "warn" : "ok");
    if (result.upid) field("UPID" as TextKey, clean(result.upid));
    if (result.log) field("px.d.log", result.log, "dim");
  }

  function paintInstantResult(current: Job, { changed, id, job: made, backup: edited, plan: ran, log }: InstantResult) {
    if (!changed) line(detail, tr("px.planNoop"), ctx.theme.ok);
    if (edited) {
      field("px.d.volume", clean(edited.volid));
      field("px.d.notes", clean(edited.notes ?? "").trim() || tr("px.jb.unset"));
      field("px.d.protection", protection(edited), edited.protected ? "ok" : "dim");
    } else if (current.kind === "jobRemove") {
      field("px.d.erased", clean(current.name));
      line(detail, tr("px.about.jobKept"), ctx.theme.text);
    } else {
      field("ID" as TextKey, clean(id ?? ""));
      if (current.kind !== "jobCreate" && changed) paintChanges(ran.changes ?? []);
      // A job that was written and could not be read back has no next run to show.
      if (made) {
        if (current.kind === "jobCreate") field("px.jb.schedule", scheduleText(made.schedule));
        field("px.jb.next", made.nextRun ? dateText(made.nextRun) : tr("px.jb.noNext"), made.nextRun ? undefined : "dim");
      }
    }
    if (log) field("px.d.log", log, "dim");
  }

  /* --------------------------------------------------------------- Data */

  /** Keeps the selection on something that is on the list. */
  function settle() {
    const all = views ?? [];
    if (!all.some((view) => view.connection.name === serverName)) serverName = all[0]?.connection.name ?? "";
    const shown = rows();
    if (awaited && shown.some((row) => rowKey(row) === awaited)) {
      guestKey = awaited;
      awaited = "";
    }
    if (!shown.some((row) => rowKey(row) === guestKey)) {
      guestKey = shown[0] ? rowKey(shown[0]) : "";
      // The cloud-init on the screen was the one of the guest that left.
      if (focus === "cloud") focus = "guests";
    }
  }

  /** Reads the connections and then each server; a server still being read is not asked again. */
  function load() {
    try {
      const previous = views ?? [];
      views = connectionsOf().map((connection) => {
        const old = previous.find((view) => view.connection.name === connection.name && view.connection.createdAt === connection.createdAt);
        return old ? { ...old, connection } : emptyView(connection);
      });
      listFailure = "";
    } catch (e) {
      views ??= [];
      listFailure = failureOf(e).message;
    }
    settle();
    if (focus === "jobs") refreshJobs();
    if (focus === "network") refreshNetwork();
    if (focus === "stores") refreshStores();
    if (focus === "access") refreshAccess();
    if (focus === "access" && held) readHeld();
    if (focus === "firewall") refreshWall();
    if (focus === "firewall" && wallLog) readWallLines();
    if (focus === "cluster") refreshCluster();
    if (focus === "cluster" && joinData) readJoin();
    if (focus === "files" && (snippetsStale || snippets.key !== serverName || Date.now() - snippetsAt >= BACKUPS_MS)) refreshSnippets();
    if (focus === "disks" && (disksStale || platter.key !== serverName || Date.now() - disksAt >= BACKUPS_MS)) refreshDisks();
    if (focus === "node") nodePanel.refresh();
    if (focus === "history") historyPanel.refresh();
    if (focus === "groups") groupsPanel.refresh();
    if (focus === "images" && (imagesStale || images.key !== serverName || Date.now() - imagesAt >= BACKUPS_MS)) refreshImages();
    paint();
    for (const { connection } of views) {
      const id = `${connection.name} ${connection.createdAt}`;
      if (reading.has(id)) continue;
      reading.add(id);
      void readView(connection).then((view) => {
        reading.delete(id);
        const index = views?.findIndex((v) => v.connection.name === connection.name && v.connection.createdAt === connection.createdAt) ?? -1;
        if (index < 0) return;
        // The connection of the screen may be newer than the one this read started with (a test in between).
        views![index] = { ...view, connection: views![index]!.connection };
        settle();
        readInfo();
        if (focus === "node" && connection.name === serverName) nodePanel.arrived();
        if (focus === "history" && connection.name === serverName) historyPanel.refresh();
        if (focus === "groups" && connection.name === serverName) groupsPanel.refresh();
        // A node that came back, or the first answer of the server.
        if (focus === "network" && connection.name === serverName && (!server()!.nodes.some((n) => n.name === netNode) || (netOnline() && network.key !== netKey()))) {
          if (!server()!.nodes.some((n) => n.name === netNode)) netNode = defaultNode();
          refreshNetwork();
        }
        paint();
      });
    }
  }

  /** Node whose network opens: the one of the selected guest or, with the focus on the servers, the first online one. */
  function defaultNode(): string {
    const nodes = server()?.nodes ?? [];
    const row = focus === "servers" ? undefined : guest();
    const own = row?.connection === serverName ? nodes.find((n) => n.name === row.node) : undefined;
    return (own ?? nodes.find((n) => n.status === "online") ?? nodes[0])?.name ?? "";
  }

  /** Reads the network of the node; what is on the screen stays until the answer comes. An offline node is not asked. */
  function refreshNetwork() {
    const key = netKey();
    const version = ++networkVersion;
    if (!netOnline()) return;
    void readNetwork(serverName, netNode).then((found) => ({ key, list: found }), (e: unknown) => ({ key, failure: networkFailure(failureOf(e)) })).then((next) => {
      if (version !== networkVersion) return;
      network = next;
      if (!("list" in next)) { wires.scrollTop = 0; netAt = ""; }
      // The filter may have been of a type that left.
      if (netType && !netRows().length) netType = undefined;
      if (!netRow()) netPick = netRows()[0]?.name ?? "";
      readUse();
      paint();
    });
  }

  /** Reads who uses the selected interface, after a short pause. */
  function readUse() {
    if (netUseTimer) clearTimeout(netUseTimer);
    netUseTimer = undefined;
    const version = ++netUseVersion;
    const row = netRow();
    if (!live || !row) return;
    const key = `${netKey()}/${row.name}`;
    const [connection, node] = [serverName, netNode];
    netUseTimer = setTimeout(() => {
      void readNetworkUse(connection, node, row.name).then((use) => ({ key, use }), (e: unknown) => ({ key, failure: networkFailure(failureOf(e)) })).then((next) => {
        if (version !== netUseVersion) return;
        netUse = next;
        if (mode === "browse" && focus === "network") paint();
      });
    }, DETAIL_DELAY_MS);
    netUseTimer.unref?.();
  }

  /** Reads the storages of the server; what is on the screen stays until the answer comes. */
  function refreshStores() {
    const key = serverName;
    const version = ++storesVersion;
    if (!key) return;
    void readStorages(key).then((found) => ({ key, list: found }), (e: unknown) => ({ key, failure: storageFailure(failureOf(e)) })).then((next) => {
      if (version !== storesVersion) return;
      stores = next;
      if (!("list" in next)) { shelves.scrollTop = 0; storeAt = ""; }
      // The filter may have been of a type that left.
      if (storeType && !storeRows().length) storeType = undefined;
      if (!storeRow()) storePick = storeRows()[0]?.name ?? "";
      readStoreUse();
      paint();
    });
  }

  /** Reads who uses the selected storage, after a short pause. */
  function readStoreUse() {
    if (storeUseTimer) clearTimeout(storeUseTimer);
    storeUseTimer = undefined;
    const version = ++storeUseVersion;
    const row = storeRow();
    if (!live || !row) return;
    const key = storeKey();
    const connection = serverName;
    storeUseTimer = setTimeout(() => {
      void readStorage(connection, row.name).then((found) => ({ key, detail: found }), (e: unknown) => ({ key, failure: storageFailure(failureOf(e)) })).then((next) => {
        if (version !== storeUseVersion) return;
        storeUse = next;
        if (mode === "browse" && focus === "stores") paint();
      });
    }, DETAIL_DELAY_MS);
    storeUseTimer.unref?.();
  }

  /** Reads the open list of the access; what is on the screen stays until the answer comes. */
  function refreshAccess() {
    const [connection, tab, key] = [serverName, accessTab, accessKey()];
    const version = ++accessVersion;
    if (!connection) return;
    void readAccess(connection, tab).then((read) => ({ key, read }), (e: unknown) => ({ key, failure: accessFailure(failureOf(e)) })).then((next) => {
      if (version !== accessVersion) return;
      access = next;
      if (!("read" in next)) { people.scrollTop = 0; accessAt = ""; }
      settleAccess();
      paint();
    });
  }

  /** Keeps the selection on a line that is on the list, and reads the rest of it. */
  function settleAccess() {
    if (!accessRow()) accessPick[accessTab] = [accessRows()[0]].map((item) => (item ? accessId(item) : ""))[0]!;
    readMoreAccess();
  }

  /** Reads what the detail of the selected user or role has and its list does not, after a short pause. */
  function readMoreAccess() {
    if (accessMoreTimer) clearTimeout(accessMoreTimer);
    accessMoreTimer = undefined;
    const version = ++accessMoreVersion;
    const item = accessRow();
    if (!live || !item || !accessHasMore(item)) return;
    const [connection, key] = [serverName, accessMoreKey(item)];
    accessMoreTimer = setTimeout(() => {
      void readAccessMore(connection, item.tab as AccessMore["tab"], accessId(item)).then((found) => ({ key, found }), (e: unknown) => ({ key, failure: accessFailure(failureOf(e)) })).then((next) => {
        if (version !== accessMoreVersion) return;
        accessMore = next;
        if (mode === "browse" && focus === "access") paint();
      });
    }, DETAIL_DELAY_MS);
    accessMoreTimer.unref?.();
  }

  /** Reads the state of the level and its open list; what is on the screen stays until the answers come. A node that does not answer is not asked. */
  function refreshWall() {
    const [connection, level, scope, tab, key, levelKey] = [serverName, wallLevel, wallScope(), wallTab, wallKey(), wallLevelKey()];
    const version = ++wallVersion;
    const stateVersion = ++wallNowVersion;
    if (!connection || wallOffline()) return;
    void readWallState(connection, level).then((state) => ({ key: levelKey, state }), (e: unknown) => ({ key: levelKey, failure: wallFailure(failureOf(e)) })).then((next) => {
      if (stateVersion !== wallNowVersion) return;
      wallNow = next;
      if (tab === "options" && !("state" in next)) { walls.scrollTop = 0; wallAt = ""; }
      if (tab === "options") settleWall();
      paint();
    });
    if (tab === "options") return;
    void readWall(connection, scope, tab).then((read) => ({ key, read }), (e: unknown) => ({ key, failure: wallFailure(failureOf(e)) })).then((next) => {
      if (version !== wallVersion) return;
      const before = wallRow();
      const moved = "read" in next && next.read.digest !== wallRead()?.digest;
      wallList = next;
      if (!("read" in next)) { walls.scrollTop = 0; wallAt = ""; }
      // Somebody else changed the list: the selection stays on its rule, which may have another position now.
      if (moved && before?.tab === "rules" && wallSet !== key) {
        const same = wallRows().filter((item) => item.tab === "rules" && sameRule(item.entry, before.entry)).map(wallId);
        if (same.length && !same.includes(wallId(before))) wallPicks[key] = same[0]!;
      }
      if (wallSet === key) wallSet = "";
      settleWall();
      paint();
    });
  }

  /** Keeps the selection on a line that is on the list, and reads the rest of it. */
  function settleWall() {
    const rows = wallRows();
    // After the last rule is gone the one before it takes the selection.
    if (!wallRow()) { const item = wallTab === "rules" && Number(wallPicks[wallKey()]) >= rows.length ? rows.at(-1) : rows[0]; wallPicks[wallKey()] = item ? wallId(item) : ""; }
    readMoreWall();
  }

  /** Reads the rules of the selected group or the entries of the selected set, after a short pause. */
  function readMoreWall() {
    if (wallMoreTimer) clearTimeout(wallMoreTimer);
    wallMoreTimer = undefined;
    const version = ++wallMoreVersion;
    const item = wallRow();
    if (!live || !item || !wallHasMore(item)) return;
    const [connection, level, key] = [serverName, wallLevel, wallMoreKey(item)];
    wallMoreTimer = setTimeout(() => {
      void readWallMore(connection, level, item.tab, wallId(item)).then((found) => ({ key, found }), (e: unknown) => ({ key, failure: wallFailure(failureOf(e)) })).then((next) => {
        if (version !== wallMoreVersion) return;
        wallMore = next;
        if (mode === "browse" && focus === "firewall") paint();
      });
    }, DETAIL_DELAY_MS);
    wallMoreTimer.unref?.();
  }

  /** Reads the state of the cluster and its open list; what is on the screen stays until the answers come. */
  function refreshCluster() {
    const [connection, tab, key] = [serverName, clusterTab, clusterKey()];
    const version = ++clusterVersion;
    if (!connection) return;
    void readClusterState(connection).then((state) => ({ key: connection, state }), (e: unknown) => ({ key: connection, failure: clusterFailure(failureOf(e)) })).then((next) => {
      if (version !== clusterVersion) return;
      clusterNow = next;
      // The high availability left with the cluster.
      if (!clusterTabs(clusterState()).includes(clusterTab)) { clusterTab = "nodes"; clusterText = ""; }
      if (clusterTab === "nodes") settleCluster(!("state" in next));
      paint();
    });
    if (tab === "nodes") return;
    void readClusterList(connection, tab).then((read) => ({ key, read }), (e: unknown) => ({ key, failure: clusterFailure(failureOf(e)) })).then((next) => {
      if (version !== clusterVersion) return;
      clusterList = next;
      settleCluster(!("read" in next));
      paint();
    });
  }

  /** Keeps the selection on a line that is on the list. A read that failed starts at the top. */
  function settleCluster(failed = false) {
    if (failed) { quorum.scrollTop = 0; clusterAt = ""; }
    if (!clusterRow()) clusterPicks[clusterKey()] = [clusterRows()[0]].map((item) => (item ? clusterId(item) : ""))[0]!;
  }

  /** Reads the files of cloud-init and who uses them; what is on the screen stays until the answer comes. */
  function refreshSnippets() {
    const key = serverName;
    const version = ++snippetsVersion;
    if (!key) return;
    snippetsStale = false;
    snippetsAt = Date.now();
    void readSnippets(key).then((read) => ({ key, read }), (e: unknown) => ({ key, failure: filesFailure(failureOf(e)) })).then((next) => {
      if (version !== snippetsVersion) return;
      snippets = next;
      if (!("read" in next)) { papers.scrollTop = 0; snippetAt = ""; }
      settleSnippets();
      paint();
    });
  }

  /** Keeps the selection on a file that is on the list, and reads its content. */
  function settleSnippets() {
    const rows = snippetRows();
    // A shared storage answers through one node, which may not be the one of the change.
    if (!snippetRow()) snippetPick = [rows.find((item) => snippetPick.endsWith(` ${item.volume}`)) ?? rows[0]].map((item) => (item ? snippetId(item) : ""))[0]!;
    readBody();
  }

  /** Reads the content of the selected file, masked, after a short pause. A token has none to read. */
  function readBody() {
    if (snippetBodyTimer) clearTimeout(snippetBodyTimer);
    snippetBodyTimer = undefined;
    const version = ++snippetBodyVersion;
    const item = snippetRow();
    if (!live || !item || !onNode()) return;
    const [connection, key] = [serverName, snippetKey(item)];
    snippetBodyTimer = setTimeout(() => {
      void readSnippetContent(connection, item).then((found) => ({ key, ...found }), (e: unknown) => ({ key, failure: filesFailure(failureOf(e)) })).then((next) => {
        if (version !== snippetBodyVersion) return;
        snippetBody = next;
        if (mode === "browse" && focus === "files") paint();
      });
    }, DETAIL_DELAY_MS);
    snippetBodyTimer.unref?.();
  }

  /** Reads the disks and the pools of every node; what is on the screen stays until the answer comes. */
  function refreshDisks() {
    const key = serverName;
    const version = ++disksVersion;
    if (!key) return;
    disksStale = false;
    disksAt = Date.now();
    void readDisks(key).then((read) => ({ key, read }), (e: unknown) => ({ key, failure: disksFailure(failureOf(e)) })).then((next) => {
      if (version !== disksVersion) return;
      platter = next;
      if (!("read" in next)) { platters.scrollTop = 0; diskAt = ""; }
      settleDisks();
      paint();
    });
  }

  /** Keeps the selection on a line that is on the list, and reads what its detail needs. */
  function settleDisks() {
    const keys = diskKeys();
    if (!keys.includes(diskPicks[diskTab])) diskPicks[diskTab] = keys[0] ?? "";
    readDiskItem();
  }

  /** Reads SMART of the selected disk, or the devices of the pool, after a short pause: SMART is slow, and wakes a disk. */
  function readDiskItem() {
    if (diskMoreTimer) clearTimeout(diskMoreTimer);
    diskMoreTimer = undefined;
    const version = ++diskMoreVersion;
    const [disk, pool, connection, key] = [diskRow(), poolRow(), serverName, diskMoreKey()];
    if (!live || (!disk && !pool)) return;
    diskMoreTimer = setTimeout(() => {
      void (disk ? readDiskMore(connection, disk) : readPoolMore(connection, pool!)).then((found) => ({ key, found }), (e: unknown) => ({ key, failure: disksFailure(failureOf(e)) })).then((next) => {
        if (version !== diskMoreVersion) return;
        diskMore = next;
        if (mode === "browse" && focus === "disks") paint();
      });
    }, DETAIL_DELAY_MS);
    diskMoreTimer.unref?.();
  }

  /** Reads the jobs of the server; what is on the screen stays until the answer comes. */
  function refreshJobs() {
    const key = serverName;
    const version = ++jobsVersion;
    if (!key) return;
    void readJobs(key).then((read) => ({ key, read }), (e: unknown) => ({ key, failure: scheduleFailure(failureOf(e)) })).then((next) => {
      if (version !== jobsVersion) return;
      jobs = next;
      const found = jobList() ?? [];
      if (!found.some((j) => j.id === jobPick)) jobPick = found[0]?.id ?? "";
      readCovered();
      paint();
    });
  }

  /** Reads the images of the server; what is on the screen stays until the answer comes. */
  function refreshImages() {
    const key = serverName;
    const version = ++imagesVersion;
    if (!key) return;
    imagesStale = false;
    imagesAt = Date.now();
    void readImages(key).then((found) => ({ key, list: sortedImages(found) }), (e: unknown) => ({ key, failure: imageReadFailure(e) })).then((next) => {
      if (version !== imagesVersion) return;
      images = next;
      // The filter may have been of a type that left.
      if (imageType && !imageRows().length) imageType = undefined;
      const found = imageRows();
      // A shared storage answers through one node, which may not be the one of the download.
      if (!image()) imagePick = [found.find((i) => imagePick.endsWith(` ${i.volume}`)) ?? found[0]].map((i) => (i ? imageId(i) : ""))[0]!;
      paint();
    });
  }

  function imageReadFailure(e: unknown): Failure {
    const failure = failureOf(e);
    return failure.kind === "forbidden" ? { ...failure, kind: "forbidden-image" } : failure;
  }

  function readCovered() {
    const key = coveredKey();
    const version = ++coveredVersion;
    if (!schedule()) return;
    void readJobGuests(serverName, jobPick).then((guests) => ({ key, guests }), (e: unknown) => ({ key, failure: scheduleFailure(failureOf(e)) })).then((next) => {
      if (version !== coveredVersion) return;
      covered = next;
      paint();
    });
  }

  /** Reads the backups of a guest, unless they were read a moment ago and nothing asked for them again. */
  function refreshBackups(row: GuestRow) {
    const key = rowKey(row);
    if (backupsBusy === key || (!backupsStale && backups.key === key && Date.now() - backupsAt < BACKUPS_MS)) return;
    backupsBusy = key;
    backupsStale = false;
    void readBackups(row.connection, row.vmid).then((found) => ({ key, list: found }), (e: unknown) => ({ key, failure: backupReadFailure(e) })).then((next) => {
      if (backupsBusy === key) backupsBusy = "";
      if (key !== guestKey) return;
      backups = next;
      backupsAt = Date.now();
      const ids = backupList()?.map(backupId) ?? [];
      if (!ids.includes(backupPick)) backupPick = ids[0] ?? "";
      paint();
      // Something changed while this was being read.
      if (backupsStale && live) refreshBackups(row);
    });
  }

  function backupReadFailure(e: unknown): Failure {
    const failure = failureOf(e);
    return failure.kind === "forbidden" ? { ...failure, kind: "forbidden-backup" } : failure;
  }

  /** Reads disks, networks, system, snapshots and backups of the selected guest, after a short pause. One read does not wait for the other. */
  function readInfo() {
    if (detailTimer) clearTimeout(detailTimer);
    detailTimer = undefined;
    const version = ++detailVersion;
    const row = guest();
    if (!live || !row) return;
    const key = rowKey(row);
    detailTimer = setTimeout(() => {
      refreshBackups(row);
      // The storage answers for a guest whose node does not; the rest needs the node.
      if (row.status === "unknown") return;
      if (!row.template) {
        void readSnapshots(row.connection, row.vmid).then((found) => ({ key, list: found }), (e: unknown) => ({ key, failure: failureOf(e) })).then((next) => {
          if (version !== detailVersion) return;
          snapshots = next;
          const names = snapshotList()?.map((s) => s.name) ?? [];
          if (!names.includes(snapName)) snapName = names[0] ?? "";
          paint();
        });
      }
      void readGuest(row.connection, row.vmid).then((value) => {
        if (version !== detailVersion) return;
        info = value;
        infoFailure = undefined;
      }, (e: unknown) => {
        if (version !== detailVersion) return;
        info = undefined;
        infoFailure = failureOf(e);
      }).then(() => {
        if (version !== detailVersion) return;
        infoKey = key;
        if (mode === "browse" || mode === "filter") paint();
      });
    }, DETAIL_DELAY_MS);
    detailTimer.unref?.();
  }

  /* ------------------------------------------------------------ Actions */

  function pickGuest(key: string) {
    if (busy()) return;
    leaveEditor();
    closeFilter();
    mode = "browse";
    focus = "guests";
    notice = "";
    const changed = key !== guestKey;
    guestKey = key;
    if (changed) awaited = "";
    if (changed || infoKey !== key) readInfo();
    paint();
  }

  /** Gives the focus to the snapshots of the selected guest. */
  function pickSnapshot(name: string) {
    if (busy() || !guest()) return;
    leaveEditor();
    closeFilter();
    mode = "browse";
    focus = lower = "snapshots";
    notice = "";
    snapName = name;
    paint();
  }

  /** Gives the focus to the backups of the selected guest. */
  function pickBackup(id: string) {
    if (busy() || !guest()) return;
    leaveEditor();
    closeFilter();
    mode = "browse";
    focus = lower = "backups";
    notice = "";
    backupPick = id;
    paint();
  }

  /** Opens the cloud-init of the selected VM, or says that a container has none. */
  function openCloud() {
    const row = guest();
    if (dialog || busy() || !row || row.status === "unknown") return;
    const refusal = cloudRefusal(row);
    if (refusal) return refuse({ kind: "cloudSet", row, options: {}, keys: { enters: [], leaves: [] } }, refusal);
    beforeForm();
    focus = "cloud";
    cloudPick = "edit";
    dump = undefined;
    clouds.scrollTop = 0;
    paint();
    readInfo();
  }

  function runCloud(action: CloudAction) {
    const row = guest();
    if (dialog || busy() || !row) return;
    if (mode !== "browse") beforeForm();
    cloudPick = action;
    if (action === "edit") openCloudForm(row);
    else if (action === "add") openCloudDriveForm(row);
    else if (action === "dump") openDump("user");
    else begin({ kind: action === "remove" ? "cloudRemove" : "cloudRegenerate", row, options: action === "remove" ? { remove: true } : {} });
  }

  /** Reads the console of the guest or of the node and shows its notice. */
  function showConsole(target: ConsoleTarget) {
    if (dialog || busy()) return;
    beforeForm();
    const version = ++talkVersion;
    mode = "console";
    talk = { step: "read", target };
    paint();
    void readNotice(target).then((found): ConsoleTalk => ({ step: "notice", target, notice: found }), (e: unknown): ConsoleTalk => ({ step: "failed", target, failure: failureOf(e), ended: false })).then((next) => {
      if (version !== talkVersion || mode !== "console") return;
      talk = next;
      paint();
    });
  }

  function openConsole() {
    const row = guest();
    if (row) showConsole({ kind: "guest", row });
  }

  /** The shell of the node of the server; with more than one node, asks which. */
  function openShell() {
    const view = server();
    if (dialog || busy() || !view?.nodes.length) return;
    const { nodes, connection } = view;
    if (nodes.length === 1) return showConsole({ kind: "node", connection: connection.name, node: nodes[0]!.name });
    beforeForm();
    ++talkVersion;
    if (!nodes.some((n) => n.name === nodePick)) nodePick = nodes[0]!.name;
    mode = "console";
    talk = { step: "pick", connection: connection.name };
    paint();
  }

  function pickNode(name: string) {
    if (talk?.step !== "pick" || mode !== "console") return;
    nodePick = name;
    showConsole({ kind: "node", connection: talk.connection, node: name });
  }

  function rereadConsole() {
    if (talk && talk.step !== "pick") showConsole(talk.target);
  }

  function closeConsole() {
    ++talkVersion;
    talk = undefined;
    mode = "browse";
    paint();
  }

  /** Gives the terminal to the session; the selection waits for it as it is. */
  async function enterConsole() {
    if (mode !== "console" || talk?.step !== "notice" || !talk.notice.open) return;
    const { target } = talk;
    mode = "session";
    talk = { step: "open", target };
    notice = "";
    paint();
    const outcome = await runSession(ctx.renderer, target);
    if ("failure" in outcome) {
      mode = "console";
      talk = { step: "failed", target, failure: outcome.failure, ended: true };
    } else {
      mode = "browse";
      talk = undefined;
      notice = endLine(outcome.ended, target);
    }
    // The machine may have been stopped from inside.
    if (live) { load(); readInfo(); }
  }

  /** Reads one part of the generated configuration and shows it. */
  function openDump(type: CloudInitDumpType) {
    const row = guest();
    if (busy() || !row) return;
    const version = ++dumpVersion;
    dump = { type };
    clouds.scrollTop = 0;
    paint();
    void runProxmox(dumpRequest(row, type)).then((result) => ({ type, text: (result.data as { text: string }).text }), (e: unknown) => ({ type, failure: cloudFailure(failureOf(e)) })).then((next) => {
      if (version !== dumpVersion || !dump) return;
      dump = next;
      paint();
    });
  }

  function closeDump() {
    ++dumpVersion;
    dump = undefined;
    clouds.scrollTop = 0;
    paint();
  }

  /** The panels of a server open on the one with the focus, or on the one of the selected guest. */
  function followServer() {
    const row = guest();
    if (focus !== "servers" && !ofServer() && row) serverName = row.connection;
  }

  /** Gives the place of the guests to the network of a node. */
  function openNetwork() {
    if (busy() || !views?.length) return;
    followServer();
    const view = server();
    if (!view || (view.loading && !view.nodes.length)) return;
    netNode = defaultNode();
    beforeForm();
    focus = "network";
    netWaits = false;
    netAt = "";
    wires.scrollTop = 0;
    refreshNetwork();
    paint();
  }

  function pickInterface(name: string) {
    if (busy()) return;
    if (mode !== "browse") beforeForm();
    notice = "";
    netWaits = false;
    const changed = name !== netPick;
    netPick = name;
    if (changed) readUse();
    paint();
  }

  /** The node `step` places away, around the ends. */
  function stepNode(step: number) {
    const names = (server()?.nodes ?? []).map((n) => n.name);
    if (busy() || names.length < 2) return;
    if (mode !== "browse") beforeForm();
    notice = "";
    netNode = names[(names.indexOf(netNode) + step + names.length) % names.length]!;
    netType = undefined;
    netPick = "";
    wires.scrollTop = waits.scrollTop = 0;
    refreshNetwork();
    paint();
  }

  function showWaits(on: boolean) {
    if (busy() || (on && !netState())) return;
    if (mode !== "browse") beforeForm();
    netWaits = on;
    waits.scrollTop = 0;
    paint();
  }

  /** Applies or discards what waits. After a failure, Enter brings the plan of what waits by then. */
  function beginPending(kind: "netApply" | "netRevert") {
    if (dialog || busy() || !netState()?.pending) return;
    const next: NetworkJob = { kind, connection: serverName, node: netNode, name: netNode };
    const open = () => begin(next, open);
    open();
  }

  /** Shows why the network does not change from here: the text is the cause itself. */
  const refuseNetwork = (kind: "netSet" | "netRemove", row: NetworkInterface, message: string) =>
    refuse({ connection: serverName, node: row.node, name: row.name, ...(kind === "netSet" ? { kind, options: {} } : { kind }) }, { kind: "network-refused", message });

  function beginNetworkRemoval() {
    const row = netRow();
    if (dialog || busy() || !row) return;
    const refusal = removalRefusal(row);
    if (refusal) refuseNetwork("netRemove", row, refusal);
    else begin({ kind: "netRemove", connection: serverName, node: row.node, name: row.name });
  }

  /** Asks for the type of the new interface; the form of the answer opens when this one closes. */
  function openNetworkKindForm() {
    if (dialog || busy() || !netState()) return;
    beforeForm();
    let type: NetworkType | undefined;
    dialog = proxmoxForm(ctx.renderer, ctx.theme, { title: tr("px.f.netNew", { node: clean(netNode) }), fields: networkKindFields(), action: () => ({ label: tr("px.f.next"), keys: tr("px.f.keysNext") }) }, (values) => {
      type = values.type as NetworkType;
      return undefined;
    }, () => {
      dialog = undefined;
      if (type && live) openNetworkForm(type);
    });
  }

  /** Form of a new interface or, with `row`, of one that exists. `filled` is what it had when its change was refused or failed. */
  function openNetworkForm(type: NetworkType, row?: NetworkInterface, filled?: FormValues) {
    if (dialog || busy() || !netState()) return;
    const refusal = row && changeRefusal(row);
    if (row && refusal) return refuseNetwork("netSet", row, refusal);
    beforeForm();
    const [connection, node, all] = [serverName, netNode, netAll()];
    dialog = proxmoxForm(ctx.renderer, ctx.theme, {
      title: row ? tr("px.f.editOf", { name: clean(row.name) }) : tr(`px.f.net.${type as "bridge" | "vlan" | "bond"}`, { node: clean(node) }),
      fields: networkFields(type, all, row), initial: filled ?? networkValues(type, all, row), long: true,
    }, (values) => {
      const problem = checkNetwork(type, values, all, node, row);
      if (problem) return problem;
      const again = () => openNetworkForm(type, row, values);
      if (row) begin({ kind: "netSet", connection, node, name: row.name, options: networkChanges(row, values) }, again);
      else begin({ kind: "netCreate", connection, node, name: networkName(type, values), options: networkCreateOptions(type as "bridge" | "vlan" | "bond", values) }, again);
      return undefined;
    }, () => { dialog = undefined; });
  }

  /** Gives the place of the guests to the storages that the server defines. */
  function openStores() {
    if (busy() || !views?.length) return;
    followServer();
    beforeForm();
    if (stores.key !== serverName) { storePick = ""; storeType = undefined; }
    focus = "stores";
    storeAt = "";
    shelves.scrollTop = 0;
    refreshStores();
    paint();
  }

  function pickStorage(name: string) {
    if (busy()) return;
    if (mode !== "browse") beforeForm();
    notice = "";
    const changed = name !== storePick;
    storePick = name;
    if (changed) readStoreUse();
    paint();
  }

  /** Shows why a storage does not change from here: the text is the cause itself. */
  const refuseStorage = (kind: "storeSet" | "storeRemove", { name }: StorageDefinition, message: string) =>
    refuse({ connection: serverName, name, ...(kind === "storeSet" ? { kind, options: {}, password: false } : { kind }) }, { kind: "storage-refused", message });

  function beginStorageRemoval() {
    const row = storeRow();
    if (dialog || busy() || !row) return;
    const refusal = storageRemovalRefusal(row);
    if (refusal) refuseStorage("storeRemove", row, refusal);
    else begin({ kind: "storeRemove", connection: serverName, name: row.name });
  }

  const isLocal = () => server()?.connection.mode === "local";

  /** Asks for the type of the new storage; the form of the answer opens when this one closes. */
  function openStorageKindForm() {
    if (dialog || busy() || stores.key !== serverName || !stores.list) return;
    beforeForm();
    const local = isLocal();
    let type: EditableStorageType | undefined;
    dialog = proxmoxForm(ctx.renderer, ctx.theme, { title: tr("px.f.storeNew", { name: clean(serverName) }), fields: storageKindFields(local), action: () => ({ label: tr("px.f.next"), keys: tr("px.f.keysNext") }) }, (values) => {
      const picked = values.type as EditableStorageType;
      const problem = checkStorageKind(picked, local);
      if (!problem) type = picked;
      return problem;
    }, () => {
      dialog = undefined;
      if (type && live) openStorageForm(type);
    });
  }

  /** Form of a new storage or, with `row`, of one that exists. `filled` is what it had when its change was refused or failed, without the password that `retype` asks for again. */
  function openStorageForm(type: EditableStorageType, row?: StorageDefinition, filled?: FormValues, retype = false) {
    if (dialog || busy()) return;
    const refusal = row && storageChangeRefusal(row);
    if (row && refusal) return refuseStorage("storeSet", row, refusal);
    beforeForm();
    const [connection, local, taken] = [serverName, isLocal(), storeAll().map((s) => s.name)];
    dialog = proxmoxForm(ctx.renderer, ctx.theme, {
      title: row ? tr("px.f.editOf", { name: clean(row.name) }) : tr(type === "dir" ? "px.f.store.dir" : "px.f.store", { type: storageTypeWord(type), name: clean(connection) }),
      fields: storageFields(type, (server()?.nodes ?? []).map((n) => n.name), { local, again: retype, ...(row ? { row } : {}) }), initial: filled ?? storageValues(type, row), long: true,
    }, (values, typedSecret) => {
      const problem = checkStorage({ type, taken, local, ...(row ? { row } : {}) }, values, typedSecret);
      if (problem) return problem;
      const password = typedSecret !== "";
      const again = () => openStorageForm(type, row, values, password);
      const change = row ? { kind: "storeSet" as const, name: row.name, options: storageChanges(type, row, values, local) } : { kind: "storeCreate" as const, name: values.name!, options: storageCreateOptions(type, values, local) };
      begin({ ...change, connection, password }, again, password ? typedSecret : undefined);
      return undefined;
    }, () => { dialog = undefined; });
  }

  /** Shows what is in effect of a user or of a token, on every path or on one. */
  function openHeld(name: string, path = "") {
    if (dialog || busy()) return;
    beforeForm();
    held = { name, path };
    people.scrollTop = 0;
    readHeld();
    paint();
  }

  /** Reads it again; what is on the screen stays until the answer comes. */
  function readHeld() {
    if (!held) return;
    const { name, path } = held;
    const version = ++heldVersion;
    void readEffective(serverName, name, path).then((found) => ({ name, path, found }), (e: unknown) => ({ name, path, failure: accessFailure(failureOf(e), name) })).then((next) => {
      if (version !== heldVersion || !held) return;
      held = next;
      if (focus === "access" && mode === "browse") paint();
    });
  }

  function closeHeld() {
    held = undefined;
    ++heldVersion;
    accessAt = "";
    people.scrollTop = 0;
    paint();
  }

  /** A name in the title of a form, which is not drawn at all when it is wider than the form. */
  const heading = (name: string) => fit(clean(name), 44).trimEnd();

  function openHeldPath() {
    if (dialog || busy() || !held) return;
    const { name, path } = held;
    dialog = proxmoxForm(ctx.renderer, ctx.theme, {
      title: tr("px.ac.f.effective", { name: heading(name) }), fields: effectiveFields(serverPaths()), initial: { path },
      action: () => ({ label: tr("px.ac.f.see"), keys: tr("px.ac.f.keysSee") }),
    }, (values) => {
      const problem = checkEffective(values);
      if (problem) return problem;
      // The form is still open here, and what it asked for is read once it closes.
      queueMicrotask(() => { if (live && focus === "access" && held) openHeld(name, (values.path ?? "").trim()); });
      return undefined;
    }, () => { dialog = undefined; });
  }

  /** The paths that this server has, to choose from. */
  function serverPaths(): string[] {
    const view = server();
    return accessPaths((view?.guests ?? []).map((g) => g.vmid), (view?.storage ?? []).map((s) => s.name), (view?.nodes ?? []).map((n) => n.name));
  }

  /** Gives the place of the guests to the access of the server, on the list that was open. */
  function openAccess() {
    if (busy() || !views?.length) return;
    followServer();
    beforeForm();
    if (accessServer !== serverName) { accessPick = {}; accessText = ""; accessTab = "users"; }
    accessServer = serverName;
    held = undefined;
    focus = "access";
    accessAt = "";
    people.scrollTop = 0;
    refreshAccess();
    paint();
  }

  /** Changes the list. The filter belongs to the list that it was typed for. */
  function showAccess(tab: AccessTab) {
    if (busy()) return;
    beforeForm();
    if (tab === accessTab) return;
    accessTab = tab;
    accessText = accessAt = "";
    people.scrollTop = 0;
    refreshAccess();
    paint();
  }

  function pickAccess(id: string) {
    if (busy()) return;
    if (mode !== "browse") beforeForm();
    notice = "";
    const changed = id !== accessPick[accessTab];
    accessPick[accessTab] = id;
    if (changed) readMoreAccess();
    paint();
  }

  function filterAccess(text: string) {
    accessText = text;
    accessAt = "";
    settleAccess();
    paint();
  }

  const refuseAccess = (kind: AccessJob["kind"], name: string, failure: Failure) => refuse({ kind, connection: serverName, name, args: [], options: {} }, failure);
  const accessRefused = (message: string): Failure => ({ kind: "access-refused", message });

  function beginAccessRemoval() {
    const item = accessRow();
    if (dialog || busy() || !item) return;
    const next = accessRemoval(serverName, item);
    const refusal = accessRemovalRefusal(item);
    if (refusal) refuse(next, accessRefused(refusal));
    else begin(next);
  }

  /** Reads what the form offers and then opens it: for a new line of the open list or, with `item`, for one that exists. `filled` is what it had when its change was refused or failed, without the password that `retype` asks for again. */
  function openAccessForm(item?: AccessItem, filled?: FormValues, retype = false) {
    const read = accessRead();
    if (dialog || busy() || !read) return;
    const [connection, tab] = [serverName, accessTab];
    const kind = ({ users: ["userCreate", "userSet"], groups: ["groupCreate", "groupSet"], roles: ["roleCreate", "roleSet"], tokens: ["tokenCreate", "tokenSet"], permissions: ["aclGrant", "aclSet"] } as const)[tab][item ? 1 : 0];
    const refusal = item && accessChangeRefusal(item);
    if (item && refusal) return refuseAccess(kind, accessName(item), accessRefused(refusal));
    beforeForm();
    notice = tr("px.ac.opening");
    paint();
    const version = ++formVersion;
    const current = () => version === formVersion && live && !dialog && mode === "browse" && focus === "access" && accessTab === tab && serverName === connection;
    void readAccessChoices(connection, tab, item !== undefined).then((choices) => {
      if (!current()) return;
      notice = "";
      paint();
      const { fields, initial, submit } = accessForm(connection, tab, read, choices, item, retype);
      dialog = proxmoxForm(ctx.renderer, ctx.theme, {
        title: item ? tr(tab === "permissions" ? "px.ac.f.permission" : "px.f.editOf", { name: heading(accessName(item)) }) : tr("px.ac.f.new", { what: tr(`px.ac.new.${tab}`), name: clean(connection) }),
        fields, initial: filled ?? initial, long: true,
      }, (values, typedSecret) => {
        const made = submit(values, typedSecret);
        if ("message" in made) return made;
        begin(made, () => openAccessForm(item, values, made.password === true), made.password ? typedSecret : undefined);
        return undefined;
      }, () => { dialog = undefined; });
    }, (e: unknown) => {
      if (current()) refuseAccess(kind, item ? accessName(item) : connection, accessFailure(failureOf(e)));
    });
  }

  /** The fields of the form of a list, what it opens with, and the change it becomes or what is wrong with it. */
  function accessForm(connection: string, tab: AccessTab, read: AccessRead, choices: AccessChoices, item: AccessItem | undefined, again: boolean): { fields: FormField[]; initial: FormValues; submit: (values: FormValues, password: string) => FormProblem | AccessJob } {
    const [local, taken] = [isLocal(), read.items.map(accessId)];
    if (tab === "users") {
      const form = { connection, local, realms: choices.realms, groups: choices.groups, taken, again, ...(item?.tab === "users" ? { row: item.entry } : {}) };
      return { fields: userFields(form), initial: userValues(form), submit: (values, typedPassword) => {
        // One that was typed before the realm changed does not go.
        const password = takesUserPassword(form, values.realm) ? typedPassword : "";
        return checkUser(form, values, password) ?? userJob(form, values, password !== "");
      } };
    }
    if (tab === "groups") {
      const form = { connection, taken, ...(item?.tab === "groups" ? { row: item.entry } : {}) };
      return { fields: groupFields(form), initial: groupValues(form.row), submit: (values) => checkGroup(form, values) ?? groupJob(form, values) };
    }
    if (tab === "roles") {
      const form = { connection, privileges: read.privileges, taken, ...(item?.tab === "roles" ? { row: item.entry } : {}) };
      return { fields: roleFields(form), initial: roleValues(form.row), submit: (values) => checkRole(form, values) ?? roleJob(form, values) };
    }
    if (tab === "tokens") {
      const form = { connection, local, users: choices.users, taken, connectionTaken: connectionExists, ...(item?.tab === "tokens" ? { row: item.entry } : {}) };
      return { fields: tokenFields(form), initial: tokenValues(form.row), submit: (values) => checkToken(form, values) ?? tokenJob(form, values) };
    }
    if (item?.tab === "permissions") return { fields: propagateFields, initial: { propagate: item.entry.propagate ? "yes" : "" }, submit: (values) => checkPropagate(item.entry, values) ?? propagateJob(connection, item.entry, values) };
    return { fields: grantFields({ connection, paths: serverPaths(), ...choices }), initial: GRANT_VALUES, submit: (values) => checkGrant(values) ?? grantJob(connection, values) };
  }

  /** Gives the place of the guests to the firewall of the server, on the level and the list that were open. */
  function openWall() {
    if (busy() || !views?.length) return;
    followServer();
    beforeForm();
    const nodes = server()?.nodes.map((n) => n.name) ?? [];
    if (wallServer !== serverName) { wallPicks = {}; wallText = wallGroup = wallNode = ""; wallTab = "rules"; wallLevel = CLUSTER; }
    wallServer = serverName;
    if (wallLevel.kind !== "node" || !nodes.includes(wallNode)) wallNode = defaultNode();
    // The selected machine may be another one by now.
    if (!wallLevels().some((level) => scopeId(level) === scopeId(wallLevel))) { wallLevel = CLUSTER; wallText = ""; }
    wallLog = undefined;
    focus = "firewall";
    wallAt = "";
    walls.scrollTop = 0;
    refreshWall();
    paint();
  }

  /** Changes what is on the screen. The filter belongs to the list that it was typed for. */
  function showWall(change: () => void) {
    if (busy()) return;
    beforeForm();
    const before = wallKey();
    change();
    wallLog = undefined;
    ++wallLogVersion;
    if (!wallTabs(wallLevel).includes(wallTab)) wallTab = "rules";
    if (wallKey() !== before) wallText = "";
    wallAt = "";
    walls.scrollTop = 0;
    refreshWall();
    paint();
  }
  const showWallTab = (tab: WallTab) => showWall(() => { wallGroup = ""; wallTab = tab; });
  const showWallLevel = (level: FirewallScope) => showWall(() => { if (wallGroup) { wallGroup = ""; wallTab = "groups"; } wallLevel = level; });
  const openWallGroup = (name: string) => showWall(() => { wallGroup = name; wallTab = "rules"; });
  const closeWallGroup = () => showWall(() => { wallGroup = ""; wallTab = "groups"; });
  function stepWallTab(step: number) {
    const tabs = wallTabs(wallLevel);
    showWallTab(tabs[(tabs.indexOf(wallGroup ? "groups" : wallTab) + step + tabs.length) % tabs.length]!);
  }
  function stepWallLevel() {
    const levels = wallLevels();
    showWallLevel(levels[(levels.findIndex((level) => scopeId(level) === scopeId(wallLevel)) + 1) % levels.length]!);
  }
  function stepWallNode() {
    const names = (server()?.nodes ?? []).map((n) => n.name);
    if (busy() || wallLevel.kind !== "node" || names.length < 2) return;
    wallNode = names[(names.indexOf(wallNode) + 1) % names.length]!;
    showWallLevel({ kind: "node", node: wallNode });
  }

  function pickWall(id: string) {
    if (busy()) return;
    if (mode !== "browse") beforeForm();
    notice = "";
    const changed = id !== wallPicks[wallKey()];
    wallPicks[wallKey()] = id;
    if (changed) readMoreWall();
    paint();
  }

  function filterWall(text: string) {
    wallText = text;
    wallAt = "";
    settleWall();
    paint();
  }

  function readWallLines() {
    const version = ++wallLogVersion;
    void readWallLog(serverName, wallLevel).then((lines) => ({ lines }), (e: unknown) => ({ failure: wallFailure(failureOf(e)) })).then((next) => {
      if (version !== wallLogVersion || !wallLog) return;
      const first = !wallLog.lines;
      wallLog = next;
      if (focus !== "firewall" || mode !== "browse") return;
      paint();
      // The newest lines are the last ones.
      if (first) queueMicrotask(() => { if (usable() && wallLog) walls.scrollTo(walls.scrollHeight); });
    });
  }
  function openWallLog() {
    if (busy() || wallLevel.kind === "cluster" || wallOffline()) return;
    beforeForm();
    wallLog = {};
    walls.scrollTop = 0;
    readWallLines();
    paint();
  }
  function closeWallLog() {
    wallLog = undefined;
    ++wallLogVersion;
    wallAt = "";
    walls.scrollTop = 0;
    paint();
  }

  const wallRefused = (message: string): Failure => ({ kind: "firewall-refused", message });
  const refuseWall = (kind: WallJob["kind"], name: string, failure: Failure) => refuse({ kind, connection: serverName, scope: wallScope(), name, args: [], options: {} }, failure);
  /** The rule with the selection and the digest of the list it is on, which every change of it carries. */
  const wallRule = (): { entry: FirewallRule; digest: string | null } | undefined => { const item = wallRow(); return item?.tab === "rules" ? { entry: item.entry, digest: wallRead()!.digest } : undefined; };

  function moveRule(step: 1 | -1) {
    const found = wallRule();
    if (dialog || busy() || !found) return;
    const { entry: { pos }, digest } = found;
    if (pos + step >= 0 && pos + step < wallRead()!.items.length) return begin(ruleMove(serverName, wallScope(), pos, step, digest));
    beforeForm();
    notice = tr(step < 0 ? "px.fw.first" : "px.fw.last");
    paint();
  }
  /** Turns the selected rule on or off or, on the options, the firewall of the level. */
  function switchWall() {
    const found = wallRule();
    const state = wallState();
    if (dialog || busy()) return;
    if (found) begin(ruleSwitch(serverName, wallScope(), found.entry, found.digest));
    else if (wallTab === "options" && state) begin(wallSwitch(serverName, wallLevel, wallNameOf(wallLevel), !state.summary.enabled));
  }
  function beginWallRemoval() {
    const item = wallRow();
    if (dialog || busy() || !item || item.tab === "options") return;
    begin(wallRemoval(serverName, wallScope(), item, wallRead()!.digest));
  }
  function openNewWall() {
    if (!wallRead() || wallTab === "options") return;
    openWallForm(wallTab === "rules" ? { what: "rule", scope: wallScope(), digest: null } : { what: "name", name: wallTab === "groups" ? "group" : wallTab === "aliases" ? "alias" : "ipset" });
  }
  function editWall() {
    const item = wallRow();
    if (dialog || busy() || !item) return;
    const refusal = wallChangeRefusal(item);
    if (refusal) return refuseWall(item.tab === "rules" ? "fwRuleSet" : "fwEntryAdd", item.tab === "rules" ? ruleName(wallScope(), item.entry.pos) : wallName(item), wallRefused(refusal));
    if (item.tab === "rules") openWallForm({ what: "rule", scope: wallScope(), row: item.entry, digest: wallRead()!.digest });
    else if (item.tab === "options") openWallForm({ what: "options" });
    else if (item.tab !== "ipsets") openWallForm({ what: "name", name: item.tab === "groups" ? "group" : "alias", row: item.entry });
  }
  /** From a change that may close port 8006 to the form of the rule that keeps it open. */
  function createManagement() {
    if (dialog || mode !== "type" || !job || !isWallJob(job) || !offersManagement(plan.data)) return;
    const scope = managementScope(plan.data);
    ++planVersion;
    openWallForm({ what: "rule", scope, digest: null }, managementValues());
  }

  /** Gives the place of the guests to the cluster of the server, on the list that was open. */
  function openCluster() {
    if (busy() || !views?.length) return;
    followServer();
    beforeForm();
    if (clusterServer !== serverName) { clusterPicks = {}; clusterText = ""; clusterTab = "nodes"; }
    clusterServer = serverName;
    joinData = undefined;
    focus = "cluster";
    clusterAt = "";
    quorum.scrollTop = 0;
    refreshCluster();
    paint();
  }

  /** Changes the list on the screen. The filter belongs to the list that it was typed for. */
  function showClusterTab(tab: ClusterTab) {
    if (busy()) return;
    beforeForm();
    if (tab !== clusterTab) clusterText = "";
    clusterTab = tab;
    clusterAt = "";
    quorum.scrollTop = 0;
    refreshCluster();
    paint();
  }
  function stepClusterTab(step: number) {
    const tabs = clusterTabs(clusterState());
    showClusterTab(tabs[(tabs.indexOf(clusterTab) + step + tabs.length) % tabs.length]!);
  }

  function pickCluster(id: string) {
    if (busy()) return;
    if (mode !== "browse") beforeForm();
    notice = "";
    clusterPicks[clusterKey()] = id;
    paint();
  }

  function filterCluster(text: string) {
    clusterText = text;
    clusterAt = "";
    settleCluster();
    paint();
  }

  function readJoin() {
    const version = ++joinVersion;
    void readJoinInfo(serverName).then((found) => ({ found }), (e: unknown) => ({ failure: clusterFailure(failureOf(e)) })).then((next) => {
      if (version !== joinVersion || !joinData) return;
      joinData = next;
      if (focus === "cluster" && mode === "browse") paint();
    });
  }
  /** In a cluster, what another node needs to join it; on a server alone, the guide to join one. */
  function openJoin() {
    const state = clusterState();
    if (dialog || busy() || clusterTab !== "nodes" || !state) return;
    if (!state.clustered) return openClusterForm({ what: "join" });
    beforeForm();
    joinData = {};
    quorum.scrollTop = 0;
    readJoin();
    paint();
  }
  function closeJoin() {
    joinData = undefined;
    ++joinVersion;
    clusterAt = "";
    quorum.scrollTop = 0;
    paint();
  }

  function openNewCluster() {
    const found = clusterRead();
    if (!found?.supported) return;
    if (clusterTab === "nodes" && clusterState()?.clustered === false) openClusterForm({ what: "create" });
    else if (clusterTab === "ha") openClusterForm({ what: "resource" });
    else if (clusterTab === "groups") openClusterForm({ what: "group" });
  }
  function editCluster() {
    const item = clusterRow();
    if (item?.tab === "ha") openClusterForm({ what: "resource", row: item.entry });
    else if (item?.tab === "groups") openClusterForm({ what: "group", row: item.entry });
    else if (item?.tab === "options") openClusterForm({ what: "options" });
  }
  function moveMachine(kind: "haMigrate" | "haRelocate") {
    const item = clusterRow();
    if (item?.tab === "ha") openClusterForm({ what: "move", kind, row: item.entry });
  }
  function beginClusterRemoval() {
    const item = clusterRow();
    if (dialog || busy() || !item || item.tab === "options" || (item.tab === "nodes" && !clusterState()?.clustered)) return;
    const why = item.tab === "nodes" ? nodeRemovalRefusal(item.entry) : undefined;
    const next = clusterRemoval(serverName, item);
    if (why) refuse(next, refusedCluster(why)); else begin(next);
  }

  type ClusterAsk = { what: "resource"; row?: HaResource } | { what: "move"; kind: "haMigrate" | "haRelocate"; row: HaResource } | { what: "group"; row?: HaGroup } | { what: "options" | "create" | "join" };
  interface ClusterForm { title: string; fields: FormField[]; initial: FormValues; submit: (values: FormValues) => FormProblem | ClusterJob }

  /** Reads what the form offers and then opens it. `filled` is what it had when its change was refused or failed. */
  function openClusterForm(ask: ClusterAsk, filled?: FormValues) {
    if (dialog || busy()) return;
    const key = clusterKey();
    beforeForm();
    notice = tr("px.clu.opening");
    paint();
    const version = ++formVersion;
    const current = () => version === formVersion && live && !dialog && mode === "browse" && focus === "cluster" && clusterKey() === key;
    void clusterForm(ask).then((form) => {
      if (!current()) return;
      notice = "";
      paint();
      if (!form) return;
      if ("kind" in form) return refuse(resourceJob(ask.what === "move" ? ask.kind : "haSet", serverName, (ask as { row: HaResource }).row), form);
      dialog = proxmoxForm(ctx.renderer, ctx.theme, { title: form.title, fields: form.fields, initial: filled ?? form.initial, long: true }, (values) => {
        const made = form.submit(values);
        if ("message" in made) return made;
        begin(made, () => openClusterForm(ask, values));
        return undefined;
      }, () => { dialog = undefined; });
    }, (e: unknown) => {
      if (!current()) return;
      const failure = clusterFailure(failureOf(e));
      if (ask.what === "resource" || ask.what === "move") refuse(ask.row ? resourceJob(ask.what === "move" ? ask.kind : "haSet", serverName, ask.row) : { ...resourceJob("haAdd", serverName, { vmid: 0, name: "" }), name: serverName }, failure);
      else refuse(namedJob("haGroupSet", serverName, serverName), failure);
    });
  }

  /** The form that was asked for, or why it does not open. */
  async function clusterForm(ask: ClusterAsk): Promise<ClusterForm | Failure | undefined> {
    const [connection, state, read] = [serverName, clusterState(), clusterRead()];
    const named = (what: string) => tr("px.ac.f.new", { what, name: heading(connection) });
    switch (ask.what) {
      case "create": return { title: named(tr("px.clu.a.clusterCreate")), fields: createClusterFields(), initial: {}, submit: (values) => checkCreateCluster(values) ?? createClusterJob(connection, values) };
      case "join": return { title: tr("px.clu.a.clusterJoin"), fields: joinFields(), initial: {}, submit: (values) => checkJoin(values) ?? joinJob(connection, values) };
      case "options": {
        const options = (read?.items ?? []).flatMap((item) => (item.tab === "options" && !item.entry.other ? [{ name: item.entry.name as ClusterOptionName, value: item.entry.value, default: item.entry.fallback, isDefault: item.entry.value === null }] : []));
        const form = { connection, options };
        return { title: tr("px.clu.f.options"), fields: clusterOptionFields(form), initial: clusterOptionValues(form), submit: (values) => checkClusterOptions(form, values) ?? clusterOptionsJob(form, values) };
      }
      case "group": {
        const form = { connection, nodes: (state ?? await readClusterState(connection)).nodes, taken: (read?.items ?? []).map(clusterId), ...(ask.row ? { row: ask.row } : {}) };
        return { title: ask.row ? tr("px.f.editOf", { name: heading(ask.row.group) }) : named(tr("px.clu.new.groups")), fields: haGroupFields(form), initial: haGroupValues(ask.row), submit: (values) => checkHaGroup(form, values) ?? groupFormJob(form, values) };
      }
      case "resource": {
        const { guests, groups } = await readClusterChoices(connection, { adding: !ask.row });
        const form = { connection, guests, groups: groups && groups.map(({ group }) => group), ...(ask.row ? { row: ask.row } : {}) };
        return { title: ask.row ? tr("px.f.editOf", { name: heading(machineName(ask.row)) }) : named(tr("px.clu.new.ha")), fields: resourceFields(form), initial: resourceValues(ask.row), submit: (values) => checkResource(form, values) ?? resourceFormJob(form, values) };
      }
      case "move": {
        const { kind, row } = ask;
        const [{ nodes }, { groups }] = await Promise.all([readClusterState(connection), readClusterChoices(connection, { adding: false })]);
        const targets = targetsOf(row, nodes, groups?.find(({ group }) => group === row.group));
        if (!targets.length) return refusedCluster(tr("px.clu.noTarget"));
        return { title: tr(kind === "haMigrate" ? "px.clu.f.migrate" : "px.clu.f.relocate", { name: heading(machineName(row)) }), fields: haMoveFields(kind, targets), initial: { target: targets[0]! }, submit: ({ target }) => resourceJob(kind, connection, row, { target: target! }) };
      }
    }
  }

  type WallAsk = { what: "rule"; scope: RuleScope; row?: FirewallRule; digest: string | null } | { what: "name"; name: "group" | "alias" | "ipset"; row?: Extract<WallItem, { tab: "groups" | "aliases" }>["entry"] } | { what: "entry" | "take"; set: string } | { what: "options" };
  interface WallForm { title: string; fields: FormField[]; initial: FormValues; submit: (values: FormValues) => FormProblem | WallJob }

  /** Reads what the form offers and then opens it. `filled` is what it had when its change was refused or failed. */
  function openWallForm(ask: WallAsk, filled?: FormValues) {
    if (dialog || busy()) return;
    const key = wallKey();
    beforeForm();
    notice = tr("px.fw.opening");
    paint();
    const version = ++formVersion;
    const current = () => version === formVersion && live && !dialog && mode === "browse" && focus === "firewall" && wallKey() === key;
    void wallForm(ask).then((form) => {
      if (!current()) return;
      notice = "";
      paint();
      if (!form) return;
      dialog = proxmoxForm(ctx.renderer, ctx.theme, { title: form.title, fields: form.fields, initial: filled ?? form.initial, long: true }, (values) => {
        const made = form.submit(values);
        if ("message" in made) return made;
        begin(made, () => openWallForm(ask, values));
        return undefined;
      }, () => { dialog = undefined; });
    }, (e: unknown) => {
      if (current()) refuseWall(ask.what === "rule" ? (ask.row ? "fwRuleSet" : "fwRuleAdd") : ask.what === "take" ? "fwEntryRemove" : "fwEntryAdd", "set" in ask ? ask.set : wallNameOf(wallScope()), wallFailure(failureOf(e)));
    });
  }

  async function wallForm(ask: WallAsk): Promise<WallForm | undefined> {
    const [connection, level, read] = [serverName, wallLevel, wallRead()];
    if (ask.what === "options") {
      const state = wallState();
      if (!state) return undefined;
      const form = { connection, scope: level, name: wallNameOf(level), summary: state.summary };
      return { title: tr("px.fw.f.options", { name: heading(form.name) }), fields: optionFields(form), initial: optionValues(form.summary), submit: (values) => checkOptions(form, values) ?? optionsJob(form, values) };
    }
    if (ask.what === "name") {
      const { name: what, row } = ask;
      const form = { connection, scope: level, what, taken: (read?.items ?? []).map(wallId), ...(row ? { row } : {}) };
      const named = tr(`px.fw.new.${what === "group" ? "groups" : what === "alias" ? "aliases" : "ipsets"}`);
      return { title: row ? tr("px.f.editOf", { name: heading("group" in row ? row.group : row.name) }) : tr("px.ac.f.new", { what: named, name: heading(wallNameOf(level)) }), fields: nameFields(form), initial: nameValues(form), submit: (values) => checkName(form, values) ?? nameJob(form, values) };
    }
    if (ask.what === "rule") {
      const { scope, digest, row } = ask;
      const guestName = scope.kind === "guest" ? wallGuest(scope.vmid) : "";
      const { count, macros, groups, aliases, sets } = await readWallChoices(connection, scope, { rule: true });
      const form = { connection, scope, count, macros, groups, ends: [...aliases, ...sets], digest, ...(row ? { row } : {}) };
      return {
        title: row ? tr("px.f.editOf", { name: heading(ruleName(scope, row.pos)) }) : tr("px.ac.f.new", { what: tr("px.fw.new.rules"), name: heading(wallNameOf(scope)) }),
        fields: ruleFields(form), initial: ruleValues(row), submit: (values) => checkRule(form, values) ?? ruleJob(form, values, guestName),
      };
    }
    const { set } = ask;
    const [found, { aliases }] = await Promise.all([readWallMore(connection, level, "ipsets", set), ask.what === "entry" ? readWallChoices(connection, level, { rule: false }) : { aliases: [] }]);
    const form = { connection, scope: level, set, entries: found.tab === "ipsets" ? found.entries : [], aliases };
    if (ask.what === "take") return { title: tr("px.fw.f.take", { name: heading(set) }), fields: entryRemoveFields(form), initial: {}, submit: (values) => checkEntryRemoval(values) ?? entryRemoveJob(form, values) };
    return { title: tr("px.ac.f.new", { what: tr("px.fw.new.entry"), name: heading(set) }), fields: entryFields(form), initial: {}, submit: (values) => checkEntry(form, values) ?? entryJob(form, values) };
  }

  /** Gives the place of the guests to the files of cloud-init of the server. */
  function openSnippets() {
    if (busy() || !views?.length) return;
    followServer();
    beforeForm();
    if (snippets.key !== serverName) snippetPick = snippetText = "";
    focus = "files";
    snippetAt = "";
    papers.scrollTop = 0;
    refreshSnippets();
    paint();
  }

  function pickSnippet(id: string) {
    if (busy()) return;
    if (mode !== "browse") beforeForm();
    notice = "";
    const changed = id !== snippetPick;
    snippetPick = id;
    if (changed) readBody();
    paint();
  }

  function filterSnippets(text: string) {
    snippetText = text;
    snippetAt = "";
    settleSnippets();
    paint();
  }

  /** Gives the place of the guests to the disks of the nodes. */
  function openDisks() {
    if (busy() || !views?.length) return;
    followServer();
    beforeForm();
    if (platter.key !== serverName) { diskPicks = { disks: "", pools: "" }; diskText = ""; diskFree = false; diskTab = "disks"; }
    focus = "disks";
    diskAt = "";
    platters.scrollTop = 0;
    refreshDisks();
    paint();
  }

  /** Gives the place of the guests to one node: the one of the selected guest, or the first that is online. */
  function openNode() {
    if (busy() || !views?.length) return;
    followServer();
    beforeForm();
    const name = defaultNode();
    focus = "node";
    nodePanel.enter(name);
    paint();
  }

  const nodePanel = createNodePanel({
    ctx: () => ctx, box: () => machine, server, busy, paint, load, bar, sizes, buttons, chips, field, title, look, clear, line, hint: (...args) => hint(...args),
    open: () => live && focus === "node", browsing: () => mode === "browse" || mode === "filter",
    settle: beforeForm, notice: (text) => { notice = text; }, color, fields: clusterFields, failure: paintFailure, command: paintNodeCommand,
    begin: (next, form) => begin(next, form), filter: openFilter,
    form: (options, submit) => { dialog = proxmoxForm(ctx.renderer, ctx.theme, options, submit, () => { dialog = undefined; }); },
    shell: (node) => showConsole({ kind: "node", connection: serverName, node }),
  });

  /** What is selected where the person is: the node, the guest or the storage of the panel with the focus. */
  function historyTarget(): HistoryTarget {
    const node = (name: string): HistoryTarget => ({ kind: "node", name });
    if (focus === "stores" && storePick) {
      const all = historyPanel.storages().filter((item) => item.name === storePick);
      const near = defaultNode();
      return all.find((item) => item.kind === "storage" && item.node === near) ?? all[0] ?? { kind: "storage", name: storePick };
    }
    if (focus === "node" && nodePanel.node) return node(nodePanel.node);
    if (focus === "network" && netNode) return node(netNode);
    if (focus === "firewall" && wallLevel.kind === "node") return node(wallLevel.node);
    const row = guest();
    return row && (focus === "guests" || focus === "snapshots" || focus === "backups") ? { kind: "guest", vmid: row.vmid, name: row.name } : node(defaultNode());
  }

  /** Gives the place of the guests to the history of what is selected. */
  function openHistory() {
    if (busy() || !views?.length) return;
    followServer();
    const target = historyTarget();
    beforeForm();
    focus = "history";
    historyPanel.enter(target);
    paint();
  }

  const historyPanel = createHistoryPanel({
    ctx: () => ctx, box: () => charts, server, busy, paint, load, bar, sizes, buttons, title, look, clear, line, color, hint: (...args) => hint(...args),
    open: () => live && focus === "history", browsing: () => mode === "browse" || mode === "filter",
    settle: beforeForm, notice: (text) => { notice = text; }, failure: paintFailure,
    guest: (vmid) => {
      const key = `${serverName}/${vmid}`;
      // A guest that the filters hide would not be on the list to be selected.
      if (!rows().some((row) => rowKey(row) === key)) { filters.text = ""; filters.type = filters.status = undefined; }
      pickGuest(key);
    },
  });

  /** Opens the resource pools and tags panel for the current server. */
  function openGroups() {
    if (busy() || !views?.length) return;
    followServer();
    beforeForm();
    focus = "groups";
    groupsPanel.enter();
    paint();
  }

  const groupsPanel = createGroupsPanel({
    ctx: () => ctx, box: () => groupsBox, server, busy, paint, load, buttons, chips, title, look, clear, line, color, hint: (...args) => hint(...args),
    open: () => live && focus === "groups", browsing: () => mode === "browse" || mode === "filter",
    settle: beforeForm, notice: (text) => { notice = text; }, fields: clusterFields, failure: paintFailure,
    begin: (next, form) => begin(next, form), filter: openFilter,
    form: (options, submit) => { dialog = proxmoxForm(ctx.renderer, ctx.theme, options, submit, () => { dialog = undefined; }); },
    filterGuestsByTag: (tag) => {
      filters.text = tag;
      filters.type = filters.status = undefined;
      pickGuest(guestKey);
    },
  });

  /** Every marked guest, also the ones a filter hides: a mark is dropped only by the person. */
  function markedRows(): GuestRow[] {
    return guestGroups(views ?? [], { text: "" }).flatMap((group) => group.rows).filter((r) => markedKeys.has(rowKey(r)));
  }

  /** An action goes to one server; says so when the marks are on more than one. */
  function onOneServer(picked: GuestRow[]): boolean {
    if (picked.every((r) => r.connection === picked[0]!.connection)) return true;
    notice = `! ${tr("px.gr.oneServer")}`;
    paint();
    return false;
  }

  function toggleMark() {
    const row = guest();
    if (!row) return;
    const key = rowKey(row);
    if (markedKeys.has(key)) markedKeys.delete(key);
    else markedKeys.add(key);
    notice = "";
    paint();
  }

  function toggleSelectAll() {
    const visible = rows();
    if (!visible.length) {
      notice = tr("px.gr.noneSelected");
      paint();
      return;
    }
    const allMarked = visible.every((r) => markedKeys.has(rowKey(r)));
    if (allMarked) {
      for (const r of visible) markedKeys.delete(rowKey(r));
    } else {
      for (const r of visible) markedKeys.add(rowKey(r));
    }
    notice = "";
    paint();
  }

  function clearMarked() {
    markedKeys.clear();
    notice = "";
    paint();
  }

  function beginMarkedBulk(action: "start" | "shutdown" | "stop" | "reboot" | "suspend") {
    const picked = markedRows();
    if (!picked.length) {
      notice = tr("px.gr.noneSelected");
      paint();
      return;
    }
    if (!onOneServer(picked)) return;
    const conn = picked[0]!.connection;
    const vmids = picked.map((r) => r.vmid);
    const targetLabel = tr(vmids.length === 1 ? "px.gr.markedOne" : "px.gr.markedCount", { n: vmids.length });
    begin({ kind: "bulkAction", connection: conn, action, selector: { vmids }, targetLabel });
  }

  function openGuestTagForm(filled?: FormValues) {
    const picked = markedRows();
    const row = guest();
    const targets = picked.length ? picked : (row ? [row] : []);
    if (!targets.length) {
      notice = tr("px.gr.noneSelected");
      paint();
      return;
    }
    if (!onOneServer(targets)) return;
    const conn = targets[0]!.connection;
    const vmids = targets.map((r) => r.vmid);
    const targetLabel = vmids.length === 1 ? guestLabel(targets[0]!) : tr("px.gr.markedCount", { n: vmids.length });
    const suggestions = [...new Set(targets.flatMap((r) => r.tags))];
    beforeForm();
    dialog = proxmoxForm(ctx.renderer, ctx.theme, {
      title: tr("px.gr.f.tag"),
      fields: tagFormFields(suggestions),
      initial: filled ?? { action: "add", tag: "" },
    }, (values) => {
      const problem = checkTagForm(values);
      if (problem) return problem;
      begin({
        kind: "tagChange",
        connection: conn,
        action: values.action === "remove" ? "remove" : "add",
        tag: values.tag!.trim(),
        selector: { vmids },
        targetLabel,
      }, () => openGuestTagForm(values));
      return undefined;
    }, () => { dialog = undefined; });
  }

  /** Changes between the disks and the pools. The filter belongs to the list that it was typed for. */
  function showDiskTab(tab: DiskTab) {
    if (busy()) return;
    beforeForm();
    if (tab !== diskTab) diskText = "";
    diskTab = tab;
    diskAt = "";
    platters.scrollTop = 0;
    settleDisks();
    paint();
  }

  function pickDisk(id: string, tab: DiskTab = diskTab) {
    if (busy()) return;
    if (mode !== "browse") beforeForm();
    notice = "";
    const changed = id !== diskPicks[tab] || tab !== diskTab;
    if (tab !== diskTab) { diskText = ""; diskAt = ""; }
    diskTab = tab;
    diskPicks[tab] = id;
    if (changed) readDiskItem();
    paint();
  }

  function filterDisks(text: string) {
    diskText = text;
    diskAt = "";
    settleDisks();
    paint();
  }

  /** Every disk, or only the ones that a new pool takes. */
  function toggleFree() {
    if (busy() || diskTab !== "disks") return;
    if (mode !== "browse") beforeForm();
    notice = "";
    diskFree = !diskFree;
    diskAt = "";
    platters.scrollTop = 0;
    settleDisks();
    paint();
  }

  /** The plan of a GPT or of a wipe of the selected disk. One that takes none says why, and asks the server for nothing. */
  function beginDisk(kind: "diskInit" | "diskWipe") {
    const disk = diskRow();
    if (!disk || busy()) return;
    const why = kind === "diskInit" ? initRefusal(disk) : wipeRefusal(disk);
    if (!why) return begin({ kind, connection: serverName, name: disk.path, disk });
    notice = `! ${clean(disk.path)}: ${why}`;
    paint();
  }

  /** `filled` is what the form had when its plan was refused or its change failed. */
  function openPoolForm(filled?: FormValues) {
    const read = disksRead();
    if (dialog || busy() || !read) return;
    beforeForm();
    const form: PoolForm = { connection: serverName, read, storages: (server()?.storage ?? []).map((item) => item.name) };
    const selected = diskRow()?.node ?? poolRow()?.node ?? "";
    showDisksForm({ title: tr("px.dk.f.new", { name: clean(serverName) }), fields: poolFields(form), initial: filled ?? poolValues(form, selected), long: true }, (values) => checkPool(form, values), (values) => poolJob(form, values), openPoolForm);
  }

  /** What goes with the selected pool, before its plan. */
  function openPoolRemoval(filled?: FormValues, chosen: DiskPool | undefined = poolRow()) {
    if (dialog || busy() || !chosen) return;
    const why = poolRefusal(chosen);
    if (why) {
      notice = `! ${clean(chosen.name)}: ${why}`;
      return paint();
    }
    beforeForm();
    const connection = serverName;
    showDisksForm({ title: tr("px.dk.f.remove", { name: clean(chosen.name) }), fields: removalFields(chosen), initial: filled ?? removalValues() }, () => undefined, (values) => removalJob(connection, chosen, values), (values) => openPoolRemoval(values, chosen));
  }

  function showDisksForm(options: { title: string; fields: FormField[]; initial: FormValues; long?: boolean }, check: (values: FormValues) => FormProblem | undefined, make: (values: FormValues) => DisksJob, reopened: (values: FormValues) => void) {
    dialog = proxmoxForm(ctx.renderer, ctx.theme, options, (values) => {
      const problem = check(values);
      if (problem) return problem;
      begin(make(values), () => reopened(values));
      return undefined;
    }, () => { dialog = undefined; });
  }

  /** Reads what the server offers before a form opens; if the person goes somewhere else in the meantime, nothing opens. */
  function readForFiles<T>(read: () => Promise<T>, refused: FilesJob, open: (value: T) => void) {
    const [place, name] = [focus, serverName];
    beforeForm();
    const version = ++formVersion;
    const here = () => version === formVersion && usable() && mode === "browse" && !dialog && focus === place && serverName === name;
    notice = tr("px.fl.opening");
    paint();
    void read().then((value) => {
      if (!here()) return;
      notice = "";
      open(value);
      paint();
    }, (e: unknown) => { if (here()) refuse(refused, jobFailure(refused, e)); });
  }

  /** A form of the files, whose job is what the submitted values say. `filled` is what it had when its change was refused or failed. */
  function showFilesForm(options: { title: string; fields: FormField[]; initial?: FormValues }, check: (values: FormValues) => FormProblem | undefined, make: (values: FormValues) => FilesJob, reopened: (values: FormValues) => void) {
    dialog = proxmoxForm(ctx.renderer, ctx.theme, options, (values) => {
      const problem = check(values);
      if (problem) return problem;
      begin(make(values), () => reopened(values));
      return undefined;
    }, () => { dialog = undefined; });
  }

  /** A file of this machine to a storage of the server. Only its path is asked: nothing here reads it. */
  function openUploadForm(filled?: FormValues) {
    const view = server();
    if (dialog || busy() || focus !== "images" || !view || !imageList()) return;
    const { name } = view.connection;
    const empty: FilesJob = { kind: "imageUpload", connection: name, name, file: "", options: {} };
    const refusal = creationRefusal(view);
    if (refusal) return refuse(empty, view.failure ?? refusal);
    readForFiles(() => readUploadTargets(name), empty, (targets) => showFilesForm(
      { title: tr("px.fl.f.upload", { name }), fields: uploadFields(targets), initial: filled }, (values) => checkUpload(targets, values), (values) => uploadJob(name, values), openUploadForm,
    ));
  }

  /** A template from the selected disk image. */
  function openTemplateForm(filled?: FormValues, item = image()) {
    if (dialog || busy() || focus !== "images" || item?.kind !== "disk") return;
    const connection = serverName;
    readForFiles(() => readBridges(connection, item.node), { kind: "imageTemplate", connection, name: item.name, image: item, options: {} }, (bridges) => {
      const form = { connection, image: item, view: server(), bridges };
      showFilesForm({ title: tr("px.fl.f.template", { name: clean(item.name) }), fields: templateFields(form), initial: filled ?? templateValues(form) }, (values) => checkTemplate(form, values), (values) => templateJob(form, values), (values) => openTemplateForm(values, item));
    });
  }

  /** A new file of cloud-init or another content for `item`. The form asks for the file it comes from: its content shows nowhere. */
  function openSnippetForm(item?: Snippet, filled?: FormValues) {
    const found = snippetsRead();
    if (dialog || busy() || focus !== "files" || !found?.configured) return;
    const connection = serverName;
    const empty: FilesJob = { kind: "snippetWrite", connection, update: item !== undefined, name: item?.name ?? connection, options: {} };
    if (!onNode()) return refuse(empty, apiOnly(snippetPath(item?.storage ?? snippetRow()?.storage ?? "local", item?.name ?? "")));
    readForFiles(async () => (item ? [] : snippetStorages(await readUploadTargets(connection))), empty, (storages) => showFilesForm(
      { title: item ? tr("px.fl.f.update", { name: clean(item.name) }) : tr("px.fl.f.new", { name: connection }), fields: snippetFields(storages, item), initial: filled },
      (values) => checkSnippet(values, item), (values) => snippetJob(connection, values, item), (values) => openSnippetForm(item, values),
    ));
  }

  function beginSnippetRemoval() {
    const item = snippetRow();
    if (!dialog && item) begin({ kind: "snippetRemove", connection: serverName, name: item.name, snippet: item });
  }

  function filterImages(kind: AnyImageKind | undefined) {
    notice = "";
    imageType = kind;
    if (!image()) imagePick = [imageRows()[0]].map((item) => (item ? imageId(item) : ""))[0]!;
    pictures.scrollTop = 0;
    paint();
  }
  const stepImageType = () => { if (!busy() && focus === "images" && imageList()) { beforeForm(); filterImages(cycle(kindsOf(imageList()!), imageType)); } };

  /** Gives the place of the guests to the images of the server. */
  function openImages() {
    if (busy() || !views?.length) return;
    followServer();
    if (images.key !== serverName) { imagePick = ""; imageType = undefined; }
    pickImage(imagePick);
  }

  function pickImage(id: string) {
    if (busy()) return;
    leaveEditor();
    closeFilter();
    mode = "browse";
    notice = "";
    const entered = focus !== "images";
    focus = "images";
    imagePick = id;
    if (entered) refreshImages();
    paint();
  }

  /** Gives the place of the guests to the jobs of the server. */
  function openJobs() {
    if (busy() || !views?.length) return;
    followServer();
    if (jobs.key !== serverName) jobPick = "";
    pickJob(jobPick);
  }

  function pickJob(id: string) {
    if (busy()) return;
    leaveEditor();
    closeFilter();
    mode = "browse";
    notice = "";
    const entered = focus !== "jobs";
    const changed = id !== jobPick;
    focus = "jobs";
    jobPick = id;
    if (entered) refreshJobs(); else if (changed) readCovered();
    paint();
  }

  function pickServer(name: string) {
    if (busy()) return;
    leaveEditor();
    closeFilter();
    mode = "browse";
    focus = "servers";
    notice = "";
    serverName = name;
    paint();
  }

  function leaveEditor() {
    editor?.blur();
    editor = undefined;
  }

  const jobFailure = (current: Job, e: unknown) => (isGroupsJob(current) ? groupsFailure(failureOf(e)) : isNodeJob(current) ? partFailure(failureOf(e), current.kind === "nodePower" ? "Sys.PowerMgmt" : "Sys.Modify", current.node) : isDisksJob(current) ? disksFailure(failureOf(e), current) : isFilesJob(current) ? filesFailure(failureOf(e), current) : isClusterJob(current) ? clusterFailure(failureOf(e)) : isWallJob(current) ? wallFailure(failureOf(e), current.name) : isAccessJob(current) ? accessFailure(failureOf(e), current.name) : isStorageJob(current) ? storageFailure(failureOf(e), current.name) : isNetworkJob(current) ? networkFailure(failureOf(e)) : isCloudJob(current) ? cloudFailure(failureOf(e)) : isMediaJob(current) ? mediaFailure(failureOf(e)) : isHardwareJob(current) ? hardwareFailure(current, failureOf(e)) : isProvisionJob(current) ? provisionFailure(current, failureOf(e)) : isScheduleJob(current) ? scheduleFailure(failureOf(e)) : isBackupJob(current) ? backupFailure(current, failureOf(e)) : isLifecycle(current) ? lifecycleFailure(current, failureOf(e)) : failureOf(e));

  /** `form` opens again the form the action came from; `password` answers the input of its command. */
  function begin(next: Job, form?: () => void, password?: string) {
    if (busy()) return;
    secret = password;
    leaveEditor();
    again = form;
    job = next;
    notice = "";
    outcome = undefined;
    // The test only reads the server: it needs no plan.
    if (next.kind === "test") return void perform();
    mode = "plan";
    plan = { loading: true };
    const version = ++planVersion;
    paint();
    const { path, args, options } = request(next);
    void runProxmox({ path, args, options: { ...options, "dry-run": true } }, secret === undefined ? {} : { secret }).then((result) => {
      if (version !== planVersion) return;
      const data = (result.data as { plan?: Plan }).plan;
      // These plans say that nothing changes with an empty list or with `false`.
      plan = { loading: false, data: data && (networkNoop(next, data) || accessNoop(next, data) || (isGroupsJob(next) && groupsNoop(next, data)) || (data.changes?.length === 0 && !data.password) || (data.changes as unknown) === false) ? { ...data, noop: true } : data };
      const refusal = isWallJob(next) ? wallRefusal(next, data) : undefined;
      if (refusal) plan = { loading: false, failure: refusal };
      // The id on the plan is the one that is used, even if a lower one becomes free.
      if (next.kind === "clone" && data?.newid) next.values.newid = String(data.newid);
      if (next.kind === "create" && data?.vmid) next.values.vmid = String(data.vmid);
      if (next.kind === "imageTemplate" && data?.vmid) next.options.vmid = String(data.vmid);
      if (next.kind === "restore" && !next.values.replace && data?.vmid) next.values.newid = String(data.vmid);
    }, (e: unknown) => {
      if (version !== planVersion) return;
      secret = undefined;
      plan = { loading: false, failure: jobFailure(next, e) };
    }).then(() => {
      if (version !== planVersion || mode !== "plan") return;
      // The form would go back over a rule that is not there any more, and the list is already being read again.
      // The disk of the form may be another one by now: the list has to say so before the form comes back.
      if (plan.failure && isDisksJob(next)) refreshDisks();
      if (plan.failure && isStaleFailure(plan.failure)) { again = undefined; refreshWall(); }
      if (!plan.failure && !plan.data?.noop && typed(next) !== undefined) mode = "type";
      paint();
    });
  }

  /** Shows why an action cannot even be planned, in the place of its plan. */
  function refuse(next: Job, failure: Failure) {
    beforeForm();
    ++planVersion;
    secret = undefined;
    again = undefined;
    job = next;
    outcome = undefined;
    plan = { loading: false, failure };
    mode = "plan";
    paint();
  }

  function cancel() {
    ++planVersion;
    secret = undefined;
    leaveEditor();
    // Leaving a refused or empty plan cancels nothing.
    if (!plan.failure && !plan.data?.noop && !manual()) notice = tr("px.cancelled");
    mode = "browse";
    paint();
  }

  function confirmTyped() {
    if (mode !== "type" || !editor || !job) return;
    const value = typed(job)!;
    if (editor.value.trim() !== value) {
      if (mismatch) mismatch.content = job.kind === "unbackup" || job.kind === "imageRemove" || unprotects(job) ? tr("px.mismatchVolume") : tr("px.mismatch", { value });
      return;
    }
    void perform();
  }

  async function perform() {
    if (!job || mode === "running" || plan.loading) return;
    if (job.kind !== "test" && (plan.failure || plan.data?.noop || plan.data?.needsLocalDisks || nodeWaits(job, plan.data) || groupsWaits(job, plan.data) || manualOf(job, plan.data))) return;
    const current = job;
    bulkProgress.clear();
    if (current.kind === "bulkAction") {
      const targets = (plan.data as { targets?: Array<{ vmid: number; name: string; node: string }> } | undefined)?.targets ?? [];
      for (const t of targets) bulkProgress.set(t.vmid, { vmid: t.vmid, name: t.name, node: t.node, status: "queued" });
    }
    // It is forgotten here, whatever the answer is.
    const extra = secret === undefined ? {} : { secret };
    secret = undefined;
    leaveEditor();
    mode = "running";
    upid = "";
    since = Date.now();
    // A copy on the node itself says nothing on the way and does not stop.
    const sending = current.kind === "imageUpload" && !onNode(current.connection) ? { sent: 0, total: Number((plan.data as { sizeBytes?: number } | undefined)?.sizeBytes ?? 0), drawn: 0, cut: new AbortController(), asking: false } : undefined;
    upload = sending;
    paint();
    try {
      const result = await runProxmox(request(current), {
        ...extra,
        ...(sending ? { upload: { signal: sending.cut.signal, onProgress: (sent: number, total: number) => {
          Object.assign(sending, { sent, total });
          // A file of many GiB goes in thousands of pieces: the meter moves ten times a second.
          const last = sent >= total;
          if (!last && Date.now() - sending.drawn < 100) return;
          sending.drawn = Date.now();
          if (last) { sending.asking = false; paint(); } else tick();
        } } } : {}),
        onProgress: (text) => {
          upid = text.match(/UPID:\S+/)?.[0] ?? upid;
          if (current.kind === "bulkAction") {
            const ev = parseBulkProgressLine(text);
            if (ev) {
              const prev = bulkProgress.get(ev.vmid);
              bulkProgress.set(ev.vmid, { vmid: ev.vmid, name: prev?.name ?? "", node: ev.node, status: ev.status, ...(ev.error ? { error: ev.error } : {}) });
            }
          }
          paint();
        },
      });
      // A move that a rule keeps from happening comes back with an exit code, not as an error.
      if (isClusterJob(current) && result.code) throw new Error((typeof result.text === "function" ? result.text() : result.text ?? "").replace(/^✗ /, ""));
      outcome = { ok: true, data: result.data };
      if (current.kind === "clone" || (current.kind === "restore" && !current.values.replace)) {
        const { guest: created } = result.data as Pick<CloneResult, "guest">;
        awaited = rowKey({ connection: current.row.connection, vmid: created.vmid });
        focus = "guests";
      }
      if (current.kind === "create") {
        awaited = rowKey({ connection: current.connection, vmid: Number(current.values.vmid) });
        focus = "guests";
        drafts.delete(createDraft(current.guest, current.connection));
      }
      if (current.kind === "imageDownload") {
        const { plan: ran, volume } = result.data as { plan: { node: string }; volume: string };
        imagePick = imageId({ node: ran.node, volume });
        drafts.delete(downloadDraft(current.connection));
      }
      if (current.kind === "imageUpload") {
        const { plan: ran, volume } = result.data as { plan: { node: string }; volume: string };
        imagePick = imageId({ node: ran.node, volume });
        imageType = undefined;
      }
      if (current.kind === "imageTemplate") {
        const { vmid, failure } = result.data as ImageTemplateResult;
        awaited = rowKey({ connection: current.connection, vmid });
        // The VM is there: the same form would ask for its id again.
        if (failure) again = undefined;
      }
      if (current.kind === "snippetWrite") {
        const { plan: ran, volume } = result.data as { plan: { node: string }; volume: string };
        snippetPick = snippetId({ node: ran.node, volume });
        snippetText = snippetAt = "";
      }
      if (current.kind === "snapshot" && current.action === "create") snapName = current.name;
      if (current.kind === "backup") {
        const { backup: made } = result.data as BackupCreateResult;
        if (made) backupPick = backupId(made);
      }
      if (current.kind === "jobCreate") {
        jobPick = (result.data as InstantResult).id ?? jobPick;
        drafts.delete(`jobCreate ${current.connection}`);
      }
      if (current.kind === "netCreate") netPick = current.name;
      const made = isAccessJob(current) ? accessMade(current) : undefined;
      if (made) { accessPick[made.tab] = made.id; accessText = ""; }
      const placed = isWallJob(current) ? wallMade(current, (result.data as { plan?: unknown }).plan) : undefined;
      if (placed && isWallJob(current)) { wallSet = wallKeyIn(current.scope, placed.tab); wallPicks[wallSet] = placed.id; wallText = wallAt = ""; }
      const joined = isClusterJob(current) ? clusterMade(current) : undefined;
      if (joined && isClusterJob(current)) { clusterPicks[`${current.connection}/${joined.tab}`] = joined.id; clusterText = clusterAt = ""; }
      const pooled = isDisksJob(current) ? poolMade(current) : undefined;
      if (pooled) { diskTab = "pools"; diskPicks.pools = pooled; diskText = diskAt = ""; }
      if (current.kind === "storeCreate") { storePick = current.name; storeType = undefined; }
      if (isLifecycle(current) || isBackupJob(current)) drafts.delete(draftKey(current.kind, current.row));
    } catch (e) {
      const failure = sending?.cut.signal.aborted ? cutUpload() : jobFailure(current, e);
      outcome = { ok: false, failure };
      // Proxmox is still at it: the same form would do it twice.
      if (isStaleFailure(failure)) again = undefined;
      if (failure.kind === "task-running") {
        again = undefined;
        if (current.kind === "create") drafts.delete(createDraft(current.guest, current.connection));
        if (current.kind === "imageDownload") drafts.delete(downloadDraft(current.connection));
      }
    }
    upload = undefined;
    mode = "result";
    backupsStale = imagesStale = snippetsStale = disksStale = true;
    if (isNodeJob(current)) nodePanel.ended(current, outcome?.ok ? outcome.data : undefined);
    if (isGroupsJob(current)) groupsPanel.ended();
    if (live) load();
  }

  /** From a refused plan or a failure back to the form, as it was filled. */
  function reopen() {
    const open = again;
    if (!open || (mode === "plan" ? !plan.failure && !manual() : mode !== "result")) return;
    again = undefined;
    beforeForm();
    open();
  }

  function back() {
    mode = "browse";
    notice = "";
    readInfo();
    paint();
  }

  /** Error of the command as the field that has to change and what is wrong with it. */
  function refusal(failure: Failure, secret: string): { field: ServerField; message: string } {
    if (failure.kind === "exists") return { field: "name", message: tr("px.e.nameTaken") };
    if (failure.kind === "not_found") return { field: "mode", message: tr("px.e.local") };
    switch (failure.field) {
      case "name": return { field: "name", message: tr("px.e.name") };
      case "url": return { field: "url", message: tr("px.e.url") };
      case "token-id": return { field: "tokenId", message: tr("px.e.tokenId") };
      case "secret": return { field: "secret", message: tr(secret ? "px.e.secret" : "px.e.secretMissing") };
      default: return { field: "name", message: failure.message };
    }
  }

  async function addServer(value: NewServer) {
    const options = value.mode === "local" ? { local: true } : {
      url: value.url, "token-id": value.tokenId,
      ...(value.secret ? { "token-stdin": true } : {}), ...(value.insecure ? { insecure: true } : {}),
    };
    try {
      await runProxmox({ path: ["connection", "add"], args: [value.name], options }, value.mode === "api" && value.secret ? { secret: value.secret } : {});
    } catch (e) {
      return refusal(failureOf(e), value.secret);
    }
    if (connectionExists(value.name)) serverName = value.name;
    notice = tr("px.added", { name: value.name });
    load();
    return undefined;
  }

  /** Saves an edition (spec 0120); a failed test of the new data offers saving without it. */
  async function editServer(name: string, value: NewServer): Promise<ServerRefusal | undefined> {
    const options = {
      url: value.url, "token-id": value.tokenId,
      ...(value.secret ? { "token-stdin": true } : {}), ...(value.insecure ? { insecure: true } : { verify: true }),
      ...(value.test === false ? { "no-test": true } : {}),
    };
    try {
      await runProxmox({ path: ["connection", "edit"], args: [name], options }, value.secret ? { secret: value.secret } : {});
    } catch (e) {
      const failure = failureOf(e);
      if (failure.field) return refusal(failure, value.secret);
      const text = failureText(failure);
      return { field: "url", message: `${text.cause} ${tr("px.f.notSaved")}`, untested: true };
    }
    notice = tr("px.edited", { name });
    load();
    return undefined;
  }

  /** Opens the dialog filled in with the selected server; a local one has nothing to edit. */
  function openEditDialog() {
    const view = server();
    if (!view || dialog || busy()) return;
    const connection = view.connection;
    if (connection.mode === "local") {
      notice = tr("px.e.editLocal");
      paint();
      return;
    }
    leaveEditor();
    closeFilter();
    mode = "browse";
    notice = "";
    paint();
    const edited = { name: connection.name, url: connection.url ?? "", tokenId: connection.tokenId ?? "", insecure: !connection.tlsVerify };
    dialog = proxmoxServerDialog(ctx.renderer, ctx.theme, (value) => editServer(connection.name, value), () => { dialog = undefined; }, edited);
  }

  function openDialog() {
    if (dialog || busy()) return;
    leaveEditor();
    closeFilter();
    mode = "browse";
    notice = "";
    paint();
    dialog = proxmoxServerDialog(ctx.renderer, ctx.theme, addServer, () => { dialog = undefined; });
  }

  const draftKey = (kind: (LifecycleJob | BackupJob)["kind"], row: GuestRow) => `${kind} ${rowKey(row)}`;

  /** Clears the way for a form over the screen. */
  function beforeForm() {
    leaveEditor();
    closeFilter();
    mode = "browse";
    notice = "";
    paint();
  }

  function openSnapshotForm() {
    const row = guest();
    if (dialog || busy() || !row || !takesSnapshots(row)) return;
    beforeForm();
    const draft = draftKey("snapshot", row);
    dialog = proxmoxForm(ctx.renderer, ctx.theme, { title: tr("px.f.createOf", { name: guestLabel(row) }), fields: snapshotFields(row), initial: drafts.get(draft) }, (values) => {
      const problem = checkSnapshot(values, snapshotList()?.map((s) => s.name) ?? []);
      if (problem) return problem;
      drafts.set(draft, values);
      begin({ kind: "snapshot", action: "create", row, name: values.name!, description: values.description, vmstate: values.vmstate === "yes" });
      return undefined;
    }, () => { dialog = undefined; });
  }

  function openCloneForm() {
    const row = guest();
    if (dialog || busy() || !row || row.status === "unknown") return;
    beforeForm();
    const draft = draftKey("clone", row);
    const initial = drafts.get(draft) ?? { mode: row.template ? "linked" : "full" };
    const view = viewOf(row);
    let idHelp: TextKey = "px.cl.idReading";
    const form = proxmoxForm(ctx.renderer, ctx.theme, { title: tr("px.f.cloneOf", { name: guestLabel(row) }), fields: cloneFields(row, view, () => tr(idHelp)), initial }, (values) => {
      const problem = checkClone(values, view?.guests.map((g) => g.vmid) ?? []);
      if (problem) return problem;
      drafts.set(draft, values);
      begin({ kind: "clone", row, values: cloneValues(values) });
      return undefined;
    }, () => { dialog = undefined; });
    dialog = form;
    // The next free id comes from the plan of the same command, which asks for a name and writes nothing.
    void runProxmox({ path: ["guest", "clone"], args: [String(row.vmid)], options: { connection: row.connection, name: "clone", "dry-run": true } }).then((result) => {
      idHelp = "px.cl.idHelp";
      form.fill("newid", String((result.data as { plan: Plan }).plan.newid ?? ""));
    }, () => {
      idHelp = "px.cl.idFailed";
      form.fill("newid", "");
    });
  }

  /** Server that receives a new guest: the one with the focus or the one of the selected guest. */
  const creationView = () => {
    const row = guest();
    return focus !== "servers" && row ? viewOf(row) : server();
  };
  const createDraft = (kind: CreateKind, connection: string) => `create ${kind} ${connection}`;

  /** Asks whether it is a VM or a container; the form of the answer opens when this one closes. */
  function openKindForm() {
    const view = creationView();
    if (dialog || busy() || !view || view.loading) return;
    const { name } = view.connection;
    const refusal = creationRefusal(view);
    if (refusal) return refuse({ kind: "create", guest: "vm", connection: name, name, values: {} }, view.failure ?? refusal);
    beforeForm();
    let kind: CreateKind | undefined;
    dialog = proxmoxForm(ctx.renderer, ctx.theme, { title: tr("px.f.newIn", { name }), fields: kindFields(), action: () => ({ label: tr("px.f.next"), keys: tr("px.f.keysNext") }) }, (values) => {
      kind = values.kind === "ct" ? "ct" : "vm";
      return undefined;
    }, () => {
      dialog = undefined;
      if (kind && live) openCreateForm(kind, name);
    });
  }

  function openCreateForm(kind: CreateKind, name: string) {
    const view = views?.find((v) => v.connection.name === name);
    if (dialog || busy() || !view) return;
    beforeForm();
    const draft = createDraft(kind, name);
    /** Each node is read once, when it is chosen, and again when the person asks. */
    const read = new Map<string, NodePlaces | undefined>();
    const readNode = (node: string) => {
      read.set(node, undefined);
      void readPlaces(name, node, kind === "vm" ? "iso" : "template").then((found) => {
        read.set(node, found);
        form.fill("name", "");
      });
    };
    const places = (node: string) => {
      if (node && !read.has(node)) readNode(node);
      return read.get(node);
    };
    const form = proxmoxForm(ctx.renderer, ctx.theme, {
      title: tr(`px.f.new.${kind}`, { name }), fields: createFields(kind, view, places), initial: drafts.get(draft) ?? createDefaults(kind),
      empty: (values) => noTemplate(kind, values, places),
      action: (values) => (noTemplate(kind, values, places) ? { label: tr("px.f.readAgain"), keys: tr("px.f.keysAgain") } : undefined),
    }, (values) => {
      const node = values.node ?? "";
      if (noTemplate(kind, values, places)) {
        readNode(node);
        return "stay";
      }
      const problem = checkCreate(kind, values, places, view.guests.map((g) => g.vmid));
      if (problem?.field === "bridge" && places(node)?.bridgesFailure) readNode(node);
      if (problem) return problem;
      drafts.set(draft, values);
      begin({ kind: "create", guest: kind, connection: name, name: values.name!, values: { ...values } }, () => openCreateForm(kind, name));
      return undefined;
    }, () => { dialog = undefined; });
    dialog = form;
  }

  /** Reads what a form of the selected guest opens with; if the person goes somewhere else in the meantime, nothing opens. */
  function readForForm<T>(row: GuestRow, read: () => Promise<T>, refused: ProvisionJob | HardwareJob | MediaJob | CloudJob, open: (value: T) => void) {
    beforeForm();
    const version = ++formVersion;
    const here = () => version === formVersion && usable() && mode === "browse" && !dialog && guestKey === rowKey(row);
    notice = tr("px.cf.reading");
    paint();
    void read().then((value) => {
      if (!here()) return;
      notice = "";
      open(value);
      paint();
    }, (e: unknown) => { if (here()) refuse(refused, jobFailure(refused, e)); });
  }

  /** `filled` is what the form had when its change was refused or failed. */
  function openSettingsForm(row = guest(), filled?: FormValues) {
    if (dialog || busy() || !row || row.status === "unknown") return;
    readForForm(row, async () => ((await runProxmox(settingsReadRequest(row))).data as { plan: { config: GuestSettings } }).plan.config, { kind: "settings", row, options: {} }, (config) => {
      const before = settingsValues(config);
      dialog = proxmoxForm(ctx.renderer, ctx.theme, { title: tr("px.f.editOf", { name: guestLabel(row) }), fields: settingsFields(row, config), initial: filled ?? before }, (values) => {
        const problem = checkSettings(before, values);
        if (problem) return problem;
        begin({ kind: "settings", row, options: settingsOptions(before, values) }, () => openSettingsForm(row, values));
        return undefined;
      }, () => { dialog = undefined; });
    });
  }

  function openResizeForm(row = guest(), filled?: FormValues) {
    if (dialog || busy() || !row || row.status === "unknown") return;
    const empty: ProvisionJob = { kind: "resize", row, disk: "", size: "" };
    const refusal = resizeRefusal(row);
    if (refusal) return refuse(empty, refusal);
    readForForm(row, () => readGuest(row.connection, row.vmid), empty, (found) => {
      const none = resizeRefusal(row, found);
      if (none) return refuse(empty, none);
      dialog = proxmoxForm(ctx.renderer, ctx.theme, { title: tr("px.f.diskOf", { name: guestLabel(row) }), fields: resizeFields(found), initial: filled }, (values) => {
        const problem = checkResize(found, values);
        if (problem) return problem;
        begin({ kind: "resize", row, disk: values.disk!, size: resizeSize(values) }, () => openResizeForm(row, values));
        return undefined;
      }, () => { dialog = undefined; });
    });
  }

  const downloadDraft = (connection: string) => `imageDownload ${connection}`;

  function openDownloadForm() {
    const view = server();
    if (dialog || busy() || !view || !imageList()) return;
    const { name } = view.connection;
    const refusal = creationRefusal(view);
    if (refusal) return refuse({ kind: "imageDownload", connection: name, name, options: {} }, view.failure ?? refusal);
    beforeForm();
    const draft = downloadDraft(name);
    /** Each catalog is read once, when the form asks for it, and again when the person does. */
    const read = new Map<string, CatalogRead | undefined>();
    const readNode = (node: string) => {
      read.set(node, undefined);
      void readCatalog(name, node).then((found) => {
        read.set(node, found);
        form.fill("filename", "");
      });
    };
    const catalogs = (node: string) => {
      if (node && !read.has(node)) readNode(node);
      return read.get(node);
    };
    const form = proxmoxForm(ctx.renderer, ctx.theme, {
      title: tr("px.f.downloadIn", { name }), fields: downloadFields(view, catalogs), initial: drafts.get(draft) ?? { source: "url" },
      empty: (values) => noCatalog(values, catalogs),
      action: (values) => (noCatalog(values, catalogs) ? { label: tr("px.f.readAgain"), keys: tr("px.f.keysAgain") } : undefined),
    }, (values) => {
      if (noCatalog(values, catalogs)) {
        readNode(values.node ?? "");
        return "stay";
      }
      const problem = checkDownload(values, catalogs, imageList() ?? []);
      if (problem) return problem;
      drafts.set(draft, values);
      begin({ kind: "imageDownload", connection: name, name: downloadName(values), options: downloadOptions(values) }, openDownloadForm);
      return undefined;
    }, () => { dialog = undefined; });
    dialog = form;
  }

  function beginImageRemoval() {
    const item = image();
    if (item) begin({ kind: "imageRemove", connection: serverName, name: item.name, image: item });
  }

  /** What the forms of the disks and of the cards open with. */
  interface Hardware { found: ProxmoxGuestDetail; bridges?: BridgesRead }

  function readHardware(row: GuestRow, what: "disks" | "nics", open: (read: Hardware) => void) {
    readForForm(row, async (): Promise<Hardware> => {
      const [found, bridges] = await Promise.all([readGuest(row.connection, row.vmid), what === "nics" ? readBridges(row.connection, row.node) : undefined]);
      return { found, bridges };
    }, { kind: what === "disks" ? "diskAdd" : "nicAdd", row, options: {} }, open);
  }

  /** Media of the CD drive of a VM. `filled` is what the form had when its change was refused or failed. */
  function openMediaForm(row = guest(), filled?: FormValues) {
    if (dialog || busy() || !row || row.status === "unknown") return;
    const empty: MediaJob = { kind: "media", row, options: {} };
    const refusal = mediaRefusal(row, "media");
    if (refusal) return refuse(empty, refusal);
    readForForm(row, () => Promise.all([readGuest(row.connection, row.vmid), readIsos(row.connection, row.node)]), empty, ([found, first]) => {
      const none = mediaRefusal(row, "media", found);
      if (none) return refuse(empty, none);
      let read = first;
      /** With nothing to change and no list, Enter reads the ISOs again. */
      const rereads = (values: FormValues) => read.failure !== undefined && sameMedia(found, values);
      const form = proxmoxForm(ctx.renderer, ctx.theme, {
        title: tr("px.f.mediaOf", { name: guestLabel(row) }), fields: mediaFields(found, () => read), initial: filled ?? mediaValues(found),
        empty: () => noIso(row, () => read),
        action: (values) => (rereads(values) ? { label: tr("px.f.readAgain"), keys: tr("px.f.keysAgain") } : { label: tr("px.f.plan"), keys: tr("px.f.keysList") }),
      }, (values) => {
        if (rereads(values)) {
          void readIsos(row.connection, row.node).then((next) => { read = next; form.fill("media", ""); });
          return "stay";
        }
        const problem = checkMedia(found, values);
        if (problem) return problem;
        begin({ kind: "media", row, options: mediaOptions(found, values) }, () => openMediaForm(row, values));
        return undefined;
      }, () => { dialog = undefined; });
      dialog = form;
    });
  }

  /** Order of the devices a VM tries to start from. */
  function openBootForm(row = guest(), filled?: FormValues) {
    if (dialog || busy() || !row || row.status === "unknown") return;
    const empty: MediaJob = { kind: "bootOrder", row, options: {}, noDisk: false };
    const refusal = mediaRefusal(row, "bootOrder");
    if (refusal) return refuse(empty, refusal);
    readForForm(row, () => readGuest(row.connection, row.vmid), empty, (found) => {
      const none = mediaRefusal(row, "bootOrder", found);
      if (none) return refuse(empty, none);
      dialog = proxmoxForm(ctx.renderer, ctx.theme, {
        title: tr("px.f.bootOf", { name: guestLabel(row) }), fields: bootFields(found), initial: filled ?? bootValues(found), action: () => ({ label: tr("px.f.plan"), keys: tr("px.f.keysOrder") }),
      }, (values) => {
        const problem = checkBoot(found, values);
        if (problem) return problem;
        begin({ kind: "bootOrder", row, ...bootChange(found, values) }, () => openBootForm(row, values));
        return undefined;
      }, () => { dialog = undefined; });
    });
  }

  /** Fields of the cloud-init. `filled` is what the form had when its change was refused or failed. */
  function openCloudForm(row: GuestRow, filled?: FormValues) {
    if (dialog || busy()) return;
    const empty: CloudJob = { kind: "cloudSet", row, options: {}, keys: { enters: [], leaves: [] } };
    readForForm(row, () => Promise.all([readGuest(row.connection, row.vmid), readSnippetChoices(row.connection, row.node)]), empty, ([{ cloudInit }, choices]) => {
      if (!cloudInit) return refuse(empty, cloudRefusal({ ...row, type: "lxc" })!);
      dialog = proxmoxForm(ctx.renderer, ctx.theme, { title: tr("px.f.cloudOf", { name: guestLabel(row) }), fields: cloudFields(cloudInit, choices), initial: cloudValues(cloudInit, filled), long: true }, (values) => {
        const problem = checkCloud(cloudInit, values);
        if (problem) return problem;
        begin({ kind: "cloudSet", row, ...cloudChange(cloudInit, values) }, () => openCloudForm(row, values));
        return undefined;
      }, () => { dialog = undefined; });
    });
  }

  /** Storage of a new cloud-init drive. */
  function openCloudDriveForm(row: GuestRow, filled?: FormValues) {
    if (dialog || busy()) return;
    beforeForm();
    let view = viewOf(row);
    const none = () => noDriveStorage(row, view);
    const form = proxmoxForm(ctx.renderer, ctx.theme, {
      title: tr("px.f.cloudDrive", { name: guestLabel(row) }), fields: driveFields(row, () => view), initial: filled ?? { storage: driveStorages(row, view)[0] ?? "" }, empty: none,
      action: () => (none() ? { label: tr("px.f.readAgain"), keys: tr("px.f.keysAgain") } : { label: tr("px.f.plan"), keys: tr("px.f.keysList") }),
    }, (values) => {
      if (none()) {
        if (view) void readView(view.connection).then((next) => { view = next; form.fill("storage", ""); });
        return "stay";
      }
      begin({ kind: "cloudDrive", row, options: { storage: values.storage! } }, () => openCloudDriveForm(row, values));
      return undefined;
    }, () => { dialog = undefined; });
    dialog = form;
  }

  /** Asks what to do with the disks or the cards of the selected guest; the form of the answer opens when this one closes. */
  function openHardware(what: "disks" | "nics") {
    const row = guest();
    if (dialog || busy() || !row || row.status === "unknown") return;
    const refusal = hardwareRefusal(row);
    if (refusal) return refuse({ kind: what === "disks" ? "diskAdd" : "nicAdd", row, options: {} }, refusal);
    readHardware(row, what, (read) => {
      let chosen: FormValues | undefined;
      const goes = (values: FormValues) => (what === "nics" && values.do === "remove" ? undefined : { label: tr("px.f.next"), keys: tr(values.do === "set" ? "px.f.keysNextTab" : "px.f.keysNext") });
      dialog = proxmoxForm(ctx.renderer, ctx.theme, { title: tr(what === "disks" ? "px.f.disksOf" : "px.f.nicsOf", { name: guestLabel(row) }), fields: choiceFields(what, read.found), action: goes }, (values) => {
        const problem = checkChoice(what, read.found, values);
        if (!problem) chosen = values;
        return problem;
      }, () => {
        dialog = undefined;
        if (!chosen || !live) return;
        const card = read.found.networks.find((n) => n.id === chosen!.nic);
        if (what === "disks" && chosen.do === "move") openMoveForm(row, read);
        else if (what === "disks") openDiskForm(row, chosen.do === "remove" ? "diskRemove" : "diskAdd", read);
        else if (chosen.do === "remove" && card) begin({ kind: "nicRemove", row, options: { nic: card.id }, only: read.found.networks.length === 1 });
        else openNicForm(row, read, chosen.do === "set" ? chosen.nic : undefined);
      });
    });
  }

  /** `filled` is what the form had when its change was refused or failed. */
  function openDiskForm(row: GuestRow, kind: "diskAdd" | "diskRemove", { found }: Hardware, filled?: FormValues) {
    const removes = kind === "diskRemove";
    // After a change that stopped halfway there may be nothing left to remove.
    if (removes && checkChoice("disks", found, { do: "remove" })) return refuse({ kind, row, options: {}, destroy: false }, { kind: "usage", message: tr("px.e.noDisk") });
    dialog = proxmoxForm(ctx.renderer, ctx.theme, {
      title: tr(`px.f.${kind}`, { name: guestLabel(row) }), fields: removes ? diskRemoveFields(found) : diskFields(row, viewOf(row)), initial: filled ?? (removes ? {} : diskDefaults()),
    }, (values) => {
      const problem = removes ? undefined : checkDisk(row, found, values);
      if (problem) return problem;
      begin(removes ? { kind, row, ...diskRemoval(values) } : { kind: "diskAdd", row, options: diskOptions(row, values) }, () => readHardware(row, "disks", (read) => openDiskForm(row, kind, read, values)));
      return undefined;
    }, () => { dialog = undefined; });
  }

  function openMoveForm(row: GuestRow, { found }: Hardware, filled?: FormValues) {
    const none = checkChoice("disks", found, { do: "move" });
    if (none) return refuse({ kind: "diskMove", row, options: {} }, { kind: "usage", message: none.message });
    dialog = proxmoxForm(ctx.renderer, ctx.theme, { title: tr("px.f.diskMove", { name: guestLabel(row) }), fields: moveFields(row, viewOf(row), found), initial: filled, action: () => ({ label: tr("px.f.plan"), keys: tr("px.f.keysList") }) }, (values) => {
      const problem = checkMove(values);
      if (problem) return problem;
      begin({ kind: "diskMove", row, options: moveOptions(values) }, () => readHardware(row, "disks", (read) => openMoveForm(row, read, values)));
      return undefined;
    }, () => { dialog = undefined; });
  }

  /** Form of a new card or, with `nic`, of a card that exists. */
  function openNicForm(row: GuestRow, { found, bridges: first }: Hardware, nic?: string, filled?: FormValues) {
    const card = nic === undefined ? undefined : found.networks.find((n) => n.id === nic);
    if (nic !== undefined && !card) return refuse({ kind: "nicSet", row, options: {} }, { kind: "not-found", message: nic });
    const before = card && nicValues(card);
    let bridges = first;
    const form = proxmoxForm(ctx.renderer, ctx.theme, {
      title: card ? tr("px.f.nicSet", { nic: card.id, name: guestLabel(row) }) : tr("px.f.nicAdd", { name: guestLabel(row) }), fields: nicFields(row, () => bridges, card), initial: filled ?? before ?? nicValues(),
    }, (values) => {
      const problem = checkNic(row, () => bridges, values, before);
      if (problem?.field === "bridge" && bridges?.failure) {
        void readBridges(row.connection, row.node).then((next) => {
          bridges = next;
          form.fill("vlan", "");
        });
      }
      if (problem) return problem;
      const options = nicOptions(row, values, before);
      begin(card ? { kind: "nicSet", row, options: { nic: card.id, ...options } } : { kind: "nicAdd", row, options }, () => readHardware(row, "nics", (read) => openNicForm(row, read, nic, values)));
      return undefined;
    }, () => { dialog = undefined; });
    dialog = form;
  }

  function openBackupForm() {
    const row = guest();
    if (dialog || busy() || !row || row.status === "unknown") return;
    beforeForm();
    const draft = draftKey("backup", row);
    dialog = proxmoxForm(ctx.renderer, ctx.theme, { title: tr("px.f.backupOf", { name: guestLabel(row) }), fields: backupFields(row, viewOf(row)), initial: drafts.get(draft) }, (values) => {
      const problem = checkBackup(values);
      if (problem) return problem;
      drafts.set(draft, values);
      begin({ kind: "backup", row, values: backupValues(values) });
      return undefined;
    }, () => { dialog = undefined; });
  }

  function openRestoreForm() {
    const row = guest();
    const item = backup();
    if (dialog || busy() || !row || !item) return;
    const refusal = restoreRefusal(item);
    if (refusal) return refuse({ kind: "restore", row, backup: item, values: restoreValues({}) }, refusal);
    beforeForm();
    const view = viewOf(row);
    let idHelp: TextKey = "px.cl.idReading";
    // No draft here: what was chosen for one backup may not serve another.
    const form = proxmoxForm(ctx.renderer, ctx.theme, { title: tr("px.f.restoreOf", { name: guestLabel(row) }), fields: restoreFields(row, item, view, () => tr(idHelp)) }, (values) => {
      const problem = checkRestore(values, view?.guests.map((g) => g.vmid) ?? []);
      if (problem) return problem;
      begin({ kind: "restore", row, backup: item, values: restoreValues(values) });
      return undefined;
    }, () => { dialog = undefined; });
    dialog = form;
    // The next free id comes from the plan of the same command, which writes nothing.
    void runProxmox({ path: ["backup", "restore"], args: [item.volid], options: { connection: row.connection, "dry-run": true } }).then((result) => {
      idHelp = "px.cl.idHelp";
      form.fill("newid", String((result.data as { plan: Plan }).plan.vmid ?? ""));
    }, () => {
      idHelp = "px.cl.idFailed";
      form.fill("newid", "");
    });
  }

  function openEditForm() {
    const row = guest();
    const item = backup();
    if (dialog || busy() || !row || !item) return;
    beforeForm();
    // The fields open with what the backup has: a draft would hide it.
    dialog = proxmoxForm(ctx.renderer, ctx.theme, { title: tr("px.f.editBackupOf", { name: guestLabel(row) }), fields: editFields(item), initial: editValues(item) }, (values) => {
      const changes = editChanges(item, values);
      if (!Object.keys(changes).length) return { field: "notes", message: tr("px.e.unchanged") };
      begin({ kind: "editBackup", row, backup: item, ...changes });
      return undefined;
    }, () => { dialog = undefined; });
  }

  /** Form of a new job or, with `item`, of a job that exists. */
  function openJobForm(item?: ProxmoxJob) {
    const view = server();
    if (dialog || busy() || !view || !jobList()) return;
    beforeForm();
    const { name } = view.connection;
    const draft = `jobCreate ${name}`;
    const before = item && jobValues(item);
    dialog = proxmoxForm(ctx.renderer, ctx.theme, {
      title: item ? tr("px.f.editOf", { name: clean(item.id) }) : tr("px.f.jobNew", { name }),
      fields: jobFields(view, item), initial: before ?? drafts.get(draft) ?? jobValues(undefined, jobs.read?.uncovered ?? []),
    }, (values) => {
      const problem = checkJob(values, before);
      if (problem) return problem;
      const storageType = storageTypeOf(view, values.storage);
      if (item) begin({ kind: "jobUpdate", connection: name, name: item.id, options: updateOptions(before!, values, storageType) });
      else {
        drafts.set(draft, values);
        begin({ kind: "jobCreate", connection: name, name, values, storageType });
      }
      return undefined;
    }, () => { dialog = undefined; });
  }

  function beginJobSwitch() {
    const item = schedule();
    if (item) begin({ kind: "jobSwitch", connection: serverName, name: item.id, on: !item.enabled });
  }

  function beginJobRun() {
    const item = schedule();
    if (item) begin({ kind: "jobRun", connection: serverName, name: item.id });
  }

  function beginJobRemoval() {
    const item = schedule();
    if (item) begin({ kind: "jobRemove", connection: serverName, name: item.id });
  }

  function beginBackupRemoval() {
    const row = guest();
    const item = backup();
    if (row && item) begin({ kind: "unbackup", row, backup: item });
  }

  function openMigrateForm() {
    const row = guest();
    if (dialog || busy() || !row || row.status === "unknown") return;
    const view = viewOf(row);
    const refusal = migrationRefusal(row, view);
    if (refusal) return refuse({ kind: "migrate", row, values: migrateValues({}) }, refusal);
    beforeForm();
    const draft = draftKey("migrate", row);
    dialog = proxmoxForm(ctx.renderer, ctx.theme, { title: tr("px.f.migrateOf", { name: guestLabel(row) }), fields: migrateFields(row, view), initial: drafts.get(draft) }, (values) => {
      drafts.set(draft, values);
      begin({ kind: "migrate", row, values: migrateValues(values) });
      return undefined;
    }, () => { dialog = undefined; });
  }

  function beginSnapshot(action: "rollback" | "remove") {
    const row = guest();
    const chosen = snapshot();
    if (row && chosen) begin({ kind: "snapshot", action, row, name: chosen.name });
  }

  /** The guests, the access, the firewall, the cluster and the files of cloud-init have a text filter each, typed in the same field. */
  function openFilter() {
    mode = "filter";
    if (focus !== "access" && focus !== "firewall" && focus !== "cluster" && focus !== "files" && focus !== "disks" && focus !== "node" && focus !== "groups") focus = "guests";
    notice = "";
    filterInput.value = focus === "access" ? accessText : focus === "firewall" ? wallText : focus === "cluster" ? clusterText : focus === "files" ? snippetText : focus === "disks" ? diskText : focus === "node" ? nodePanel.text : focus === "groups" ? groupsPanel.text : filters.text;
    paint();
    queueMicrotask(() => { if (live && mode === "filter" && !filterInput.isDestroyed) filterInput.focus(); });
  }

  function closeFilter(clearText = false) {
    if (mode !== "filter" && !clearText) return;
    filterInput.blur();
    mode = "browse";
    if (clearText && focus === "access") accessText = "";
    else if (clearText && focus === "firewall") wallText = "";
    else if (clearText && focus === "cluster") clusterText = "";
    else if (clearText && focus === "files") snippetText = "";
    else if (clearText && focus === "disks") diskText = "";
    else if (clearText && focus === "node") nodePanel.search("");
    else if (clearText && focus === "groups") groupsPanel.search("");
    else if (clearText) filters.text = "";
  }

  function filtered() {
    if (focus === "access") return filterAccess(accessText);
    if (focus === "firewall") return filterWall(wallText);
    if (focus === "cluster") return filterCluster(clusterText);
    if (focus === "files") return filterSnippets(snippetText);
    if (focus === "disks") return filterDisks(diskText);
    if (focus === "node") return nodePanel.search(filterInput.value);
    if (focus === "groups") return groupsPanel.search(filterInput.value);
    const before = guestKey;
    settle();
    if (guestKey !== before) readInfo();
    paint();
  }

  /** Next value of a filter: none, each one in order, none again. */
  const cycle = <T>(values: readonly T[], current: T | undefined): T | undefined => values[current === undefined ? 0 : values.indexOf(current) + 1];

  function move(delta: number) {
    const keys = focus === "disks" ? diskKeys() : focus === "servers" ? (views ?? []).map((view) => view.connection.name) : focus === "snapshots" ? (snapshotList() ?? []).map((s) => s.name) : focus === "backups" ? (backupList() ?? []).map(backupId) : focus === "jobs" ? (jobList() ?? []).map((j) => j.id) : focus === "images" ? imageRows().map(imageId) : focus === "network" ? netRows().map((row) => row.name) : focus === "stores" ? storeRows().map((row) => row.name) : focus === "access" ? accessRows().map(accessId) : focus === "firewall" ? wallRows().map(wallId) : focus === "cluster" ? clusterRows().map(clusterId) : focus === "files" ? snippetRows().map(snippetId) : focus === "cloud" ? cloudChoices() : rows().map(rowKey);
    const at = keys.indexOf(focus === "disks" ? diskPicks[diskTab] : focus === "servers" ? serverName : focus === "snapshots" ? snapName : focus === "backups" ? backupPick : focus === "jobs" ? jobPick : focus === "images" ? imagePick : focus === "network" ? netPick : focus === "stores" ? storePick : focus === "access" ? accessPick[accessTab]! : focus === "firewall" ? wallPicks[wallKey()]! : focus === "cluster" ? clusterPicks[clusterKey()]! : focus === "files" ? snippetPick : focus === "cloud" ? cloudPick : guestKey);
    const next = keys[Math.max(0, Math.min(keys.length - 1, at + delta))];
    if (next === undefined) return;
    if (focus === "disks") pickDisk(next); else if (focus === "servers") pickServer(next); else if (focus === "snapshots") pickSnapshot(next); else if (focus === "backups") pickBackup(next); else if (focus === "jobs") pickJob(next); else if (focus === "images") pickImage(next); else if (focus === "network") pickInterface(next); else if (focus === "stores") pickStorage(next); else if (focus === "access") pickAccess(next); else if (focus === "firewall") pickWall(next); else if (focus === "cluster") pickCluster(next); else if (focus === "files") pickSnippet(next); else if (focus === "cloud") { cloudPick = next as CloudAction; clouds.scrollTop = 0; paint(); } else pickGuest(next);
  }

  function filterNetwork(type: NetworkType | undefined) {
    notice = "";
    netType = type;
    if (!netRow()) netPick = netRows()[0]?.name ?? "";
    wires.scrollTop = 0;
    readUse();
    paint();
  }

  function filterStores(type: StorageType | undefined) {
    notice = "";
    storeType = type;
    if (!storeRow()) storePick = storeRows()[0]?.name ?? "";
    shelves.scrollTop = 0;
    storeAt = "";
    readStoreUse();
    paint();
  }

  const hint = (key: string, action: TextKey, press?: string): ScreenKey => ({ key, action: tr(action), ...(press ? { press } : {}) });

  /** Tab over a plan of a node that has one more choice. */
  const allowing = (): ScreenKey[] => { const choice = job && nodeChoice(job, plan.data); return choice ? [hint("Tab", choice.on ? "px.nd.key.refuse" : "px.nd.key.allow", "tab")] : []; };

  return {
    id: "proxmox",
    get title() { return tr("tab.proxmox"); },
    get description() { return tr("sub.proxmox"); },
    get keys(): ScreenKey[] {
      const esc = hint("Esc", "px.key.cancel", "escape");
      if (cuttable()) return [hint(FILE_KEYS.cancel, "px.fl.key.cancel", FILE_KEYS.cancel), ...(upload!.asking ? [hint("Esc", "px.fl.key.keep", "escape")] : [])];
      if (busy()) return [];
      if (mode === "console") {
        const scroll = hint("PgUp/Dn", "px.key.scroll");
        if (talk?.step === "pick") return [hint("Enter", "vm.key.open", "return"), esc, hint("↑↓", "px.key.select")];
        if (talk?.step === "failed") return [hint("Enter", "px.key.again", "return"), esc, scroll];
        if (talk?.step !== "notice") return [esc];
        return [...(talk.notice.open ? [hint("Enter", "px.key.enter", "return")] : []), esc, hint("u", "key.refresh", "u"), scroll];
      }
      if (mode === "filter") return [hint("Enter", "px.key.apply", "return"), hint("Esc", "px.key.clear", "escape")];
      if (mode === "type") return [hint("Enter", "px.key.confirm", "return"), ...allowing(), ...(job?.kind === "erase" ? [hint("Tab", "px.key.purge", "tab")] : []), ...(job && isWallJob(job) && offersManagement(plan.data) ? [hint("Tab", "px.key.management", "tab")] : []), esc];
      if (mode === "plan") {
        if ((plan.failure || manual()) && again) return [hint("Enter", againHint(), "return"), esc, ...(manual() ? [hint("PgUp/Dn", "px.key.scroll")] : [])];
        if (manual()) return [esc, hint("PgUp/Dn", "px.key.scroll")];
        if (plan.loading || plan.failure || plan.data?.noop || !job) return [esc];
        const disks = job.kind === "migrate" && plan.data?.localDisks?.length ? [hint("Tab", "px.key.copyDisks", "tab")] : [];
        return [...(plan.data?.needsLocalDisks || nodeWaits(job, plan.data) ? [] : [hint(jobKey(job), "px.key.confirm", jobKey(job))]), ...disks, ...allowing(), esc];
      }
      if (mode === "result" && outcome?.ok === false && again) return [hint("Enter", againHint(), "return"), hint("Esc", "vm.key.list", "escape"), hint("PgUp/Dn", "px.key.scroll")];
      if (mode === "result") return [hint("Enter", "vm.key.list", "return"), hint("PgUp/Dn", "px.key.scroll")];
      if (views && !views.length) return [hint("a", "px.key.add", "a"), hint("u", "key.refresh", "u")];
      const fresh = creationRefusal(creationView()) ? [] : [hint(PROVISION_KEYS.create, "px.key.new", PROVISION_KEYS.create)];
      if (focus === "servers") {
        return [hint("a", "px.key.add", "a"), hint("t", "px.key.test", "t"), hint("x", "px.key.remove", "x"), ...(server()?.nodes.length ? [hint(CONSOLE_KEY, "px.key.shell", CONSOLE_KEY)] : []), ...fresh, hint(JOB_KEYS.panel, "px.key.jobs", JOB_KEYS.panel), hint(HARDWARE_KEYS.images, "px.key.images", HARDWARE_KEYS.images), ...(server()?.nodes.length ? [hint(NETWORK_KEYS.panel, "px.key.network", NETWORK_KEYS.panel)] : []), hint(STORAGE_KEYS.panel, "px.key.storages", STORAGE_KEYS.panel), hint(ACCESS_KEYS.panel, "px.key.access", ACCESS_KEYS.panel), hint(WALL_KEYS.panel, "px.key.firewall", WALL_KEYS.panel), hint("i", "px.key.edit", "i"), hint(CLUSTER_KEYS.panel, "px.clu.key.panel", CLUSTER_KEYS.panel), hint(FILE_KEYS.panel, "px.fl.key.panel", FILE_KEYS.panel), hint(DISK_KEYS.panel, "px.dk.key.panel", DISK_KEYS.panel), ...(server()?.nodes.length ? [hint(NODE_KEYS.panel, "px.nd.key.panel", NODE_KEYS.panel), hint(METRIC_KEYS.panel, "px.mt.key.panel", METRIC_KEYS.panel)] : []), hint(GROUPS_KEYS.panel, "px.gr.key.panel", GROUPS_KEYS.panel), hint("g", "px.key.guests", "g"), hint("u", "key.refresh", "u"), hint("↑↓", "px.key.select"), hint("PgUp/Dn", "px.key.scroll")];
      }
      const row = guest();
      const { panel, create, rollback, remove, clone, erase } = LIFECYCLE_KEYS;
      if (focus === "snapshots") {
        return [
          ...(takesSnapshots(row) ? [hint(create, "px.key.create", create)] : []),
          ...(snapshot() ? [hint(rollback, "px.key.rollback", rollback), hint(remove, "px.key.delete", remove)] : []),
          hint("Esc", "px.key.guests", "escape"), hint("u", "key.refresh", "u"), hint("Tab", "px.key.panel", "tab"), hint("↑↓", "px.key.select"), hint("PgUp/Dn", "px.key.scroll"),
        ];
      }
      if (focus === "backups") {
        return [
          ...(row && row.status !== "unknown" ? [hint(BACKUP_KEYS.create, "px.key.create", BACKUP_KEYS.create)] : []),
          ...(backup() ? [hint(BACKUP_KEYS.edit, "px.key.edit", BACKUP_KEYS.edit), hint(BACKUP_KEYS.restore, "px.key.restore", BACKUP_KEYS.restore), hint(BACKUP_KEYS.remove, "px.key.delete", BACKUP_KEYS.remove)] : []),
          hint(JOB_KEYS.panel, "px.key.jobs", JOB_KEYS.panel), hint("Esc", "px.key.guests", "escape"), hint("u", "key.refresh", "u"), hint("Tab", "px.key.panel", "tab"), hint("↑↓", "px.key.select"), hint("PgUp/Dn", "px.key.scroll"),
        ];
      }
      if (focus === "jobs") {
        return [
          ...(jobList() ? [hint(JOB_KEYS.create, "px.key.create", JOB_KEYS.create)] : []),
          ...(schedule() ? [hint(JOB_KEYS.edit, "px.key.edit", JOB_KEYS.edit), hint(JOB_KEYS.toggle, schedule()!.enabled ? "px.key.turnOff" : "px.key.turnOn", JOB_KEYS.toggle), hint(JOB_KEYS.remove, "px.key.delete", JOB_KEYS.remove), hint(JOB_KEYS.run, "px.key.run", JOB_KEYS.run)] : []),
          hint("Esc", "px.key.guests", "escape"), hint("u", "key.refresh", "u"), hint("Tab", "px.key.panel", "tab"), hint("↑↓", "px.key.select"), hint("PgUp/Dn", "px.key.scroll"),
        ];
      }
      if (focus === "images") {
        return [
          ...(imageList() ? [hint(HARDWARE_KEYS.download, "px.key.download", HARDWARE_KEYS.download), hint(FILE_KEYS.upload, "px.fl.key.upload", FILE_KEYS.upload)] : []),
          ...(image()?.kind === "disk" ? [hint(FILE_KEYS.template, "px.fl.key.template", FILE_KEYS.template)] : []), ...(image() ? [hint(HARDWARE_KEYS.remove, "px.key.delete", HARDWARE_KEYS.remove)] : []),
          ...(kindsOf(imageList() ?? []).length > 1 ? [hint(FILE_KEYS.type, "px.key.type", FILE_KEYS.type)] : []),
          hint("Esc", imageType ? "px.key.clear" : "px.key.guests", "escape"), hint("u", "key.refresh", "u"), hint("Tab", "px.key.panel", "tab"), hint("↑↓", "px.key.select"), hint("PgUp/Dn", "px.key.scroll"),
        ];
      }
      if (focus === "network") {
        const chosen = netWaits ? undefined : netRow();
        const { create: add, edit, remove: drop, apply, revert, type } = NETWORK_KEYS;
        return [
          ...(netState() ? [hint(add, "px.key.create", add)] : []),
          ...(chosen && !changeRefusal(chosen) ? [hint(edit, "px.key.edit", edit)] : []), ...(chosen && !removalRefusal(chosen) ? [hint(drop, "px.key.remove", drop)] : []),
          ...(netState()?.pending ? [hint(apply, "px.key.netApply", apply), hint(revert, "px.key.netRevert", revert)] : []),
          ...((server()?.nodes.length ?? 0) > 1 ? [hint("←→", "px.key.netNode", "right")] : []),
          ...(netState() ? [hint("Tab", netWaits ? "px.key.netList" : "px.key.netPending", "tab")] : []), ...(netState() && !netWaits ? [hint(type, "px.key.type", type)] : []),
          hint("Esc", netWaits ? "px.key.netList" : "px.key.guests", "escape"), hint("u", "key.refresh", "u"), ...(netState() ? [hint("↑↓", netWaits ? "px.key.scroll" : "px.key.select"), hint("PgUp/Dn", "px.key.scroll")] : []),
        ];
      }
      if (focus === "stores") {
        const chosen = storeRow();
        const { create: add, edit, remove: drop, type } = STORAGE_KEYS;
        const read = stores.key === serverName && stores.list !== undefined;
        return [
          ...(read ? [hint(add, "px.key.create", add)] : []),
          ...(chosen && !storageChangeRefusal(chosen) ? [hint(edit, "px.key.edit", edit)] : []), ...(chosen && !storageRemovalRefusal(chosen) ? [hint(drop, "px.key.remove", drop)] : []),
          ...(read ? [hint(type, "px.key.type", type)] : []), ...(chosen ? [hint(METRIC_KEYS.panel, "px.mt.key.panel", METRIC_KEYS.panel)] : []),
          hint("Esc", storeType ? "px.key.clear" : "px.key.guests", "escape"), hint("u", "key.refresh", "u"), hint("Tab", "px.key.panel", "tab"), ...(read ? [hint("↑↓", "px.key.select")] : []), hint("PgUp/Dn", "px.key.scroll"),
        ];
      }
      if (focus === "access" && held) {
        return [hint(ACCESS_KEYS.filter, "px.key.path", ACCESS_KEYS.filter), hint("Esc", held.path ? "px.key.clear" : "dk.logs.key.back", "escape"), hint("u", "key.refresh", "u"), hint("↑↓", "px.key.scroll"), hint("PgUp/Dn", "px.key.scroll")];
      }
      if (focus === "access") {
        const chosen = accessRow();
        const { create: add, edit, remove: drop, filter } = ACCESS_KEYS;
        const read = accessRead() !== undefined;
        return [
          ...(read ? [hint(add, "px.key.create", add)] : []), ...(chosen && !accessChangeRefusal(chosen) ? [hint(edit, "px.key.edit", edit)] : []),
          ...(chosen && !accessRemovalRefusal(chosen) ? [hint(drop, accessTab === "permissions" ? "px.key.take" : "px.key.remove", drop)] : []),
          hint("←→", "px.key.list", "right"), ...(read ? [hint(filter, "key.filter", filter)] : []), ...(accessHasEffective(chosen) ? [hint(ACCESS_KEYS.effective, "px.key.effective", ACCESS_KEYS.effective)] : []),
          hint("Esc", accessText ? "px.key.clear" : "px.key.guests", "escape"), hint("u", "key.refresh", "u"), hint("Tab", "px.key.panel", "tab"), ...(read ? [hint("↑↓", "px.key.select")] : []), hint("PgUp/Dn", "px.key.scroll"),
        ];
      }
      if (focus === "firewall" && wallLog) return [hint("Esc", "dk.logs.key.back", "escape"), hint("u", "key.refresh", "u"), hint("↑↓", "px.key.scroll"), hint("PgUp/Dn", "px.key.scroll")];
      if (focus === "firewall") {
        const chosen = wallOffline() || wallBroken() ? undefined : wallRow();
        const read = !wallOffline() && wallRead() !== undefined;
        const { create: add, edit, remove: drop, up, down, toggle, level, node, log, entryAdd, entryRemove, filter } = WALL_KEYS;
        const on = chosen?.tab === "rules" ? chosen.entry.enabled : wallState()?.summary.enabled;
        return [
          ...(read && wallTab !== "options" ? [hint(add, "px.key.create", add)] : []), ...(chosen && !wallChangeRefusal(chosen) ? [hint(edit, "px.key.edit", edit)] : []),
          ...(chosen?.tab === "groups" ? [hint("Enter", "px.key.rules", "return")] : []),
          ...(chosen?.tab === "ipsets" ? [hint(entryAdd, "px.key.entryAdd", entryAdd), ...(chosen.entry.entries ? [hint(entryRemove, "px.key.entryRemove", entryRemove)] : [])] : []),
          ...(chosen?.tab === "rules" ? [hint(up, "px.key.up", up), hint(down, "px.key.down", down)] : []),
          ...(chosen?.tab === "rules" || chosen?.tab === "options" ? [hint(toggle, on ? "px.key.turnOff" : "px.key.turnOn", toggle)] : []),
          ...(chosen && chosen.tab !== "options" ? [hint(drop, "px.key.remove", drop)] : []),
          hint("←→", "px.key.list", "right"), hint(level, "px.key.level", level), ...(wallLevel.kind === "node" && (server()?.nodes.length ?? 0) > 1 ? [hint(node, "px.key.otherNode", node)] : []),
          ...(wallLevel.kind !== "cluster" && !wallOffline() ? [hint(log, "px.key.log", log)] : []), ...(read ? [hint(filter, "key.filter", filter)] : []),
          hint("Esc", wallText ? "px.key.clear" : wallGroup ? "px.key.groups" : "px.key.guests", "escape"), hint("u", "key.refresh", "u"), hint("Tab", "px.key.panel", "tab"), ...(read ? [hint("↑↓", "px.key.select")] : []), hint("PgUp/Dn", "px.key.scroll"),
        ];
      }
      if (focus === "cluster" && joinData) return [hint("Esc", "dk.logs.key.back", "escape"), hint("u", "key.refresh", "u"), hint("↑↓", "px.key.scroll"), hint("PgUp/Dn", "px.key.scroll")];
      if (focus === "cluster") {
        const chosen = clusterBroken() ? undefined : clusterRow();
        const state = clusterState();
        const read = clusterBroken() ? undefined : clusterRead();
        const { create: add, edit, remove: drop, migrate, relocate, join, filter } = CLUSTER_KEYS;
        const nodes = clusterTab === "nodes" && state !== undefined;
        return [
          ...((nodes && !state.clustered) || (read?.supported && (clusterTab === "ha" || clusterTab === "groups")) ? [hint(add, "px.key.create", add)] : []), ...(nodes ? [hint(join, state.clustered ? "px.clu.key.data" : "px.clu.key.join", join)] : []),
          ...(chosen && chosen.tab !== "nodes" ? [hint(edit, "px.key.edit", edit)] : []), ...(chosen?.tab === "ha" ? [hint(migrate, "px.key.migrate", migrate), hint(relocate, "px.clu.key.relocate", relocate)] : []),
          ...(chosen?.tab === "ha" || chosen?.tab === "groups" || (chosen?.tab === "nodes" && state?.clustered && !nodeRemovalRefusal(chosen.entry)) ? [hint(drop, chosen.tab === "ha" ? "px.key.take" : "px.key.remove", drop)] : []),
          hint("←→", "px.key.list", "right"), ...(read ? [hint(filter, "key.filter", filter)] : []),
          hint("Esc", clusterText ? "px.key.clear" : "px.key.guests", "escape"), hint("u", "key.refresh", "u"), hint("Tab", "px.key.panel", "tab"), ...(read ? [hint("↑↓", "px.key.select")] : []), hint("PgUp/Dn", "px.key.scroll"),
        ];
      }
      if (focus === "files") {
        const read = snippetsRead();
        const writes = read?.configured && onNode();
        return [
          ...(writes ? [hint(FILE_KEYS.create, "px.key.create", FILE_KEYS.create), ...(snippetRow() ? [hint(FILE_KEYS.edit, "px.key.edit", FILE_KEYS.edit)] : [])] : []), ...(snippetRow() ? [hint(FILE_KEYS.remove, "px.key.remove", FILE_KEYS.remove)] : []),
          ...(read ? [hint(FILE_KEYS.filter, "key.filter", FILE_KEYS.filter)] : []),
          hint("Esc", snippetText ? "px.key.clear" : "px.key.guests", "escape"), hint("u", "key.refresh", "u"), hint("Tab", "px.key.panel", "tab"), ...(read ? [hint("↑↓", "px.key.select")] : []), hint("PgUp/Dn", "px.key.scroll"),
        ];
      }
      if (focus === "node") return nodePanel.keys();
      if (focus === "history") return historyPanel.keys();
      if (focus === "groups") return groupsPanel.keys();
      if (focus === "disks") {
        const [read, disk, pool] = [disksRead(), diskRow(), poolRow()];
        return [
          ...(read ? [hint(DISK_KEYS.create, "px.key.create", DISK_KEYS.create)] : []),
          ...(disk && !initRefusal(disk) ? [hint(DISK_KEYS.init, "px.dk.key.init", DISK_KEYS.init)] : []), ...(disk && !wipeRefusal(disk) ? [hint(DISK_KEYS.remove, "px.dk.key.wipe", DISK_KEYS.remove)] : []), ...(pool && !poolRefusal(pool) ? [hint(DISK_KEYS.remove, "px.key.remove", DISK_KEYS.remove)] : []),
          ...(read ? [hint("←→", "px.key.list", "right"), ...(diskTab === "disks" ? [hint(DISK_KEYS.unused, diskFree ? "px.dk.key.all" : "px.dk.key.unused", DISK_KEYS.unused)] : []), hint(DISK_KEYS.filter, "key.filter", DISK_KEYS.filter)] : []),
          hint("Esc", diskText || diskFree ? "px.key.clear" : "px.key.guests", "escape"), hint("u", "key.refresh", "u"), hint("Tab", "px.key.panel", "tab"), ...(read ? [hint("↑↓", "px.key.select")] : []), hint("PgUp/Dn", "px.key.scroll"),
        ];
      }
      if (focus === "cloud" && dump) {
        return [hint("←→", "px.key.parts", "right"), hint("Esc", "dk.logs.key.back", "escape"), hint("u", "key.refresh", "u"), hint("↑↓", "px.key.scroll"), hint("PgUp/Dn", "px.key.scroll")];
      }
      if (focus === "cloud") {
        return [...(cloudChoices().length ? [hint("Enter", "vm.key.open", "return")] : []), hint("Esc", "px.key.guests", "escape"), hint("u", "key.refresh", "u"), hint("↑↓", "px.key.select"), hint("PgUp/Dn", "px.key.scroll")];
      }
      return [
        ...fresh,
        ...(row ? guestActions(row) : []).map((action): ScreenKey => ({ key: ACTION_KEYS[action], action: actionTitle(action).toLowerCase(), press: ACTION_KEYS[action] })),
        ...(row ? [hint(CONSOLE_KEY, "px.key.console", CONSOLE_KEY)] : []),
        ...(row ? [hint(panel, "px.key.snapshots", panel), hint(BACKUP_KEYS.panel, "px.key.backups", BACKUP_KEYS.panel)] : []),
        hint(JOB_KEYS.panel, "px.key.jobs", JOB_KEYS.panel), hint(HARDWARE_KEYS.images, "px.key.images", HARDWARE_KEYS.images), hint(NETWORK_KEYS.panel, "px.key.network", NETWORK_KEYS.panel), hint(STORAGE_KEYS.panel, "px.key.storages", STORAGE_KEYS.panel), hint(ACCESS_KEYS.panel, "px.key.access", ACCESS_KEYS.panel), hint(WALL_KEYS.panel, "px.key.firewall", WALL_KEYS.panel), hint(CLUSTER_KEYS.panel, "px.clu.key.panel", CLUSTER_KEYS.panel), hint(FILE_KEYS.panel, "px.fl.key.panel", FILE_KEYS.panel), hint(DISK_KEYS.panel, "px.dk.key.panel", DISK_KEYS.panel), hint(NODE_KEYS.panel, "px.nd.key.panel", NODE_KEYS.panel), hint(METRIC_KEYS.panel, "px.mt.key.panel", METRIC_KEYS.panel),
        ...(takesSnapshots(row) ? [hint(create, "px.a.snap.create", create)] : []).map((entry) => ({ ...entry, action: entry.action.toLowerCase() })),
        ...(row && row.status !== "unknown" ? [hint(clone, "px.key.clone", clone), hint(BACKUP_KEYS.migrate, "px.key.migrate", BACKUP_KEYS.migrate), hint(PROVISION_KEYS.settings, "px.key.edit", PROVISION_KEYS.settings), ...(row.template ? [] : [hint(PROVISION_KEYS.resize, "px.key.disk", PROVISION_KEYS.resize), hint(HARDWARE_KEYS.disks, "px.key.disks", HARDWARE_KEYS.disks), hint(HARDWARE_KEYS.nics, "px.key.nics", HARDWARE_KEYS.nics), ...(row.type === "vm" ? [hint(MEDIA_KEYS.media, "px.key.media", MEDIA_KEYS.media), hint(MEDIA_KEYS.boot, "px.key.boot", MEDIA_KEYS.boot)] : [])]), ...(row.type === "vm" ? [hint(CLOUD_KEY, "px.key.cloud", CLOUD_KEY)] : []), hint(erase, "px.key.remove", erase)] : []),
        hint(GROUPS_KEYS.panel, "px.gr.key.panel", GROUPS_KEYS.panel), hint("Space", "px.gr.key.mark", "space"), hint(GROUPS_KEYS.selectAll, "px.gr.key.selectAll", GROUPS_KEYS.selectAll), hint(GROUPS_KEYS.tag, "px.gr.key.tag", GROUPS_KEYS.tag),
        hint("/", "key.filter", "/"), hint("f", "px.key.type", "f"), hint("e", "px.key.state", "e"),
        hint("c", "px.key.servers", "c"), hint("a", "px.key.add", "a"), hint("u", "key.refresh", "u"),
        hint("Tab", "px.key.panel", "tab"), hint("↑↓", "px.key.select"), hint("PgUp/Dn", "px.key.scroll"),
      ];
    },
    mount(context) {
      ctx = context;
      const { renderer, theme } = ctx;
      editor = undefined;
      subject = "";
      const root = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, minHeight: 0 });
      status = new TextRenderable(renderer, { content: "", height: 1, flexShrink: 0, wrapMode: "none" });
      root.add(status);
      filterRow = new BoxRenderable(renderer, { flexDirection: "row", height: 1, flexShrink: 0, visible: false });
      filterRow.add(new TextRenderable(renderer, { content: ` / ${tr("key.filter")} `, fg: theme.keyText, bg: theme.keyBackground, flexShrink: 0, selectable: false }));
      filterInput = new InputRenderable(renderer, { flexGrow: 1, maxLength: 64, backgroundColor: theme.surfaceHigh, textColor: theme.textStrong, focusedBackgroundColor: theme.surfaceHigh, focusedTextColor: theme.textStrong });
      filterInput.on(InputRenderableEvents.INPUT, () => { if (focus === "access") accessText = filterInput.value; else if (focus === "firewall") wallText = filterInput.value; else if (focus === "cluster") clusterText = filterInput.value; else if (focus === "files") snippetText = filterInput.value; else if (focus === "disks") diskText = filterInput.value; else if (focus !== "node" && focus !== "groups") filters.text = filterInput.value; filtered(); });
      filterInput.on(InputRenderableEvents.ENTER, () => { closeFilter(); paint(); });
      filterRow.add(filterInput);
      root.add(filterRow);
      const box = (extra: { flexGrow?: number } = {}) => new ScrollBoxRenderable(renderer, {
        borderStyle: "rounded", border: true, borderColor: theme.border, titleColor: theme.textDim, paddingX: 1, backgroundColor: theme.surface,
        scrollX: false, scrollY: true, minHeight: 0, minWidth: 0, flexShrink: 0, ...extra,
      });
      top = new BoxRenderable(renderer, { flexDirection: "row", gap: 1, flexShrink: 0 });
      [summary, storage, servers] = [box(), box(), box()];
      for (const node of [summary, storage, servers]) top.add(node);
      body = new BoxRenderable(renderer, { flexDirection: "row", gap: 1, flexGrow: 1, minHeight: 0 });
      [list, detail, snaps, backs, schedules, pictures, clouds, wires, waits, shelves, people, walls, quorum, papers, platters, machine, charts, groupsBox] = [box(), box(), box(), box(), box(), box(), box(), box(), box(), box(), box(), box(), box(), box(), box(), box(), box(), box()];
      body.add(list);
      body.add(schedules);
      body.add(pictures);
      body.add(clouds);
      body.add(wires);
      body.add(shelves);
      body.add(people);
      body.add(walls);
      body.add(quorum);
      body.add(papers);
      body.add(platters);
      body.add(machine);
      body.add(charts);
      body.add(groupsBox);
      right = new BoxRenderable(renderer, { flexDirection: "column", flexShrink: 0, minHeight: 0 });
      right.add(detail);
      right.add(snaps);
      right.add(backs);
      right.add(waits);
      body.add(right);
      // A click on the panel, not only on a row, gives it the focus.
      servers.onMouseDown = () => { if (mode === "browse" && focus !== "servers") pickServer(serverName); };
      list.onMouseDown = () => { if (mode === "browse" && focus !== "guests") pickGuest(guestKey); };
      snaps.onMouseDown = () => { if (mode === "browse" && focus !== "snapshots") pickSnapshot(snapName); };
      backs.onMouseDown = () => { if (mode === "browse" && focus !== "backups") pickBackup(backupPick); };
      waits.onMouseDown = () => { if (mode === "browse" && !netWaits) showWaits(true); };
      root.add(top);
      root.add(body);
      empty = box({ flexGrow: 1 });
      root.add(empty);
      root.onSizeChange = () => queueMicrotask(() => { if (!root.isDestroyed) paint(); });
      return root;
    },
    onEnter(context) {
      ctx = context;
      live = true;
      load();
      readInfo();
      ticker = setInterval(tick, 1000);
      refresher = setInterval(() => { if (!dialog && (mode === "browse" || mode === "filter")) load(); }, REFRESH_SECONDS * 1000);
      ticker.unref?.();
      refresher.unref?.();
    },
    onLeave() {
      dialog?.close();
      live = false;
      leaveEditor();
      closeFilter();
      for (const timer of [ticker, refresher]) if (timer) clearInterval(timer);
      for (const timer of [detailTimer, netUseTimer, storeUseTimer, accessMoreTimer, wallMoreTimer, snippetBodyTimer, diskMoreTimer]) if (timer) clearTimeout(timer);
      ++netUseVersion;
      ++storeUseVersion;
      ++accessMoreVersion;
      ++wallMoreVersion;
      ++snippetBodyVersion;
      ++diskMoreVersion;
      nodePanel.leave();
      historyPanel.leave();
      secret = undefined;
      // The secret of a new token is shown once: the result is not there on the way back.
      if (mode === "result" && carriesSecret(job)) { outcome = undefined; mode = "browse"; }
      ticker = refresher = detailTimer = undefined;
      ++detailVersion;
      ++planVersion;
      ++formVersion;
      notice = "";
      ++talkVersion;
      if (mode === "plan" || mode === "type" || mode === "console") mode = "browse";
    },
    onKey(key) {
      const enter = key === "return" || key === "enter";
      const global = ["?", "q", "L", "T", "E", "P"].includes(key) || /^[0-9]$/.test(key);
      if (mode === "filter") {
        if (key === "escape") { closeFilter(true); filtered(); } else if (enter) { closeFilter(); paint(); }
        return true;
      }
      if (mode === "type") {
        // The plan can be longer than a short terminal: the page keys scroll it while the confirmation is typed.
        if (key === "pageup" || key === "pagedown") { detail.scrollBy((key === "pageup" ? -1 : 1) * Math.max(1, detail.height - 3)); return true; }
        if (key === "escape") cancel(); else if (enter) confirmTyped(); else if (key === "tab") togglePurge();
        return true;
      }
      // While an action runs, only the global keys act.
      if (cuttable() && key === FILE_KEYS.cancel) { cutNow(); return true; }
      if (cuttable() && upload!.asking && (key === "escape" || key === "backspace")) { keepSending(); return true; }
      if (mode === "running") return !global && key !== "escape" && key !== "backspace";
      if (mode === "session") return true;
      if (key === "pageup" || key === "pagedown") {
        const panel = mode === "browse" && focus === "network" && netWaits ? waits : mode === "browse" && focus === "snapshots" ? snaps : mode === "browse" && focus === "backups" ? backs : covering() && !right.visible ? coveringPanel() : detail;
        panel.scrollBy((key === "pageup" ? -1 : 1) * Math.max(1, panel.height - 3));
        return true;
      }
      if (mode === "plan") {
        if (global) return false;
        // A plan to run on the node has nothing to confirm: its key does nothing.
        if (enter && (plan.failure || manual()) && again) reopen();
        else if (job && key === jobKey(job) && manual()) return true;
        else if (key === "tab" && plan.data?.localDisks?.length) toggleLocalDisks();
        else if (key === "tab" && job && nodeChoice(job, plan.data)) toggleAllowed();
        else if (key === "tab" && job && groupsChoice(job, plan.data)) toggleGroupChoice();
        // The key of the action waits for the copy to be accepted instead of cancelling.
        else if (job && key === jobKey(job) && (plan.data?.needsLocalDisks || nodeWaits(job, plan.data) || groupsWaits(job, plan.data))) return true;
        else if (job && key === jobKey(job) && !plan.loading && !plan.failure && !plan.data?.noop) void perform(); else cancel();
        return true;
      }
      if (mode === "console") {
        if (global) return false;
        if (key === "escape" || key === "backspace") closeConsole();
        else if (talk?.step === "pick") {
          const names = (server()?.nodes ?? []).map((n) => n.name);
          if (enter) pickNode(nodePick);
          else if (["up", "down", "j", "k"].includes(key)) {
            nodePick = names[Math.max(0, Math.min(names.length - 1, names.indexOf(nodePick) + (key === "up" || key === "k" ? -1 : 1)))] ?? nodePick;
            paint();
          }
        } else if (key === "u" || (enter && talk?.step === "failed")) rereadConsole();
        else if (enter) void enterConsole();
        return true;
      }
      if (mode === "result") {
        if (!enter && key !== "escape" && key !== "u") return false;
        if (enter && outcome?.ok === false && again) reopen(); else back();
        return true;
      }
      if (focus === "cloud") {
        if (global) return false;
        if (key === "g" || (!dump && (key === "escape" || key === "backspace"))) { dump = undefined; pickGuest(guestKey); }
        else if (key === "escape" || key === "backspace") closeDump();
        else if (key === "u") { notice = ""; load(); readInfo(); if (dump) openDump(dump.type); }
        else if (dump && ["left", "right"].includes(key)) {
          const at = CLOUDINIT_DUMP_TYPES.indexOf(dump.type) + (key === "right" ? 1 : CLOUDINIT_DUMP_TYPES.length - 1);
          openDump(CLOUDINIT_DUMP_TYPES[at % CLOUDINIT_DUMP_TYPES.length]!);
        }
        else if (["up", "down", "j", "k"].includes(key)) { const step = key === "up" || key === "k" ? -1 : 1; if (dump) clouds.scrollBy(step); else move(step); }
        else if (enter && !dump && cloudChoices().includes(cloudPick)) runCloud(cloudPick);
        else return false;
        return true;
      }
      if (focus === "network") {
        if (global) return false;
        const row = netRow();
        if (key === "g") pickGuest(guestKey);
        else if (key === "escape" || key === "backspace") {
          if (netWaits) showWaits(false);
          else if (netType) filterNetwork(undefined);
          else pickGuest(guestKey);
        }
        else if (key === "tab") showWaits(!netWaits);
        else if (key === "u") { notice = ""; load(); }
        else if (key === "c") pickServer(serverName);
        else if (key === JOB_KEYS.panel) openJobs();
        else if (key === HARDWARE_KEYS.images) openImages();
        else if (key === STORAGE_KEYS.panel) openStores();
        else if (key === ACCESS_KEYS.panel) openAccess();
        else if (key === WALL_KEYS.panel) openWall();
        else if (key === CLUSTER_KEYS.panel) openCluster();
        else if (key === FILE_KEYS.panel) openSnippets();
        else if (key === DISK_KEYS.panel) openDisks();
        else if (key === NODE_KEYS.panel) openNode();
        else if (key === METRIC_KEYS.panel) openHistory();
        else if (key === GROUPS_KEYS.panel) openGroups();
        else if (key === "left" || key === "right") stepNode(key === "left" ? -1 : 1);
        else if (["up", "down", "j", "k"].includes(key)) { const step = key === "up" || key === "k" ? -1 : 1; if (netWaits) waits.scrollBy(step); else move(step); }
        else if (key === NETWORK_KEYS.create) openNetworkKindForm();
        else if (key === NETWORK_KEYS.apply) beginPending("netApply");
        else if (key === NETWORK_KEYS.revert) beginPending("netRevert");
        else if (netWaits) return false;
        else if (key === NETWORK_KEYS.type) filterNetwork(cycle(TYPE_ORDER.filter((type) => netAll().some((entry) => entry.type === type)), netType));
        else if (key === NETWORK_KEYS.edit && row) openNetworkForm(row.type, row);
        else if (key === NETWORK_KEYS.remove && row) beginNetworkRemoval();
        else return false;
        return true;
      }
      if (focus === "stores") {
        if (global) return false;
        const row = storeRow();
        if (key === "g") pickGuest(guestKey);
        else if (key === "escape" || key === "backspace") { if (storeType) filterStores(undefined); else pickGuest(guestKey); }
        else if (key === "u") { notice = ""; load(); }
        else if (key === "c" || key === "tab") pickServer(serverName);
        else if (key === JOB_KEYS.panel) openJobs();
        else if (key === HARDWARE_KEYS.images) openImages();
        else if (key === NETWORK_KEYS.panel) openNetwork();
        else if (key === ACCESS_KEYS.panel) openAccess();
        else if (key === WALL_KEYS.panel) openWall();
        else if (key === CLUSTER_KEYS.panel) openCluster();
        else if (key === FILE_KEYS.panel) openSnippets();
        else if (key === DISK_KEYS.panel) openDisks();
        else if (key === NODE_KEYS.panel) openNode();
        else if (key === METRIC_KEYS.panel) openHistory();
        else if (key === GROUPS_KEYS.panel) openGroups();
        else if (["up", "down", "j", "k"].includes(key)) move(key === "up" || key === "k" ? -1 : 1);
        else if (key === STORAGE_KEYS.create) openStorageKindForm();
        else if (key === STORAGE_KEYS.type) filterStores(cycle(storageTypesOf(storeAll()), storeType));
        else if (key === STORAGE_KEYS.edit && row) openStorageForm(row.type as EditableStorageType, row);
        else if (key === STORAGE_KEYS.remove && row) beginStorageRemoval();
        else return false;
        return true;
      }
      if (focus === "access" && held) {
        if (global) return false;
        if (key === "escape" || key === "backspace") { if (held.path) openHeld(held.name); else closeHeld(); }
        else if (key === ACCESS_KEYS.filter) openHeldPath();
        else if (key === "u") { notice = ""; load(); }
        else if (["up", "down", "j", "k"].includes(key)) people.scrollBy(key === "up" || key === "k" ? -1 : 1);
        else return false;
        return true;
      }
      if (focus === "access") {
        if (global) return false;
        const item = accessRow();
        if (key === "g") pickGuest(guestKey);
        else if (key === "escape" || key === "backspace") { if (accessText) filterAccess(""); else pickGuest(guestKey); }
        else if (key === "u") { notice = ""; load(); }
        else if (key === "c" || key === "tab") pickServer(serverName);
        else if (key === JOB_KEYS.panel) openJobs();
        else if (key === HARDWARE_KEYS.images) openImages();
        else if (key === NETWORK_KEYS.panel) openNetwork();
        else if (key === STORAGE_KEYS.panel) openStores();
        else if (key === WALL_KEYS.panel) openWall();
        else if (key === CLUSTER_KEYS.panel) openCluster();
        else if (key === FILE_KEYS.panel) openSnippets();
        else if (key === DISK_KEYS.panel) openDisks();
        else if (key === NODE_KEYS.panel) openNode();
        else if (key === METRIC_KEYS.panel) openHistory();
        else if (key === GROUPS_KEYS.panel) openGroups();
        else if (key === "left" || key === "right") showAccess(ACCESS_TABS[(ACCESS_TABS.indexOf(accessTab) + (key === "right" ? 1 : ACCESS_TABS.length - 1)) % ACCESS_TABS.length]!);
        else if (["up", "down", "j", "k"].includes(key)) move(key === "up" || key === "k" ? -1 : 1);
        else if (key === ACCESS_KEYS.filter && accessRead()) openFilter();
        else if (key === ACCESS_KEYS.create) openAccessForm();
        else if (key === ACCESS_KEYS.edit && item) openAccessForm(item);
        else if (key === ACCESS_KEYS.remove && item) beginAccessRemoval();
        else if (key === ACCESS_KEYS.effective && item && accessHasEffective(item)) openHeld(accessId(item));
        else return false;
        return true;
      }
      if (focus === "firewall" && wallLog) {
        if (global) return false;
        if (key === "escape" || key === "backspace") closeWallLog();
        else if (key === "u") { notice = ""; load(); }
        else if (["up", "down", "j", "k"].includes(key)) walls.scrollBy(key === "up" || key === "k" ? -1 : 1);
        else return false;
        return true;
      }
      if (focus === "firewall") {
        if (global) return false;
        const item = wallOffline() || wallBroken() ? undefined : wallRow();
        if (key === "g") pickGuest(guestKey);
        else if (key === "escape" || key === "backspace") { if (wallText) filterWall(""); else if (wallGroup) closeWallGroup(); else pickGuest(guestKey); }
        else if (key === "u") { notice = ""; load(); }
        else if (key === "c" || key === "tab") pickServer(serverName);
        else if (key === JOB_KEYS.panel) openJobs();
        else if (key === HARDWARE_KEYS.images) openImages();
        else if (key === NETWORK_KEYS.panel) openNetwork();
        else if (key === STORAGE_KEYS.panel) openStores();
        else if (key === ACCESS_KEYS.panel) openAccess();
        else if (key === CLUSTER_KEYS.panel) openCluster();
        else if (key === FILE_KEYS.panel) openSnippets();
        else if (key === DISK_KEYS.panel) openDisks();
        else if (key === NODE_KEYS.panel) openNode();
        else if (key === METRIC_KEYS.panel) openHistory();
        else if (key === GROUPS_KEYS.panel) openGroups();
        else if (key === "left" || key === "right") stepWallTab(key === "left" ? -1 : 1);
        else if (key === WALL_KEYS.level) stepWallLevel();
        else if (key === WALL_KEYS.node) stepWallNode();
        else if (key === WALL_KEYS.log) openWallLog();
        else if (["up", "down", "j", "k"].includes(key)) move(key === "up" || key === "k" ? -1 : 1);
        else if (key === WALL_KEYS.filter && wallRead()) openFilter();
        else if (key === WALL_KEYS.create && !wallOffline()) openNewWall();
        else if (!item) return false;
        else if (enter && item.tab === "groups") openWallGroup(item.entry.group);
        else if (key === WALL_KEYS.edit) editWall();
        else if (key === WALL_KEYS.toggle) switchWall();
        else if (key === WALL_KEYS.up) moveRule(-1);
        else if (key === WALL_KEYS.down) moveRule(1);
        else if (key === WALL_KEYS.remove) beginWallRemoval();
        else if (key === WALL_KEYS.entryAdd && item.tab === "ipsets") openWallForm({ what: "entry", set: item.entry.name });
        else if (key === WALL_KEYS.entryRemove && item.tab === "ipsets" && item.entry.entries) openWallForm({ what: "take", set: item.entry.name });
        else return false;
        return true;
      }
      if (focus === "node") {
        if (global) return false;
        if (nodePanel.press(key)) return true;
        if (key === "g") pickGuest(guestKey);
        else if (key === "escape" || key === "backspace") { if (!nodePanel.back()) pickGuest(guestKey); }
        else if (key === "c" || key === "tab") pickServer(serverName);
        else if (key === JOB_KEYS.panel) openJobs();
        else if (key === HARDWARE_KEYS.images) openImages();
        else if (key === NETWORK_KEYS.panel) openNetwork();
        else if (key === STORAGE_KEYS.panel) openStores();
        else if (key === ACCESS_KEYS.panel) openAccess();
        else if (key === WALL_KEYS.panel) openWall();
        else if (key === CLUSTER_KEYS.panel) openCluster();
        else if (key === FILE_KEYS.panel) openSnippets();
        else if (key === DISK_KEYS.panel) openDisks();
        else if (key === METRIC_KEYS.panel) openHistory();
        else if (key === GROUPS_KEYS.panel) openGroups();
        else return false;
        return true;
      }
      if (focus === "history") {
        if (global) return false;
        if (historyPanel.press(key)) return true;
        if (key === "g" || key === "escape" || key === "backspace") pickGuest(guestKey);
        else if (key === "c" || key === "tab") pickServer(serverName);
        else if (key === JOB_KEYS.panel) openJobs();
        else if (key === HARDWARE_KEYS.images) openImages();
        else if (key === NETWORK_KEYS.panel) openNetwork();
        else if (key === STORAGE_KEYS.panel) openStores();
        else if (key === ACCESS_KEYS.panel) openAccess();
        else if (key === WALL_KEYS.panel) openWall();
        else if (key === CLUSTER_KEYS.panel) openCluster();
        else if (key === FILE_KEYS.panel) openSnippets();
        else if (key === DISK_KEYS.panel) openDisks();
        else if (key === NODE_KEYS.panel) openNode();
        else if (key === GROUPS_KEYS.panel) openGroups();
        else return false;
        return true;
      }
      if (focus === "groups") {
        if (global) return false;
        if (groupsPanel.press(key)) return true;
        if (key === "g") pickGuest(guestKey);
        else if (key === "escape" || key === "backspace") { if (!groupsPanel.back()) pickGuest(guestKey); }
        else if (key === "c" || key === "tab") pickServer(serverName);
        else if (key === JOB_KEYS.panel) openJobs();
        else if (key === HARDWARE_KEYS.images) openImages();
        else if (key === NETWORK_KEYS.panel) openNetwork();
        else if (key === STORAGE_KEYS.panel) openStores();
        else if (key === ACCESS_KEYS.panel) openAccess();
        else if (key === WALL_KEYS.panel) openWall();
        else if (key === CLUSTER_KEYS.panel) openCluster();
        else if (key === FILE_KEYS.panel) openSnippets();
        else if (key === DISK_KEYS.panel) openDisks();
        else if (key === NODE_KEYS.panel) openNode();
        else if (key === METRIC_KEYS.panel) openHistory();
        else return false;
        return true;
      }
      if (focus === "disks") {
        if (global) return false;
        if (key === "g") pickGuest(guestKey);
        else if (key === "escape" || key === "backspace") { if (diskText) filterDisks(""); else if (diskFree) toggleFree(); else pickGuest(guestKey); }
        else if (key === "u") { notice = ""; disksStale = true; load(); }
        else if (key === "c" || key === "tab") pickServer(serverName);
        else if (key === JOB_KEYS.panel) openJobs();
        else if (key === HARDWARE_KEYS.images) openImages();
        else if (key === NETWORK_KEYS.panel) openNetwork();
        else if (key === STORAGE_KEYS.panel) openStores();
        else if (key === ACCESS_KEYS.panel) openAccess();
        else if (key === WALL_KEYS.panel) openWall();
        else if (key === CLUSTER_KEYS.panel) openCluster();
        else if (key === FILE_KEYS.panel) openSnippets();
        else if (key === NODE_KEYS.panel) openNode();
        else if (key === METRIC_KEYS.panel) openHistory();
        else if (key === GROUPS_KEYS.panel) openGroups();
        else if (["up", "down", "j", "k"].includes(key)) move(key === "up" || key === "k" ? -1 : 1);
        else if (!disksRead()) return false;
        else if (key === "left" || key === "right") showDiskTab(diskTab === "disks" ? "pools" : "disks");
        else if (key === DISK_KEYS.filter) openFilter();
        else if (key === DISK_KEYS.unused && diskTab === "disks") toggleFree();
        else if (key === DISK_KEYS.create) openPoolForm();
        else if (key === DISK_KEYS.init && diskRow()) beginDisk("diskInit");
        else if (key === DISK_KEYS.remove && diskRow()) beginDisk("diskWipe");
        else if (key === DISK_KEYS.remove && poolRow()) openPoolRemoval();
        else return false;
        return true;
      }
      if (focus === "files") {
        if (global) return false;
        if (key === "g") pickGuest(guestKey);
        else if (key === "escape" || key === "backspace") { if (snippetText) filterSnippets(""); else pickGuest(guestKey); }
        else if (key === "u") { notice = ""; snippetsStale = true; load(); }
        else if (key === "c" || key === "tab") pickServer(serverName);
        else if (key === JOB_KEYS.panel) openJobs();
        else if (key === HARDWARE_KEYS.images) openImages();
        else if (key === NETWORK_KEYS.panel) openNetwork();
        else if (key === STORAGE_KEYS.panel) openStores();
        else if (key === ACCESS_KEYS.panel) openAccess();
        else if (key === WALL_KEYS.panel) openWall();
        else if (key === CLUSTER_KEYS.panel) openCluster();
        else if (["up", "down", "j", "k"].includes(key)) move(key === "up" || key === "k" ? -1 : 1);
        else if (key === FILE_KEYS.filter && snippetsRead()) openFilter();
        else if (key === DISK_KEYS.panel) openDisks();
        else if (key === NODE_KEYS.panel) openNode();
        else if (key === METRIC_KEYS.panel) openHistory();
        else if (key === GROUPS_KEYS.panel) openGroups();
        else if (key === FILE_KEYS.create) openSnippetForm();
        else if (key === FILE_KEYS.edit && snippetRow()) openSnippetForm(snippetRow());
        else if (key === FILE_KEYS.remove && snippetRow()) beginSnippetRemoval();
        else return false;
        return true;
      }
      if (focus === "cluster" && joinData) {
        if (global) return false;
        if (key === "escape" || key === "backspace") closeJoin();
        else if (key === "u") { notice = ""; load(); }
        else if (["up", "down", "j", "k"].includes(key)) quorum.scrollBy(key === "up" || key === "k" ? -1 : 1);
        else return false;
        return true;
      }
      if (focus === "cluster") {
        if (global) return false;
        const item = clusterBroken() ? undefined : clusterRow();
        if (key === "g") pickGuest(guestKey);
        else if (key === "escape" || key === "backspace") { if (clusterText) filterCluster(""); else pickGuest(guestKey); }
        else if (key === "u") { notice = ""; load(); }
        else if (key === "c" || key === "tab") pickServer(serverName);
        else if (key === JOB_KEYS.panel) openJobs();
        else if (key === HARDWARE_KEYS.images) openImages();
        else if (key === NETWORK_KEYS.panel) openNetwork();
        else if (key === STORAGE_KEYS.panel) openStores();
        else if (key === ACCESS_KEYS.panel) openAccess();
        else if (key === WALL_KEYS.panel) openWall();
        else if (key === FILE_KEYS.panel) openSnippets();
        else if (key === DISK_KEYS.panel) openDisks();
        else if (key === NODE_KEYS.panel) openNode();
        else if (key === METRIC_KEYS.panel) openHistory();
        else if (key === GROUPS_KEYS.panel) openGroups();
        else if (key === "left" || key === "right") stepClusterTab(key === "left" ? -1 : 1);
        else if (["up", "down", "j", "k"].includes(key)) move(key === "up" || key === "k" ? -1 : 1);
        else if (key === CLUSTER_KEYS.filter && clusterRead()) openFilter();
        else if (key === CLUSTER_KEYS.create) openNewCluster();
        else if (key === CLUSTER_KEYS.join) openJoin();
        else if (!item) return false;
        else if (key === CLUSTER_KEYS.edit) editCluster();
        else if (key === CLUSTER_KEYS.migrate) moveMachine("haMigrate");
        else if (key === CLUSTER_KEYS.relocate) moveMachine("haRelocate");
        else if (key === CLUSTER_KEYS.remove) beginClusterRemoval();
        else return false;
        return true;
      }
      if (key === "a") openDialog();
      else if (key === "u") { notice = ""; backupsStale = imagesStale = true; load(); readInfo(); }
      else if (!views?.length) return false;
      else if (key === PROVISION_KEYS.create && (focus === "guests" || focus === "servers")) openKindForm();
      else if (key === LIFECYCLE_KEYS.panel || (key === "tab" && focus === "guests" && guest())) pickSnapshot(snapName);
      else if (key === BACKUP_KEYS.panel || (key === "tab" && focus === "snapshots")) pickBackup(backupPick);
      else if (key === JOB_KEYS.panel || (key === "tab" && focus === "backups")) openJobs();
      else if (key === HARDWARE_KEYS.images) openImages();
      else if (key === NETWORK_KEYS.panel) openNetwork();
      else if (key === STORAGE_KEYS.panel) openStores();
      else if (key === ACCESS_KEYS.panel) openAccess();
      else if (key === WALL_KEYS.panel) openWall();
      else if (key === CLUSTER_KEYS.panel) openCluster();
      else if (key === FILE_KEYS.panel) openSnippets();
      else if (key === DISK_KEYS.panel) openDisks();
      else if (key === NODE_KEYS.panel) openNode();
      else if (key === METRIC_KEYS.panel) openHistory();
      else if (key === GROUPS_KEYS.panel) openGroups();
      else if (key === "escape" && focus === "images" && imageType) filterImages(undefined);
      else if (key === CONSOLE_KEY && focus === "servers") openShell();
      else if (key === "c" || (key === "tab" && focus !== "servers")) pickServer(serverName);
      else if (key === "g" || key === "tab" || ((focus === "snapshots" || focus === "backups" || ofServer()) && (key === "escape" || key === "backspace"))) pickGuest(guestKey);
      else if (key === BACKUP_KEYS.create && focus === "backups") openBackupForm();
      else if (key === JOB_KEYS.create && focus === "jobs") openJobForm();
      else if (key === HARDWARE_KEYS.download && focus === "images") openDownloadForm();
      else if (key === LIFECYCLE_KEYS.create && focus !== "servers") openSnapshotForm();
      else if (["up", "down", "j", "k"].includes(key)) move(key === "up" || key === "k" ? -1 : 1);
      else if (focus === "images") {
        if (key === FILE_KEYS.upload) openUploadForm();
        else if (key === FILE_KEYS.type) stepImageType();
        else if (key === FILE_KEYS.template && image()?.kind === "disk") openTemplateForm();
        else if (key === HARDWARE_KEYS.remove && image()) beginImageRemoval();
        else return false;
      }
      // The guests are not on the screen: their filters would change without a sign.
      else if (focus === "jobs") {
        const item = schedule();
        if (!item) return false;
        if (key === JOB_KEYS.edit) openJobForm(item);
        else if (key === JOB_KEYS.run) beginJobRun();
        else if (key === JOB_KEYS.toggle) beginJobSwitch();
        else if (key === JOB_KEYS.remove) beginJobRemoval();
        else return false;
      }
      else if (key === "/") openFilter();
      else if (key === "f") { filters.type = cycle(GUEST_TYPES, filters.type); notice = ""; filtered(); }
      else if (key === "e") { filters.status = cycle(GUEST_STATUSES, filters.status); notice = ""; filtered(); }
      else if (key === "escape" && (filters.text || filters.type || filters.status)) {
        filters.text = "";
        filters.type = filters.status = undefined;
        filtered();
      } else if (focus === "guests" && key === "escape" && markedKeys.size) {
        clearMarked();
      } else if (focus === "servers") {
        const view = server();
        if (view && key === "i") { openEditDialog(); return true; }
        if (!view || (key !== "t" && key !== "x")) return false;
        begin({ kind: key === "t" ? "test" : "remove", name: view.connection.name });
      } else if (focus === "snapshots") {
        if (key === LIFECYCLE_KEYS.rollback) beginSnapshot("rollback");
        else if (key === LIFECYCLE_KEYS.remove) beginSnapshot("remove");
        else return false;
      } else if (focus === "backups") {
        if (key === BACKUP_KEYS.edit) openEditForm();
        else if (key === BACKUP_KEYS.restore) openRestoreForm();
        else if (key === BACKUP_KEYS.remove) beginBackupRemoval();
        else return false;
      } else {
        const row = guest();
        if (key === "space" || key === " ") { toggleMark(); return true; }
        if (key === GROUPS_KEYS.selectAll) { toggleSelectAll(); return true; }
        if (key === GROUPS_KEYS.tag) { openGuestTagForm(); return true; }
        if (markedKeys.size) {
          const bulk = (["start", "shutdown", "stop", "reboot", "suspend"] as const).find((id) => GROUPS_KEYS[id] === key);
          if (bulk) { beginMarkedBulk(bulk); return true; }
        }
        if (key === BACKUP_KEYS.migrate) { openMigrateForm(); return true; }
        if (key === PROVISION_KEYS.settings) { openSettingsForm(); return true; }
        if (key === PROVISION_KEYS.resize) { openResizeForm(); return true; }
        if (key === MEDIA_KEYS.media) { openMediaForm(); return true; }
        if (key === MEDIA_KEYS.boot) { openBootForm(); return true; }
        if (key === CLOUD_KEY) { openCloud(); return true; }
        if (key === CONSOLE_KEY) { openConsole(); return true; }
        if (key === HARDWARE_KEYS.disks || key === HARDWARE_KEYS.nics) { openHardware(key === HARDWARE_KEYS.disks ? "disks" : "nics"); return true; }
        if (row && row.status !== "unknown" && (key === LIFECYCLE_KEYS.clone || key === LIFECYCLE_KEYS.erase)) {
          if (key === LIFECYCLE_KEYS.clone) openCloneForm(); else begin({ kind: "erase", row, purge: false });
          return true;
        }
        const action = row && guestActions(row).find((id) => ACTION_KEYS[id] === key);
        if (!action) return false;
        begin({ kind: "guest", action, row });
      }
      return true;
    },
  };
}
