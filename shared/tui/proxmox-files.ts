/**
 * Files of Proxmox in the TUI (spec 0104, FR-008): the upload of an image, the
 * template made from a disk image and the files of cloud-init. Here are the
 * jobs, the command each one runs, what each plan loses, its lines, its steps
 * and its result, and how a file of cloud-init reads in the list and beside it.
 * The forms are in `proxmox-files-forms.ts`.
 *
 * As in `proxmox-cluster.ts`, the command (`shared/proxmox/files.ts`) checks
 * everything again. A file that exists and one in use come as a plan that only
 * the name, typed, lets through: that is what adds `--overwrite` or `--force`.
 * The content of a file of cloud-init may have a password: a job only has the
 * path of the file it comes from, and what is read comes masked. Nothing here
 * draws.
 */
import type { Options } from "../core/cli/registry.ts";
import { CLOUDINIT_CUSTOM_PARTS, type CloudInitCustomPart } from "../proxmox/cloudinit.ts";
import { pathHint, type ImageTemplatePlan, type ImageTemplateResult, type ImageUploadPlan, type ProxmoxSnippet, type SnippetRemovalPlan, type SnippetUse, type SnippetWritePlan, type TemplateStepId } from "../proxmox/files.ts";
import { ALL_IMAGE_KINDS, type AnyImageKind, type ProxmoxImage } from "../proxmox/provision.ts";
import { formatBytes } from "../tailscale/status.ts";
import { tr, type TextKey } from "./i18n.ts";
import type { Line } from "./proxmox-create.ts";
import type { CommandRequest, Failure } from "./proxmox-data.ts";
import { clean, type Tone } from "./virtual-details.ts";

/** An image of any kind, as the list has it. */
export type AnyImage = ProxmoxImage<AnyImageKind>;

export type FilesJob = { connection: string; /** What is made or removed, and what is typed to confirm. */ name: string } & (
  /** `file` is the path on this machine. */
  | { kind: "imageUpload"; file: string; options: Options }
  | { kind: "imageTemplate"; image: AnyImage; options: Options }
  | { kind: "snippetWrite"; update: boolean; options: Options }
  | { kind: "snippetRemove"; snippet: Pick<ProxmoxSnippet, "volume" | "node"> }
);

/**
 * Keys: the first one opens the files of cloud-init (no letter is free, and the
 * capitals that are do not reach a screen); the next three act on the images and
 * the rest on the files. `cancel` only answers while a file is on its way.
 */
export const FILE_KEYS = { panel: "\\", upload: "e", template: "t", type: "f", create: "n", edit: "i", remove: "d", filter: "/", cancel: "x" } as const;

const PATHS: Record<FilesJob["kind"], string[]> = {
  imageUpload: ["image", "upload"],
  imageTemplate: ["image", "template"],
  snippetWrite: ["snippet", "write"],
  snippetRemove: ["snippet", "remove"],
};

export const isFilesJob = (job: { kind: string }): job is FilesJob => job.kind in PATHS;
export const filesTitle = (job: FilesJob): string => tr(`px.fl.a.${job.kind}`);
export const filesKeyOf = (job: FilesJob): string => (job.kind === "imageUpload" ? FILE_KEYS.upload : job.kind === "imageTemplate" ? FILE_KEYS.template : job.kind === "snippetRemove" ? FILE_KEYS.remove : job.update ? FILE_KEYS.edit : FILE_KEYS.create);

/** What the plan says is in the way: a file that is there, or the machines that use the one that goes. */
function inTheWay(job: FilesJob, data: unknown): boolean {
  if (job.kind === "imageUpload" || job.kind === "snippetWrite") return (data as ImageUploadPlan | SnippetWritePlan | undefined)?.exists === true;
  return job.kind === "snippetRemove" && Boolean((data as SnippetRemovalPlan | undefined)?.usedBy.length);
}

/** The name of the file, for what replaces or deletes something in use. */
export const filesTyped = (job: FilesJob, data: unknown): string | undefined => (inTheWay(job, data) ? job.name : undefined);

/** `data` is the plan on the screen: what it says is in the way is what the typed name accepts. */
export function filesRequest(job: FilesJob, data?: unknown): CommandRequest {
  const path = PATHS[job.kind];
  const { connection } = job;
  const accepted = inTheWay(job, data);
  switch (job.kind) {
    case "imageUpload": return { path, args: [job.file], options: { connection, ...job.options, ...(accepted ? { overwrite: true } : {}), yes: true } };
    case "imageTemplate": return { path, args: [job.image.volume], options: { connection, node: job.image.node, ...job.options, yes: true } };
    case "snippetWrite": return { path, args: [job.name], options: { connection, ...job.options, ...(accepted ? { overwrite: true } : {}), yes: true } };
    // The same volume may exist on another node.
    case "snippetRemove": return { path, args: [job.snippet.volume], options: { connection, node: job.snippet.node, ...(accepted ? { force: true } : {}), yes: true } };
  }
}

/* -------------------------------------------------------------- Failures */

/** What a person can fix, by the words of the command, which writes in English. */
const CAUSES: ReadonlyArray<[RegExp, TextKey, TextKey?]> = [
  [/not enough free space/, "px.fl.err.space", "px.fl.err.spaceFix"],
  [/does not exist on this machine/, "px.fl.err.missing", "px.fl.err.pathFix"],
  [/cannot be read/, "px.fl.err.unreadable", "px.fl.err.pathFix"],
  [/is not a file/, "px.fl.err.notFile", "px.fl.err.pathFix"],
  [/^The file ".*" is empty/, "px.fl.err.empty"],
  [/checksum.*(?:does not match|mismatch)/i, "px.fl.err.checksum", "px.fl.err.checksumFix"],
  [/up to 1 MiB|more than 1 MiB/, "px.fl.err.large"],
  [/it only grows/, "px.fl.err.grows"],
];

/** The privilege of each job and where it is given (tables of the reports of spec 0104). */
function privilege(job: FilesJob): { text: TextKey; path: string } {
  if (job.kind === "imageTemplate") return { text: "px.fl.fix.template", path: `/storage/${clean(String(job.options.storage ?? ""))}` };
  const storage = job.kind === "snippetRemove" ? job.snippet.volume.split(":")[0]! : String(job.options.storage ?? "");
  return { text: job.kind === "imageUpload" ? "px.fl.fix.upload" : "px.fl.fix.snippet", path: `/storage/${clean(storage)}` };
}

export function filesFailure(failure: Failure, job?: FilesJob): Failure {
  if (failure.kind === "forbidden") {
    const { text, path } = job ? privilege(job) : { text: "px.fl.fix.read" as const, path: "/storage" };
    return { ...failure, fix: tr(text, { path }) };
  }
  const found = CAUSES.find(([words]) => words.test(failure.message));
  if (!found) return failure;
  const [, cause, fix] = found;
  return { kind: "files", message: tr(cause), ...(fix ? { fix: tr(fix) } : {}) };
}

/** The person cut the upload: nothing failed. */
export const CUT = "upload-cut";
export const cutUpload = (): Failure => ({ kind: CUT, message: tr("px.fl.cutBody") });

/** Why a token does not write a file of cloud-init, and where the file goes. */
export const apiOnly = (path: string): Failure => ({ kind: "files", message: tr("px.fl.apiOnly"), fix: tr("px.fl.apiOnlyFix", { path }) });

/* -------------------------------------------------------- Plan and result */

const sizeOf = (bytes: number | null) => (bytes === null ? "-" : formatBytes(bytes));
const machine = ({ vmid, name }: Pick<SnippetUse, "vmid" | "name">) => (name ? `${clean(name)} (${vmid})` : String(vmid));
export const usersOf = (users: readonly SnippetUse[]): string => users.map((user) => `${machine(user)} · ${user.parts.join(", ")}`).join("; ");
const kindWord = (kind: AnyImageKind) => tr(kind === "disk" ? "px.im.kind.disk" : `px.im.kind.${kind}`);

/** What comes before the confirmation: `✗` for what refuses the plan, `!` for what it costs. */
export function filesNotes(job: FilesJob, data: unknown): string[] {
  const machines = (users: readonly SnippetUse[] = [], unchecked: readonly number[] = []) => [
    ...(users.length ? [`! ${tr("px.fl.usedNote", { users: usersOf(users) })}`] : []),
    ...(unchecked.length ? [`! ${tr("px.fl.unchecked", { ids: unchecked.join(", ") })}`] : []),
  ];
  switch (job.kind) {
    case "imageUpload": {
      const { exists, volume, node } = data as ImageUploadPlan;
      return exists ? [`✗ ${tr("px.fl.exists", { volume: clean(volume), node: clean(node) })}`] : [tr("px.fl.about.upload")];
    }
    case "imageTemplate": return [(data as ImageTemplatePlan).template ? `! ${tr("px.fl.about.template")}` : tr("px.fl.about.machine")];
    case "snippetWrite": {
      const { exists, volume, node, usedBy, unchecked } = data as SnippetWritePlan;
      return [...(exists ? [`✗ ${tr("px.fl.exists", { volume: clean(volume), node: clean(node) })}`] : [tr("px.fl.about.write")]), ...machines(usedBy, unchecked)];
    }
    case "snippetRemove": {
      const { usedBy, unchecked } = data as SnippetRemovalPlan;
      return [...(usedBy.length ? [`✗ ${tr("px.fl.inUseBy", { users: usersOf(usedBy) })}`] : []), `! ${tr("px.fl.about.remove")}`, ...machines([], unchecked)];
    }
  }
}

/** A step of a template, in the language of the TUI. */
const stepText = (id: TemplateStepId, { vmid, diskGiB }: Pick<ImageTemplatePlan, "vmid" | "diskGiB">): string => tr(`px.fl.step.${id}`, { vmid, size: `${diskGiB} GiB` });

export function filesPlanLines(job: FilesJob, data: unknown): Line[] {
  switch (job.kind) {
    case "imageUpload": {
      const { kind, file, sizeBytes, availableBytes, volume, node, folder, checksum, checksumAlgorithm } = data as ImageUploadPlan;
      return [
        { label: "px.fl.file", value: clean(file ?? "-") }, { label: "px.d.type", value: kindWord(kind) }, { label: "px.d.size", value: sizeOf(sizeBytes) },
        { label: "px.d.volume", value: clean(volume) }, { label: "px.d.node", value: clean(node) }, { label: "px.fl.space", value: sizeOf(availableBytes) },
        ...(folder === null ? [] : [{ label: "px.fl.folder" as const, value: clean(folder) }]),
        ...(checksum === null ? [] : [{ label: "px.fl.checksum" as const, value: `${checksumAlgorithm} ${checksum}` }]),
      ];
    }
    case "imageTemplate": {
      const plan = data as ImageTemplatePlan;
      const { vmid, name, volume, storage, memoryMiB, cores, bridge, imageDiskBytes, diskGiB, node, steps } = plan;
      return [
        { label: "px.fl.machine", value: `VM ${vmid} · ${clean(name)}` },
        ...steps.map(({ id }, i): Line => ({ label: i ? (" " as TextKey) : "px.fl.steps", value: `${i + 1}. ${stepText(id, plan)}` })),
        { label: "px.fl.image", value: clean(volume) }, { label: "px.cl.storage", value: clean(storage) }, { label: "px.d.node", value: clean(node) },
        { label: "px.fl.memory", value: `${memoryMiB} MiB` }, { label: "px.cr.cores", value: String(cores) }, { label: "px.cr.bridge", value: clean(bridge) },
        { label: "px.d.disk", value: diskGiB === null ? tr("px.fl.sameDisk", { size: sizeOf(imageDiskBytes) }) : `${diskGiB} GiB` },
      ];
    }
    case "snippetWrite": {
      const { from, path, volume, sizeBytes, node } = data as SnippetWritePlan;
      return [{ label: "px.fl.file", value: clean(from ?? "-") }, { label: "px.d.size", value: sizeOf(sizeBytes) }, { label: "px.d.volume", value: clean(volume) }, { label: "px.fl.path", value: clean(path) }, { label: "px.d.node", value: clean(node) }];
    }
    case "snippetRemove": {
      const { volume, sizeBytes, node } = data as SnippetRemovalPlan;
      return [{ label: "px.d.volume", value: clean(volume) }, { label: "px.d.size", value: sizeOf(sizeBytes) }, { label: "px.d.node", value: clean(node) }];
    }
  }
}

/** Requests of the plan; a copy on the node sends none. */
export function filesRequests(data: unknown): string {
  const { runs, method, path } = data as { runs?: Array<{ method: string; path: string }>; method?: string; path?: string };
  if (runs) return runs.map((run) => `${run.method} ${run.path}`).join("\n") || tr("px.fl.noRequest");
  return `${method} ${path}`;
}

/** Steps while it runs. The upload says how much of the file went, and is not one of these. */
export function filesSteps(job: FilesJob): TextKey[] {
  if (job.kind === "snippetWrite") return ["px.fl.step.write"];
  return ["px.step.request", "px.step.task"];
}

/** What stopped a template after its VM was there. */
export const stoppedTemplate = (job: FilesJob | undefined, data: unknown): NonNullable<ImageTemplateResult["failure"]> | undefined => (job?.kind === "imageTemplate" ? (data as ImageTemplateResult).failure ?? undefined : undefined);

const STATES = { done: { symbol: "✓", word: "px.fl.done", tone: "ok" }, failed: { symbol: "✗", word: "px.fl.failed", tone: "error" }, "not-run": { symbol: "○", word: "px.fl.notRun", tone: "dim" } } as const;

/** Each step of a template with its symbol, its word and its tone. */
export const templateSteps = ({ steps, plan }: ImageTemplateResult): Array<{ symbol: string; text: string; tone: Tone }> => steps.map(({ id, state }) => {
  const { symbol, word, tone } = STATES[state];
  return { symbol, text: `${stepText(id, plan)} · ${tr(word)}`, tone };
});

export function filesResult(job: FilesJob, data: unknown): Line[] {
  if (job.kind === "snippetRemove") return [{ label: "px.d.erased", value: clean(job.snippet.volume) }];
  if (job.kind === "imageTemplate") {
    const { plan, vmid } = data as ImageTemplateResult;
    return [{ label: "px.fl.machine", value: `VM ${vmid} · ${clean(plan.name)} · ${clean(plan.node)}` }];
  }
  return [{ label: "px.d.volume", value: clean((data as { volume: string }).volume) }];
}

/* ---------------------------------------------------------------- Images */

/** Kinds that are on the list, in its order: what the filter goes through. */
export const kindsOf = (images: readonly AnyImage[]): AnyImageKind[] => ALL_IMAGE_KINDS.filter((kind) => images.some((image) => image.kind === kind));

/* -------------------------------------------------------------- Snippets */

export type Snippet = ProxmoxSnippet;
export const snippetId = ({ node, volume }: Pick<Snippet, "node" | "volume">): string => `${node} ${volume}`;
/** Where the file is on its node. The API only tells the storage, whose folder is known when it is `local`. */
export const snippetPath = (storage: string, name: string): string => pathHint(storage, name).replace(`<path of ${storage}>`, tr("px.fl.pathOf", { storage }));
export const snippetState = ({ usedBy }: Snippet): { symbol: string; word: string; tone: Tone } => (usedBy.length ? { symbol: "●", word: tr("px.fl.inUse"), tone: "ok" } : { symbol: "○", word: tr("px.fl.unused"), tone: "dim" });
export const snippetParts = ({ storage, node, sizeBytes }: Snippet): string => `${clean(storage)} · ${clean(node)} · ${sizeOf(sizeBytes)}`;
export const snippetMatches = ({ volume, node, usedBy }: Snippet, text: string): boolean => `${volume} ${node} ${usedBy.map((user) => `${user.name} ${user.vmid} ${user.parts.join(" ")}`).join(" ")}`.toLowerCase().includes(text.trim().toLowerCase());

export function snippetLines(item: Snippet, path: string): Line[] {
  const { usedBy, storage, node, sizeBytes } = item;
  return [
    ...(usedBy.length ? usedBy.map((user, i): Line => ({ label: i ? (" " as TextKey) : "px.fl.usedBy", value: usersOf([user]) })) : [{ label: "px.fl.usedBy" as const, value: tr("px.fl.unused"), tone: "dim" as const }]),
    { label: "px.d.size", value: sizeOf(sizeBytes) }, { label: "px.cl.storage", value: clean(storage) }, { label: "px.d.node", value: clean(node) }, { label: "px.fl.path", value: clean(path) },
  ];
}

/* ------------------------------------------- Own files of a machine */

/** The files a machine may use, or that they could not be read. */
export interface SnippetChoices { volumes: string[]; failed?: boolean }

export const partField = (part: CloudInitCustomPart): string => `custom ${part}`;
export const partLabel = (part: string): TextKey => tr("px.fl.part", { part: clean(part) }) as TextKey;
export { CLOUDINIT_CUSTOM_PARTS };
