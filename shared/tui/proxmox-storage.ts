/**
 * Defined storages in the Proxmox screen (spec 0100, FR-006): the changes of a
 * definition, the command each one runs, the words of the plan and of the
 * result, and the fields of the forms with the rules checked before the plan.
 *
 * As in `proxmox-network.ts`, the command (`shared/proxmox/storage.ts`) checks
 * everything again: the rules here, which are its own, only keep the form open
 * on the field that has to change. A password is never part of a job, of its
 * request or of the values of a form: the screen hands it to the input of the
 * command and forgets it. Nothing here draws.
 */
import type { Options } from "../core/cli/registry.ts";
import { EDITABLE_STORAGE_TYPES, SMB_VERSIONS, STORAGE_CONTENTS, STORAGE_TYPES, storageRules, takesPassword, validStorageField, validStorageName, type EditableStorageType, type StorageDefinition, type StorageDetail, type StorageFields, type StorageType, type StorageUse } from "../proxmox/storage.ts";
import { hasText, tr, type TextKey } from "./i18n.ts";
import { problem, type Line } from "./proxmox-create.ts";
import type { CommandRequest, Failure, StateLook } from "./proxmox-data.ts";
import type { FormField, FormProblem, FormValues } from "./proxmox-form.ts";
import { guestNames, retentionWords } from "./proxmox-jobs.ts";
import { yesNo } from "./proxmox-lifecycle.ts";
import { clean, type Tone } from "./virtual-details.ts";

/** A change of a definition. `password` only says that one goes along. */
export type StorageJob = { connection: string; name: string } & (
  | { kind: "storeCreate" | "storeSet"; options: Options; password: boolean }
  | { kind: "storeRemove" }
);

/** Keys of the panel. `panel` opens it from anywhere in the screen; `u` stays with the use per node. The others act inside it. */
export const STORAGE_KEYS = { panel: "=", create: "n", edit: "i", remove: "d", type: "f" } as const;

const KINDS: Record<StorageJob["kind"], { key: string; action: string }> = {
  storeCreate: { key: STORAGE_KEYS.create, action: "create" },
  storeSet: { key: STORAGE_KEYS.edit, action: "set" },
  storeRemove: { key: STORAGE_KEYS.remove, action: "remove" },
};

export const isStorageJob = (job: { kind: string }): job is StorageJob => job.kind in KINDS;
export const storageKeyOf = (job: StorageJob): string => KINDS[job.kind].key;
export const storageTitle = (job: StorageJob): string => tr(`px.a.${job.kind}`);

/** What the screen reads of the plan of any of the three. */
export interface StoragePlanData {
  type?: EditableStorageType;
  content?: string[];
  contentDefault?: boolean;
  nodes?: string[] | null;
  enabled?: boolean;
  fields?: StorageFields;
  changes?: Array<{ field: string; current: string | null; next: string | null }>;
  needsForce?: boolean;
  password?: "set" | "changed" | null;
  warning?: string | null;
}

/** Name to type before a change that leaves running machines without their disks. */
export const storageTyped = (job: StorageJob, plan: StoragePlanData | undefined): string | undefined => (job.kind === "storeSet" && plan?.needsForce ? job.name : undefined);

/** The command of the change; with the plan on the screen, also the permission that the typed name gives. */
export function storageRequest(job: StorageJob, plan?: StoragePlanData): CommandRequest {
  return {
    path: ["storage", KINDS[job.kind].action], args: [job.name],
    options: {
      connection: job.connection, ...("options" in job ? job.options : {}), ...("password" in job && job.password ? { "password-stdin": true } : {}),
      ...(storageTyped(job, plan) === undefined ? {} : { force: true }), yes: true,
    },
  };
}

/** `vm 100 (web), lxc 101 (db)`, as the command writes it, in the form of the screen. */
const guestsIn = (text: string) => [...text.matchAll(/(?:vm|lxc) (\d+) \(([^)]*)\)/g)].map(([, id, name]) => (name && name !== "no name" ? `${clean(name)} (${id})` : id!)).join(", ");

/** The command says these in English. */
export function storageFailure(failure: Failure, name = ""): Failure {
  const refused = (key: TextKey, values: Record<string, string> = {}): Failure => ({ kind: "storage-refused", message: tr(key, { name: clean(name), ...values }) });
  const { kind, message } = failure;
  if (/showed no storage/.test(message)) return { ...failure, kind: "storage-none" };
  if (kind === "forbidden") return { ...failure, kind: "forbidden-storage" };
  if (kind === "exists") return refused("px.e.sgExists");
  if (/these machines have disks in it/.test(message)) return refused("px.sg.refusedDisks", { names: guestsIn(message) });
  const unread = message.match(/not removed: the configuration of ([\d, ]+) could not be read/)?.[1];
  return unread === undefined ? failure : refused("px.sg.refusedUnread", { ids: unread });
}

/* ----------------------------------------------------------------- Texts */

export const typeWord = (type: StorageType): string => tr(`px.sg.type.${type}`);
const typeText = (row: Pick<StorageDefinition, "type" | "rawType">) => (row.type === "other" ? clean(row.rawType) : typeWord(row.type));
const contentWord = (content: string) => (hasText(`px.sg.c.${content}`) ? tr(`px.sg.c.${content}` as TextKey) : clean(content));
/** In the order of the form, whatever the one of Proxmox is. */
const contentsText = (contents: readonly string[]) => {
  const place = (content: string) => (STORAGE_CONTENTS as readonly string[]).indexOf(content);
  return [...contents].sort((a, b) => place(a) - place(b)).map(contentWord).join(", ") || tr("px.jb.unset");
};
const nodesText = (nodes: readonly string[] | null) => nodes?.map(clean).join(", ") ?? tr("px.sg.every");

/** On, off or, when some node does not reach it, on how many. */
export function storageState({ enabled, usage }: StorageDefinition): StateLook {
  if (!enabled) return { symbol: "○", word: tr("px.jb.off"), tone: "dim" };
  const inactive = usage.filter((use) => !use.active).length;
  if (inactive && inactive === usage.length) return { symbol: "✗", word: tr("px.sg.inactive"), tone: "error" };
  if (inactive) return { symbol: "!", word: tr("px.sg.inactiveSome", { n: inactive, m: usage.length }), tone: "warn" };
  return { symbol: "●", word: tr("px.jb.on"), tone: "ok" };
}

/** Use of all the nodes together: a shared storage is the same space on each of them, so it counts once. */
export function storageUse({ shared, usage }: StorageDefinition): { used: number; total: number } | undefined {
  const measured = usage.flatMap(({ active, used, total }) => (active && used !== null && total ? [{ used, total }] : []));
  if (!measured.length) return undefined;
  return shared ? measured[0] : measured.reduce((sum, use) => ({ used: sum.used + use.used, total: sum.total + use.total }));
}

export const storageParts = (row: StorageDefinition): string[] => [typeText(row), contentsText(row.content)];

/** Marks of a row, each one with a symbol and a word. */
export const storageMarks = (row: StorageDefinition): Array<{ text: string; tone: Tone }> => [
  ...(row.system ? [{ text: tr("px.sg.system"), tone: undefined }] : []),
  ...(row.shared ? [{ text: tr("px.sg.shared"), tone: "dim" as const }] : []),
  ...(row.editable ? [] : [{ text: tr("px.sg.readOnly"), tone: "dim" as const }]),
];

const FIXED_LABELS: Record<string, TextKey> = { content: "px.sg.contents", nodes: "px.d.nodes", enabled: "px.d.state" };
/** Label of a field in the narrow column of the detail; the form has the whole name. */
const labelOf = (field: string): TextKey => FIXED_LABELS[field] ?? (hasText(`px.sg.d.${field}`) ? `px.sg.d.${field}` as TextKey : `px.sg.f.${field}` as TextKey);

/** How a value reads, with the names the plans use. */
function valueText(field: string, value: string | null | undefined): string {
  if (!value) return tr("px.jb.unset");
  if (field === "content") return contentsText(value.split(/,\s*/));
  if (field === "nodes") return value === "every node" ? tr("px.sg.every") : clean(value);
  if (field === "enabled") return tr(value === "yes" ? "px.jb.on" : "px.jb.off");
  if (field === "pruneBackups") return retentionWords(value);
  return field === "smbVersion" && value === "default" ? tr("px.sg.auto") : clean(value);
}

const fieldLines = (fields: StorageFields): Line[] => Object.entries(fields).flatMap(([field, value]) => (value ? [{ label: labelOf(field), value: valueText(field, value) }] : []));

/** The definition of a storage, only with what it has. Of a password, just whether there is one. */
export const definitionLines = (row: StorageDefinition): Line[] => [
  { label: "px.d.type", value: typeText(row) },
  ...fieldLines(row.fields),
  { label: "px.sg.contents", value: contentsText(row.content) },
  { label: "px.d.nodes", value: nodesText(row.nodes) },
  ...(takesPassword(row.type) ? [{ label: "px.sg.access" as const, value: tr(row.hasPassword ? "px.sg.passwordSet" : "px.sg.passwordNone"), ...(row.hasPassword ? {} : { tone: "dim" as const }) }] : []),
  ...(row.type === "pbs" || row.hasEncryptionKey ? [{ label: "px.sg.key" as const, value: tr(row.hasEncryptionKey ? "px.sg.keySet" : "px.sg.keyNone"), ...(row.hasEncryptionKey ? {} : { tone: "dim" as const }) }] : []),
];

/** What a storage holds, over every node. */
function heldText({ nodes }: StorageUse): string {
  const counts = (["disks", "images", "backups", "snippets"] as const).map((field) => [field, nodes.reduce((sum, node) => sum + node[field], 0)] as const);
  return counts.filter(([, count]) => count > 0).map(([field, count]) => `${tr(`px.sg.n.${field}`)}: ${count}`).join(", ");
}

/** Who uses a storage and what is in it. */
export function storageUseLines(use: StorageUse): Line[] {
  const held = heldText(use);
  const lines: Line[] = [
    ...(use.guests.length ? [{ label: "px.jb.machines" as const, value: guestNames(use.guests) }] : []),
    ...(use.jobs?.length ? [{ label: "px.jb.title" as const, value: use.jobs.map((job) => clean(job.id)).join(", ") }] : []),
    ...(held ? [{ label: "px.sg.held" as const, value: held }] : []),
    ...(use.jobs === null ? [{ label: "px.jb.title" as const, value: tr("px.sg.jobsUnread"), tone: "warn" as const }] : []),
    ...(use.guestsNotRead.length || use.nodesNotRead.length ? [{ label: "px.nt.unread" as const, value: [...use.nodesNotRead.map(clean), ...use.guestsNotRead].join(", "), tone: "warn" as const }] : []),
  ];
  return lines.length ? lines : [{ label: "px.nt.usedBy", value: tr("px.nt.unused"), tone: "dim" }];
}

/** Why a storage is not removed here; undefined when it is. */
export const storageRemovalRefusal = (row: StorageDefinition): string | undefined => (!row.editable ? tr("px.sg.why.other") : row.system ? tr("px.sg.why.system") : undefined);
/** Why a storage is not changed here. */
export const storageChangeRefusal = (row: StorageDefinition): string | undefined => (row.editable ? undefined : tr("px.sg.why.other"));

/** Name of each content in the warnings of the command. */
const COUNTED: Record<string, string> = { "VM disk": "images", "container disk": "rootdir", ISO: "iso", "container template": "vztmpl", backup: "backup", snippet: "snippets", "import image": "import" };

/** The sentences of the warning of a change, in the language of the screen; one that is not known here is shown as it came. */
function changeWarnings(warning: string | null | undefined): string[] {
  const found: string[] = [];
  const say = (key: TextKey, values: Record<string, string> = {}) => { found.push(tr(key, values)); return ""; };
  const rest = clean(warning ?? "")
    .replace(/Machines that are on have disks in \S+: (.+?\))\. Without it they do not start again, and are not backed up, migrated or given snapshots\./, (_, guests: string) => say("px.sg.w.running", { names: guestsIn(guests) }))
    .replace(/These do not start without it: (.+?\))\./, (_, guests: string) => say("px.sg.w.stopped", { names: guestsIn(guests) }))
    .replace(/The configuration of ([\d, ]+) could not be read, and may use it too\./, (_, ids: string) => say("px.sg.w.unreadGuests", { ids }))
    .replace(/The backup jobs that save to it fail while it is off: (.+?)\.(?= |$)/, (_, ids: string) => say("px.sg.w.jobs", { ids }))
    .replace(/(\d+ (?:(?!\. ).)+?) in \S+ will no longer appear in Proxmox; the data stays where it is\./, (_, items: string) =>
      say("px.sg.w.hides", { items: [...items.matchAll(/(\d+) (VM disk|container disk|ISO|container template|backup|snippet|import image)/g)].map(([, count, name]) => `${contentWord(COUNTED[name!]!)}: ${count}`).join(", ") }))
    .replace(/What \S+ has could not be read on (.+?)\.(?= |$)/, (_, names: string) => say("px.sg.unreadNodes", { names }))
    .replace("The saved password stays, and goes with the new user: give the one of that user if it is another.", () => say("px.sg.w.savedPassword"))
    .replace(/\s+/g, " ").trim();
  return rest ? [...found, rest] : found;
}

/** What a removal takes from the sight of Proxmox and who is left without a destination. */
function removalWarnings({ usedBy, hasEncryptionKey }: StorageDetail): string[] {
  const { nodes, nodesNotRead, jobs } = usedBy;
  const disks = nodes.reduce((sum, node) => sum + node.disks, 0);
  const held = heldText({ ...usedBy, nodes: nodes.map((node) => ({ ...node, disks: 0 })) });
  return [
    ...(held ? [tr("px.sg.hides", { items: held })] : []),
    ...(disks ? [tr("px.sg.leftDisks", { n: disks })] : []),
    ...(nodesNotRead.length ? [tr("px.sg.unreadNodes", { names: nodesNotRead.map(clean).join(", ") })] : []),
    ...(jobs?.length ? [tr("px.sg.loseJobs", { ids: jobs.map((job) => clean(job.id)).join(", ") })] : []),
    ...(jobs === null ? [tr("px.sg.loseJobsUnread")] : []),
    ...(hasEncryptionKey ? [tr("px.sg.loseKey")] : []),
  ];
}

/** What the change does or, after `!`, what it may cost. `storage` is the one of the plan of a removal. */
export function storageAbout(job: StorageJob, plan: StoragePlanData | undefined, storage?: StorageDetail): string {
  if (job.kind === "storeRemove") return `! ${[tr("px.sg.onlyDefinition"), ...(storage ? removalWarnings(storage) : [])].join(" ")}`;
  if (job.kind === "storeSet") {
    const warnings = changeWarnings(plan?.warning);
    return warnings.length ? `! ${warnings.join(" ")}` : tr("px.about.storeSet");
  }
  const note = `px.sg.note.${plan?.type}`;
  return hasText(note) ? tr(note) : tr("px.about.storeCreate");
}

/** What the plan sets, changes or takes out. */
export function storageLines(job: StorageJob, plan: StoragePlanData, storage?: StorageDetail): Line[] {
  if (job.kind === "storeRemove") return storage ? [...definitionLines(storage), ...storageUseLines(storage.usedBy)] : [];
  const access: Line[] = plan.password ? [{ label: "px.sg.access", value: tr(plan.password === "set" ? "px.sg.passwordSet" : "px.sg.passwordChanges") }] : [];
  if (job.kind === "storeSet") return [...(plan.changes ?? []).map(({ field, current, next }) => ({ label: labelOf(field), value: valueText(field, next), from: valueText(field, current) })), ...access];
  return [
    { label: "px.d.type", value: plan.type ? typeWord(plan.type) : "-" }, ...fieldLines(plan.fields ?? {}), ...access,
    { label: "px.sg.contents", value: contentsText(plan.content ?? []) },
    { label: "px.d.nodes", value: nodesText(plan.nodes ?? null) },
    { label: "px.d.state", value: tr(plan.enabled === false ? "px.jb.off" : "px.jb.on") },
  ];
}

export const storageResult = (job: StorageJob, changed: boolean): string => tr(!changed ? "px.planNoop" : job.kind === "storeCreate" ? "px.sg.created" : job.kind === "storeSet" ? "px.sg.changed" : "px.sg.onlyDefinition");
export const storageSteps = (job: StorageJob): TextKey[] => ["px.step.request", job.kind === "storeRemove" ? "px.step.storeRemoved" : "px.step.storeSaved"];

/** Types of the filter, in the order of the form. */
export const storageTypesOf = (rows: readonly StorageDefinition[]): StorageType[] => STORAGE_TYPES.filter((type) => rows.some((row) => row.type === type));

/* ----------------------------------------------------------------- Forms */

export const storageKindFields = (local: boolean): FormField[] => [
  { id: "type", label: "px.d.type", help: ({ type }) => `${tr(`px.sg.kind.${(type || "dir") as EditableStorageType}`)}${local && type === "cifs" ? ` ${tr("px.sg.localGuest")}` : ""}`, list: () => EDITABLE_STORAGE_TYPES.map((value) => ({ value, label: typeWord(value) })) },
];

/** A Proxmox Backup Server always has a password, which a local connection does not take. */
export const checkStorageKind = (type: EditableStorageType, local: boolean): FormProblem | undefined => (local && type === "pbs" ? problem("type", "px.e.sgLocal") : undefined);

type Field = keyof StorageFields;
const ACCESS: readonly Field[] = ["username", "domain"];
/** Fields of a type in the form. A local connection takes no password, so a CIFS is only for guests there. */
const formFields = (type: EditableStorageType, local: boolean, row?: StorageDefinition): Field[] => {
  const { fixed, optional } = storageRules(type);
  const guest = local && type === "cifs" && !row?.fields.username;
  return [...(row ? [] : fixed), ...optional].filter((field) => !(guest && ACCESS.includes(field)));
};

const words = (list: string | undefined) => (list ?? "").split(",").filter(Boolean);
const sameSet = (a: string | undefined, b: string | undefined) => [...words(a)].sort().join() === [...words(b)].sort().join();
/** The retention only counts where backups are kept. */
const keepsBackups = (values: FormValues) => words(values.content).includes("backup") || Boolean(values.pruneBackups);
const shown = (field: Field, values: FormValues) => field !== "pruneBackups" || keepsBackups(values);

/** What the form opens with: the values of a storage or, for a new one, the default of its type. */
export function storageValues(type: EditableStorageType, row?: StorageDefinition): FormValues {
  if (!row) return { content: storageRules(type).defaults.join(","), scope: "", nodes: "", enabled: "yes", smbVersion: "default" };
  return {
    ...Object.fromEntries(storageRules(type).optional.map((field) => [field, row.fields[field] ?? (field === "smbVersion" ? "default" : "")])),
    content: row.content.join(","), scope: row.nodes ? "pick" : "", nodes: row.nodes?.join(",") ?? "", enabled: row.enabled ? "yes" : "",
  };
}

const LENGTHS: Partial<Record<Field, number>> = { path: 1024, export: 1024, server: 253, mountOptions: 1024, namespace: 256, domain: 256, fingerprint: 95, username: 128, pool: 256 };

export function storageFields(type: EditableStorageType, nodes: readonly string[], { local, row, again = false }: { local: boolean; row?: StorageDefinition; again?: boolean }): FormField[] {
  const help = (field: Field): TextKey => (hasText(`px.sg.h.${field}.${type}`) ? `px.sg.h.${field}.${type}` as TextKey : `px.sg.h.${field}` as TextKey);
  const input = (field: Field): FormField => ({
    id: field, label: `px.sg.f.${field}` as TextKey, help: () => tr(help(field)), maxLength: Math.max(LENGTHS[field] ?? 64, row?.fields[field]?.length ?? 0), when: (values) => shown(field, values),
    ...(field === "smbVersion" ? { options: () => SMB_VERSIONS.map((value) => ({ value, label: value === "default" ? tr("px.sg.auto") : value })) } : {}),
  });
  const all = formFields(type, local, row);
  // The password sits under its user; a Proxmox Backup Server always has one.
  const secret: FormField[] = local || !takesPassword(type) ? [] : [{ id: "password", label: row ? "px.sg.f.newPassword" : "px.sg.f.password", secret: true, help: () => tr(again ? "px.sg.h.again" : row?.hasPassword ? "px.sg.h.keepPassword" : type === "pbs" ? "px.sg.h.password" : "px.sg.h.passwordUser") }];
  const own = all.filter((field) => field !== "pruneBackups").flatMap((field) => (field === "username" ? [input(field), ...secret] : [input(field)]));
  // What a storage has and the type or the server no longer offers stays on the list, so that opening the form changes nothing.
  const contents = [...new Set([...storageRules(type).contents, ...(row?.content ?? [])])];
  const places = [...new Set([...nodes, ...(row?.nodes ?? [])])];
  return [
    ...(row ? [] : [{ id: "name", label: "px.nt.name", maxLength: 100, help: () => tr("px.sg.h.name") } satisfies FormField]),
    ...own,
    { id: "content", label: "px.sg.contents", help: () => tr("px.sg.h.content"), multi: () => contents.map((value) => ({ value, label: contentWord(value) })), alone: "none" },
    ...all.filter((field) => field === "pruneBackups").map(input),
    // The storage of the system stays on, on every node.
    ...(row?.system ? [] : [
      { id: "scope", label: "px.sg.scope", help: () => tr("px.sg.h.scope"), options: () => [{ value: "", label: tr("px.sg.scope.every") }, { value: "pick", label: tr("px.sg.scope.pick") }] },
      { id: "nodes", label: "px.d.nodes", help: () => tr("px.sg.h.nodes"), multi: () => places.map((value) => ({ value, label: clean(value) })), when: ({ scope }) => scope === "pick" },
      { id: "enabled", label: "px.jb.enabled", help: () => tr("px.sg.h.enabled"), options: () => yesNo().reverse() },
    ] satisfies FormField[]),
  ];
}

const errorOf = (field: Field, value: string): TextKey => (field === "mountOptions" && /[=:]/.test(value) && !/\s/.test(value) ? "px.e.sgMountSecret" : `px.e.sg.${field}` as TextKey);

export interface StorageForm { type: EditableStorageType; taken: readonly string[]; local: boolean; row?: StorageDefinition }

/** What is wrong with the form. With `row`, only what changed is checked. */
export function checkStorage({ type, taken, local, row }: StorageForm, values: FormValues, password: string): FormProblem | undefined {
  const before = row && storageValues(type, row);
  const text = (field: string) => values[field] ?? "";
  if (!row) {
    if (!validStorageName(text("name"))) return problem("name", "px.e.sgName");
    if (taken.includes(text("name"))) return problem("name", "px.e.sgExists", { name: text("name") });
  } else if (!password && !Object.keys(storageChanges(type, row, values, local)).length) return problem(storageFields(type, [], { local, row })[0]!.id, "px.e.unchanged");
  for (const field of formFields(type, local, row).filter((name) => shown(name, values))) {
    const value = text(field);
    if (!value && !row && storageRules(type).fixed.includes(field)) return problem(field, "px.e.sgEmpty");
    if (value && value !== before?.[field] && !validStorageField(type, field, value)) return problem(field, errorOf(field, value));
  }
  if (before?.username && !text("username")) return problem("username", "px.e.sgUserKept");
  if (/[\x00-\x1f\x7f]/.test(password)) return problem("password", "px.e.sgPasswordLine");
  if (type === "cifs" && password && !text("username")) return problem("username", "px.e.sgUserForPassword");
  if (type === "cifs" && !password && text("username") && !before?.username) return problem("password", "px.e.sgPasswordForUser");
  if (type === "pbs" && !password && !row) return problem("password", "px.e.sgPassword");
  if (!text("content")) return problem("content", "px.e.sgContents");
  return text("scope") === "pick" && !text("nodes") ? problem("nodes", "px.e.sgNodes") : undefined;
}

const optionName = (field: string) => field.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** Options of a new storage, with only what was filled in. */
export function storageCreateOptions(type: EditableStorageType, values: FormValues, local: boolean): Options {
  const filled = formFields(type, local).filter((field) => shown(field, values) && values[field] && !(field === "smbVersion" && values[field] === "default"));
  return {
    type, ...Object.fromEntries(filled.map((field) => [optionName(field), values[field]!])), content: values.content!,
    ...(values.scope === "pick" ? { nodes: values.nodes! } : {}), ...(values.enabled ? {} : { disable: true }),
  };
}

/** Options with only what is different; an emptied field goes empty, which takes the value out. */
export function storageChanges(type: EditableStorageType, row: StorageDefinition, values: FormValues, local: boolean): Options {
  const before = storageValues(type, row);
  const options: Options = {};
  for (const field of formFields(type, local, row)) if ((values[field] ?? "") !== before[field]) options[optionName(field)] = values[field] ?? "";
  if (!sameSet(values.content, before.content)) options.content = values.content ?? "";
  if (row.system) return options;
  const nodes = values.scope === "pick" ? values.nodes : "";
  if (!sameSet(nodes, before.nodes)) options.nodes = nodes ?? "";
  if ((values.enabled ?? "") !== before.enabled) options[values.enabled ? "enable" : "disable"] = true;
  return options;
}
