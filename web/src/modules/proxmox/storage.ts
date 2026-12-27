/**
 * Rules of the defined storages that need no screen (spec 0100): the fields
 * and the contents of each type, what the form accepts, the requests and the
 * pieces of text. As in `network.ts`, they mirror the command, which has the
 * last word. A password is never part of an operation: it goes by the two
 * routes of the storages, and the command that is shown takes it from stdin.
 */
import { addWebMessages } from "../../i18n/web-messages.ts";
import type { OperationRequest, OperationView, ProxmoxNewStorage, ProxmoxStorageDefinition, ProxmoxStorageDetail, ProxmoxStorageField } from "../../lib/types.ts";
import type { Translate } from "./network.ts";
import { storageMessages } from "./storage-messages.ts";

addWebMessages(storageMessages);

export type StorageKind = Exclude<ProxmoxStorageDefinition["type"], "other">;
export type StorageErrors = Record<string, { key: string; values?: Record<string, string> }>;

interface Rules {
  /** Asked on the creation and never changed after it. */
  fixed: readonly ProxmoxStorageField[];
  optional: readonly ProxmoxStorageField[];
  contents: readonly string[];
  defaults: readonly string[];
}

const DISKS = ["images", "rootdir"];
const FILES = [...DISKS, "iso", "vztmpl", "backup", "snippets", "import"];
/** In the order of the fields in the form. */
export const TYPES: Record<StorageKind, Rules> = {
  dir: { fixed: ["path"], optional: ["pruneBackups"], contents: [...FILES, "none"], defaults: DISKS },
  nfs: { fixed: ["server", "export"], optional: ["mountOptions", "pruneBackups"], contents: FILES, defaults: ["images"] },
  cifs: { fixed: ["server", "share"], optional: ["username", "domain", "smbVersion", "mountOptions", "pruneBackups"], contents: FILES, defaults: ["images"] },
  pbs: { fixed: ["server", "datastore"], optional: ["username", "namespace", "fingerprint", "pruneBackups"], contents: ["backup", "none"], defaults: ["backup"] },
  lvm: { fixed: ["vgname"], optional: [], contents: DISKS, defaults: ["images"] },
  lvmthin: { fixed: ["vgname", "thinpool"], optional: [], contents: DISKS, defaults: DISKS },
  zfspool: { fixed: ["pool"], optional: [], contents: DISKS, defaults: DISKS },
};
export const KINDS = Object.keys(TYPES) as StorageKind[];
/** Types whose screen says what has to be ready on the node. */
export const NOTED: readonly string[] = ["dir", "lvm", "lvmthin", "zfspool"];
export const SMB_VERSIONS = ["default", "2.0", "2.1", "3", "3.0", "3.11"] as const;

export const takesPassword = (type: string) => type === "cifs" || type === "pbs";
/** Address of a storage in the page: names repeat between servers. */
export const storageId = (connection: string, row: Pick<ProxmoxStorageDefinition, "name">) => `${connection}/${row.name}`;

/* ---------------------------------------------------------------- Reading */

export const typeText = (row: Pick<ProxmoxStorageDefinition, "type" | "rawType">, t: Translate) => (row.type === "other" ? row.rawType : t(`pve.sg.type.${row.type}`));
const CONTENTS = [...FILES, "none"];
export const contentName = (content: string, t: Translate) => (CONTENTS.includes(content) ? t(`pve.sg.c.${content}`) : content);
export const contentsText = (contents: readonly string[], t: Translate) => contents.map((content) => contentName(content, t)).join(", ");
export const nodesText = (nodes: readonly string[] | null, t: Translate) => nodes?.join(", ") ?? t("pve.sg.every");
export const inactiveNodes = (row: ProxmoxStorageDefinition) => (row.enabled ? row.usage.filter((use) => !use.active).map((use) => use.node) : []);

/** Use of all the nodes together: a shared storage is the same space on each of them, so it counts once. */
export function summedUse(row: ProxmoxStorageDefinition): { used: number; total: number } | undefined {
  const measured = row.usage.flatMap(({ active, used, total }) => (active && used !== null && total ? [{ used, total }] : []));
  if (!measured.length) return undefined;
  return row.shared ? measured[0] : measured.reduce((sum, use) => ({ used: sum.used + use.used, total: sum.total + use.total }));
}

/** Why a storage is not removed here; undefined when it can be. */
export const removeBlock = (row: ProxmoxStorageDefinition): "system" | "other" | undefined => (row.system ? "system" : row.type === "other" || !row.editable ? "other" : undefined);

/** What a storage holds, over every node. */
export function heldCounts({ nodes }: ProxmoxStorageDetail["usedBy"]) {
  const sum = (field: "disks" | "images" | "backups" | "snippets") => nodes.reduce((total, node) => total + node[field], 0);
  return { disks: sum("disks"), images: sum("images"), backups: sum("backups"), snippets: sum("snippets") };
}

/* ------------------------------------------------------------------- Form */

export interface StorageValues {
  name: string;
  type: StorageKind;
  fields: Partial<Record<ProxmoxStorageField, string>>;
  contents: string[];
  /** Every node; when off, the ones in `nodes`. */
  everyNode: boolean;
  nodes: string[];
  enabled: boolean;
  /** Leaves the state as the form is sent. */
  password: string;
}

export const newStorage = (type: StorageKind = "dir"): StorageValues => ({ name: "", type, fields: {}, contents: [...TYPES[type].defaults], everyNode: true, nodes: [], enabled: true, password: "" });

export function storageValues(row: ProxmoxStorageDefinition): StorageValues {
  const type = row.type as StorageKind;
  const fields = Object.fromEntries([...TYPES[type].fixed, ...TYPES[type].optional].map((field) => [field, row.fields[field] ?? (field === "smbVersion" ? "default" : "")]));
  return { name: row.name, type, fields, contents: row.content, everyNode: row.nodes === null, nodes: row.nodes ?? [], enabled: row.enabled, password: "" };
}

/** A content turned on or off: `none` means nothing else. */
export function withContent(contents: readonly string[], content: string, on: boolean): string[] {
  if (!on) return contents.filter((entry) => entry !== content);
  return content === "none" ? ["none"] : [...contents.filter((entry) => entry !== "none"), content];
}

/** The optional fields the form shows: the retention only counts where backups are kept. */
export const shownFields = (values: StorageValues) => TYPES[values.type].optional.filter((field) => field !== "pruneBackups" || values.contents.includes("backup") || Boolean(values.fields.pruneBackups));

const IPV6 = /^[0-9a-f:.]*:[0-9a-f:.]*$/i;
const HOST = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i;
const LVM = /^[a-z0-9][\w.-]*[a-z0-9]$/i;
const RULES: Partial<Record<ProxmoxStorageField, [pattern: RegExp, key: string]>> = {
  path: [/^\/[-/\w.@]+$/, "path"],
  export: [/^\/[^;()\s]*$/, "export"],
  datastore: [/^[A-Za-z0-9_][\w.-]*$/, "word"],
  namespace: [/^[A-Za-z0-9_][\w.-]*(?:\/[A-Za-z0-9_][\w.-]*){0,7}$/, "namespace"],
  fingerprint: [/^(?:[A-F0-9]{2}:){31}[A-F0-9]{2}$/i, "fingerprint"],
  mountOptions: [/^\S+$/, "mountOptions"],
  vgname: [LVM, "word"],
  thinpool: [LVM, "word"],
  pool: [/^[A-Za-z][\w.:-]*(?:\/[\w.:-]+)*$/, "pool"],
  pruneBackups: [/^keep-(?:all=[01]|(?:(?:last|hourly|daily|weekly|monthly|yearly)=\d{1,9})(?:,\s*keep-(?:last|hourly|daily|weekly|monthly|yearly)=\d{1,9})*)$/, "pruneBackups"],
};

/** The mount options are stored with the operation, so a password in them never leaves the form; the pairs are the ones the service refuses. */
const SECRET = /\bpass(?:word|wd)?\d?["']?\s*[=:]|(?:encryption-key|keyring|master-pubkey)["']?\s*[=:]|\buser(?:name)?=[^,%\s]*%/i;

function fieldError(type: StorageKind, field: ProxmoxStorageField, value: string): string | undefined {
  if (field === "mountOptions" && SECRET.test(value)) return "mountSecret";
  const rule = RULES[field];
  if (rule && !rule[0].test(value)) return rule[1];
  if (field === "server" && !HOST.test(value) && !IPV6.test(value)) return "server";
  if (field === "username" && type === "pbs" && !/^[^\s:/@]+@[A-Za-z][\w.-]*(?:![\w.-]+)?$/.test(value)) return "username";
  return field === "domain" && value.length > 256 ? "long" : undefined;
}

const textOf = (values: StorageValues, field: ProxmoxStorageField) => (values.fields[field] ?? "").trim();

/** What is wrong in the form, by field; with `row`, only in what changed. */
export function validateStorage(values: StorageValues, taken: readonly string[], row?: ProxmoxStorageDefinition): StorageErrors {
  const errors: StorageErrors = {};
  const set = (field: string, key: string, given?: Record<string, string>) => (errors[field] = { key: `pve.sg.e.${key}`, values: given });
  const { type, password } = values;
  const before = row && storageValues(row);
  if (!row) {
    const name = values.name.trim();
    if (!/^[a-z][\w.-]*[a-z0-9]$/i.test(name)) set("name", "name");
    else if (taken.includes(name)) set("name", "exists", { name });
    for (const field of TYPES[type].fixed) if (!textOf(values, field)) set(field, "empty");
  }
  for (const field of [...(row ? [] : TYPES[type].fixed), ...shownFields(values)]) {
    const value = textOf(values, field);
    const wrong = value && value !== before?.fields[field] ? fieldError(type, field, value) : undefined;
    if (wrong) set(field, wrong);
  }
  const username = textOf(values, "username");
  if (before?.fields.username && !username) set("username", "usernameKept");
  if (type === "cifs" && password && !username) set("username", "usernameForPassword");
  if (!row && type === "cifs" && username && !password) set("password", "passwordForUser");
  if (!row && type === "pbs" && !password) set("password", "password");
  if (!values.contents.length) set("content", "contents");
  if (!values.everyNode && !values.nodes.length) set("nodes", "nodes");
  return errors;
}

/* ---------------------------------------------------------------- Requests */

const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((entry) => b.includes(entry));
const optionName = (field: ProxmoxStorageField) => field.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
const request = (action: string, connection: string, name: string, options: Record<string, string | true>): OperationRequest => ({ command: ["proxmox", "storage", action], args: [name], options: { connection, ...options }, fixed: ["--yes"] });

/** The request as it is shown: with a password, the command takes it from stdin and the value is nowhere. */
export const shownRequest = (ask: OperationRequest, password: boolean): OperationRequest => (password ? { ...ask, secret: () => undefined } : ask);

/** Body of a new storage, without its password. */
export function storageBody(values: StorageValues): ProxmoxNewStorage {
  const fields = [...TYPES[values.type].fixed, ...shownFields(values)].flatMap((field) => {
    const value = textOf(values, field);
    return value && !(field === "smbVersion" && value === "default") ? [[field, value]] : [];
  });
  return { name: values.name.trim(), type: values.type, content: values.contents, ...Object.fromEntries(fields), ...(values.everyNode ? {} : { nodes: values.nodes }), ...(values.enabled ? {} : { enabled: false }) };
}

/** The command that does the same as the body. */
export function storageCreateRequest(connection: string, { name, type, content = [], nodes, enabled = true, password: _password, dry_run: _dry, ...fields }: ProxmoxNewStorage): OperationRequest {
  const own = Object.entries(fields).map(([field, value]) => [optionName(field as ProxmoxStorageField), value] as const);
  return request("create", connection, name, { type, ...Object.fromEntries(own), content: content.join(","), ...(nodes ? { nodes: nodes.join(",") } : {}), ...(enabled ? {} : { disable: true as const }) });
}

/** The change with only what is different, or undefined; an emptied field goes empty, which takes the value out. */
export function storageSetRequest(connection: string, row: ProxmoxStorageDefinition, values: StorageValues): OperationRequest | undefined {
  const before = storageValues(row);
  const options: Record<string, string | true> = {};
  for (const field of TYPES[values.type].optional) if (textOf(values, field) !== before.fields[field]) options[optionName(field)] = textOf(values, field);
  if (!sameSet(values.contents, before.contents)) options.content = values.contents.join(",");
  if (values.everyNode !== before.everyNode || (!values.everyNode && !sameSet(values.nodes, before.nodes))) options.nodes = values.everyNode ? "" : values.nodes.join(",");
  if (values.enabled !== before.enabled) options[values.enabled ? "enable" : "disable"] = true;
  return Object.keys(options).length ? request("set", connection, row.name, options) : undefined;
}

export const storageSecretRequest = (connection: string, name: string): OperationRequest => request("set", connection, name, {});
export const storageRemoveRequest = (connection: string, name: string): OperationRequest => request("remove", connection, name, {});

/* -------------------------------------------------------- Plan and outcome */

/** The plan of a change or of a removal, in the fields the dialog reads. */
export interface StoragePlan {
  changes?: Array<{ field: string; current: string | null; next: string | null }>;
  needsForce?: boolean;
  warning?: string | null;
  storage?: ProxmoxStorageDetail;
}

export const storagePlan = (view: OperationView | undefined): StoragePlan | undefined => (view?.plan?.data as { plan?: StoragePlan } | null | undefined)?.plan;

/** Label of a field the plan names. */
export function fieldText(field: string, t: Translate): string {
  if (field === "content") return t("pve.sg.contents");
  if (field === "nodes") return t("pve.sg.nodes");
  if (field === "enabled") return t("pve.sg.state");
  return t(`pve.sg.f.${field}`);
}

export function fieldValue(field: string, value: string | null | undefined, t: Translate): string {
  if (!value) return t("pve.sg.none");
  if (field === "content") return contentsText(value.split(/,\s*/), t);
  if (field === "nodes") return value === "every node" ? t("pve.sg.every") : value;
  if (field === "enabled") return t(value === "yes" ? "pve.sg.on" : "pve.sg.off");
  return field === "smbVersion" && value === "default" ? t("pve.sg.auto") : value;
}

/** `vm 100 (web), lxc 101 (banco)` as the names the page uses. */
export const guestsIn = (text: string): string[] => [...text.matchAll(/(?:vm|lxc) (\d+) \(([^)]*)\)/g)].map(([, id, name]) => (name && name !== "no name" ? `${name} (${id})` : id!));

const COUNTED: Record<string, string> = { "VM disk": "images", "container disk": "rootdir", ISO: "iso", "container template": "vztmpl", backup: "backup", snippet: "snippets", "import image": "import" };

/** The sentences of the warning of a change, in the language of the page; one it does not know is shown as it came. */
export function warningLines(warning: string | null | undefined, t: Translate): string[] {
  const found: string[] = [];
  const say = (key: string, values?: Record<string, string>) => {
    found.push(t(`pve.sg.${key}`, values));
    return "";
  };
  const rest = (warning ?? "")
    .replace(/Machines that are on have disks in \S+: (.+?\))\. Without it they do not start again, and are not backed up, migrated or given snapshots\./, (_, guests: string) => say("w.running", { names: guestsIn(guests).join(", ") }))
    .replace(/These do not start without it: (.+?\))\./, (_, guests: string) => say("w.stopped", { names: guestsIn(guests).join(", ") }))
    .replace(/The configuration of ([\d, ]+) could not be read, and may use it too\./, (_, ids: string) => say("unreadGuests", { ids }))
    .replace(/The backup jobs that save to it fail while it is off: (.+?)\.(?= |$)/, (_, ids: string) => say("w.jobs", { ids }))
    .replace(/(\d+ (?:(?!\. ).)+?) in \S+ will no longer appear in Proxmox; the data stays where it is\./, (_, items: string) =>
      say("hides", { items: [...items.matchAll(/(\d+) (VM disk|container disk|ISO|container template|backup|snippet|import image)/g)].map(([, count, name]) => `${contentName(COUNTED[name!]!, t)}: ${count}`).join(", ") }),
    )
    .replace(/What \S+ has could not be read on (.+?)\.(?= |$)/, (_, names: string) => say("unreadNodes", { names }))
    .replace("The saved password stays, and goes with the new user: give the one of that user if it is another.", () => say("w.savedPassword"))
    .replace(/\s+/g, " ")
    .trim();
  return rest ? [...found, rest] : found;
}

/** What a removal takes from the sight of Proxmox and who loses its place, from what the plan read. */
export function removalLines({ usedBy, hasEncryptionKey }: ProxmoxStorageDetail, t: Translate): string[] {
  const { disks, images, backups, snippets } = heldCounts(usedBy);
  const items = ([["pve.sg.images", images], ["pve.sg.c.backup", backups], ["pve.sg.c.snippets", snippets]] as const).filter(([, count]) => count > 0).map(([key, count]) => `${t(key)}: ${count}`);
  return [
    ...(items.length ? [t("pve.sg.hides", { items: items.join(", ") })] : []),
    ...(disks ? [t("pve.sg.leftDisks", { n: disks })] : []),
    ...(usedBy.nodesNotRead.length ? [t("pve.sg.unreadNodes", { names: usedBy.nodesNotRead.join(", ") })] : []),
    ...(usedBy.jobs?.length ? [t("pve.sg.loseJobs", { ids: usedBy.jobs.map((job) => job.id).join(", ") })] : []),
    ...(usedBy.jobs === null ? [t("pve.sg.loseJobsUnread")] : []),
    ...(hasEncryptionKey ? [t("pve.sg.loseKey")] : []),
  ];
}

/** Machines that keep the storage from being removed, or the ones that could not be read. */
export function removalRefusal(message: string): { guests?: string[]; unread?: string } | undefined {
  if (/these machines have disks in it/.test(message)) return { guests: guestsIn(message) };
  const unread = /the configuration of ([\d, ]+) could not be read/.exec(message);
  return unread ? { unread: unread[1]! } : undefined;
}
