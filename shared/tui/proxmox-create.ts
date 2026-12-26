/**
 * New VMs and containers, resources and disks in the Proxmox screen (spec 0094,
 * FR-010): the jobs, the command each one runs, the text of what it loses, the
 * fields of its form with the rules checked before the plan, and the lines of
 * its plan and of its result.
 *
 * As in `proxmox-jobs.ts`, the command (`shared/proxmox/provision.ts` and
 * `guest-config.ts`) checks everything again: the rules here only keep the form
 * open on the field that has to change. There is no password field: the way
 * into a container is the public key or the console of the node. Nothing here
 * draws.
 */
import type { Options } from "../core/cli/registry.ts";
import type { GuestResizePlan, GuestResizeResult, GuestSetPlan, GuestSettings } from "../proxmox/guest-config.ts";
import { GUEST_NAME_PATTERN } from "../proxmox/lifecycle.ts";
import { checkAddress, OS_TYPES, PUBLIC_KEY_PATTERN, VM_FIRMWARES, wholeNumber, type CtCreatePlan, type OsType, type ProxmoxImage, type VmCreatePlan, type VmFirmware } from "../proxmox/provision.ts";
import type { GuestDisk, ProxmoxGuestDetail } from "../proxmox/resources.ts";
import { formatBytes } from "../tailscale/status.ts";
import { tr, type TextKey } from "./i18n.ts";
import { failureText, type CommandRequest, type ConnectionView, type Failure, type GuestRow, type NodePlaces } from "./proxmox-data.ts";
import type { FormField, FormProblem, FormValues } from "./proxmox-form.ts";
import { oneLine } from "./proxmox-jobs.ts";
import { checkNewId, guestStorages, yesNo } from "./proxmox-lifecycle.ts";
import { clean, type Tone } from "./virtual-details.ts";

export type CreateKind = "vm" | "ct";

export type ProvisionJob =
  /** `name` is the one of the new guest; `connection`, the server that receives it. */
  | { kind: "create"; guest: CreateKind; connection: string; name: string; values: FormValues }
  /** Only what changes is in the options. */
  | { kind: "settings"; row: GuestRow; options: Options }
  | { kind: "resize"; row: GuestRow; disk: string; size: string };

/** Keys with the focus on the guests; the first one also acts on the servers. */
export const PROVISION_KEYS = { create: "M", settings: "i", resize: "r" } as const;

export const isProvisionJob = (job: { kind: string }): job is ProvisionJob => job.kind in PROVISION_KEYS;
export const provisionKeyOf = (job: ProvisionJob): string => PROVISION_KEYS[job.kind];
export const provisionTitle = (job: ProvisionJob): string => tr(job.kind === "create" ? `px.a.create.${job.guest}` : `px.a.${job.kind}`);

export function provisionRequest(job: ProvisionJob): CommandRequest {
  if (job.kind === "create") return { path: [job.guest, "create"], args: [], options: { connection: job.connection, ...createOptions(job.guest, job.values), yes: true } };
  const { connection, vmid } = job.row;
  if (job.kind === "settings") return { path: ["guest", "set"], args: [String(vmid)], options: { connection, ...job.options, yes: true } };
  return { path: ["guest", "resize"], args: [String(vmid)], options: { connection, disk: job.disk, size: job.size, yes: true } };
}

/** The plan that reads the present configuration of a guest: it is never run, so the value it asks for does not matter. */
export const settingsReadRequest = (row: GuestRow): CommandRequest => ({ path: ["guest", "set"], args: [String(row.vmid)], options: { connection: row.connection, onboot: "false", "dry-run": true } });

/** What a missing privilege is called here. */
export const provisionFailure = (job: ProvisionJob, failure: Failure): Failure => (failure.kind === "forbidden" ? { ...failure, kind: job.kind === "create" ? "forbidden-create" : "forbidden-config" } : failure);

/* ------------------------------------------------------- Plan and result */

/** What the action does or, after `!`, what it loses or leaves for later. The command writes in English: this is the same, in the language of the TUI. */
export function provisionAbout(job: ProvisionJob, data: unknown): string {
  if (job.kind === "resize") return `! ${tr("px.about.resize")}${job.row.type === "vm" ? ` ${tr("px.about.resizeVm")}` : ""}`;
  if (job.kind === "settings") return (data as GuestSetPlan | undefined)?.warning ? `! ${tr("px.about.settingsRestart")}` : tr("px.about.settings");
  const warnings: TextKey[] = job.guest === "vm"
    ? (job.values.image ? [] : ["px.about.noMedia"])
    : [...(job.values.sshKey ? [] : ["px.about.noKey" as const]), ...(job.values.privileged ? ["px.cr.privilegedHelp" as const] : [])];
  return warnings.length ? `! ${warnings.map((key) => tr(key)).join(" ")}` : tr(`px.about.create.${job.guest}`);
}

/** A row of the plan or of the result; `from` is the value of now, before the arrow. */
export interface Line { label: TextKey; value: string; from?: string; tone?: Tone }

const mib = (value: number | string | null) => (value === null ? tr("px.jb.unset") : `${value} MiB`);
const gib = (value: number) => `${value} GiB`;
const yes = (on: boolean) => tr(on ? "px.yes" : "px.no");

/** Label of each setting and how a value of it reads. */
const SETTINGS: Record<string, { label: TextKey; words?: (value: string | null) => string }> = {
  cores: { label: "px.cr.cores" },
  memory: { label: "px.d.memory", words: mib },
  swap: { label: "px.d.swap", words: mib },
  name: { label: "px.f.name" },
  description: { label: "px.d.description" },
  onboot: { label: "px.d.boot", words: (value) => yes(value === "yes") },
};

const settingLines = ({ changes }: GuestSetPlan): Line[] => changes.map(({ field, current, next }) => {
  const { label, words = (value: string | null) => oneLine(value) || tr("px.jb.unset") } = SETTINGS[field] ?? { label: field as TextKey };
  return { label, from: words(current), value: words(next) };
});

const sizeLines = ({ disk, currentGiB, nextGiB }: GuestResizePlan): Line[] => [{ label: "px.d.disk", value: clean(disk) }, { label: "px.d.size", from: gib(currentGiB), value: gib(nextGiB) }];

function createLines(plan: VmCreatePlan | CtCreatePlan): Line[] {
  const common: Line[] = [
    { label: "px.d.newGuest", value: `${tr(`px.type.${plan.type}`)} ${plan.vmid} · ${clean(plan.name)}` },
    { label: "px.d.node", value: clean(plan.node) },
    { label: "CPU" as TextKey, value: tr("px.coresOnly", { n: plan.cores }) },
    { label: "px.d.memory", value: mib(plan.memoryMiB) },
  ];
  const disk: Line = { label: "px.d.disk", value: `${gib(plan.diskGiB)} · ${clean(plan.storage)}` };
  const network: Line = { label: "px.d.network", value: clean(plan.bridge) };
  const start: Line[] = [{ label: "px.d.boot", value: yes(plan.onBoot) }, { label: "px.d.startNow", value: yes(plan.start) }];
  if ("template" in plan) {
    const address = plan.ip === "dhcp" ? "DHCP" : `${plan.ip}${plan.gateway === null ? "" : ` · ${tr("px.cr.gateway")} ${plan.gateway}`}`;
    return [
      ...common, { label: "px.d.swap", value: mib(plan.swapMiB) }, disk, { label: "px.cr.template", value: clean(plan.template) }, network,
      { label: "px.d.address", value: address },
      { label: "px.cr.key", value: plan.sshPublicKey === null ? tr("px.cr.noKey") : clean(plan.sshPublicKey) },
      { label: "px.cr.privileged", value: yes(!plan.unprivileged), ...(plan.unprivileged ? {} : { tone: "warn" as const }) },
      { label: "px.cr.nesting", value: yes(plan.nesting) }, ...start,
    ];
  }
  return [
    ...common, disk, { label: "px.cr.iso", value: plan.iso === null ? tr("px.cr.noMedia") : clean(plan.iso) }, network,
    { label: "px.cr.ostype", value: tr(`px.cr.os.${plan.ostype}`) }, { label: "px.cr.bios", value: tr(`px.cr.bios.${plan.bios}`) }, { label: "px.d.agent", value: yes(plan.agent) }, ...start,
  ];
}

export function provisionLines(job: ProvisionJob, data: unknown): Line[] {
  if (job.kind === "create") return createLines(data as VmCreatePlan | CtCreatePlan);
  return job.kind === "settings" ? settingLines(data as GuestSetPlan) : sizeLines(data as GuestResizePlan);
}

/** What the finished change left; the guest and the task of a creation are the ones of any other action. */
export function provisionResult(job: ProvisionJob, data: unknown): Line[] {
  if (job.kind === "create") return [];
  const { plan } = data as { plan: unknown };
  if (job.kind === "settings") return settingLines(plan as GuestSetPlan);
  const { disk } = data as GuestResizeResult;
  return [...sizeLines(plan as GuestResizePlan), ...(disk?.source ? [{ label: "px.d.volume" as const, value: clean(disk.source) }] : [])];
}

/* ---------------------------------------------------------------- Rules */

/** Whether a rule of the command takes a value; it throws when it does not. */
export function takes(rule: () => unknown): boolean {
  try {
    rule();
    return true;
  } catch {
    return false;
  }
}

export const isWhole = (value: string | undefined, min: number) => takes(() => wholeNumber(value ?? "", "", min));
const isName = (value: string | undefined) => (value ?? "").length <= 63 && GUEST_NAME_PATTERN.test(value ?? "");
export const problem = (field: string, key: TextKey, values: Record<string, string | number> = {}): FormProblem => ({ field, message: tr(key, values) });

/* ------------------------------------------------------------- Creation */

/** The first question: what is going to be created. */
export const kindFields = (): FormField[] => [
  { id: "kind", label: "px.cr.kind", help: ({ kind }) => tr(kind === "ct" ? "px.cr.kind.ctHelp" : "px.cr.kind.vmHelp"), options: () => (["vm", "ct"] as const).map((value) => ({ value, label: tr(`px.type.${value === "vm" ? "vm" : "lxc"}`) })) },
];

/** The defaults of the command. */
export const createDefaults = (kind: CreateKind): FormValues => ({ cores: kind === "vm" ? "2" : "1", memory: kind === "vm" ? "2048" : "512", swap: "512", bridge: "vmbr0", ostype: "l26", bios: "seabios", address: "dhcp" });

export const onlineNodes = (view: ConnectionView | undefined): string[] => (view?.nodes ?? []).filter((n) => n.status === "online").map((n) => n.name);

/** Why there is nothing to create a guest on. */
export const creationRefusal = (view: ConnectionView | undefined): Failure | undefined => (onlineNodes(view).length ? undefined : { kind: "no-node", message: tr("px.err.no-node") });

/** What went wrong in a read, with the message of the server. */
export const causeOf = (failure: Failure) => {
  const { cause } = failureText(failure);
  return cause === failure.message ? cause : `${cause} ${failure.message}`;
};
const imageText = ({ volume, sizeBytes }: ProxmoxImage) => `${clean(volume)}${sizeBytes === null ? "" : ` · ${formatBytes(sizeBytes)}`}`;

/** `places` gives what a node offers, or nothing while it is being read. */
export type Places = (node: string) => NodePlaces | undefined;

/** Without a template, or without knowing the ones there are, a container has no form to fill. */
export function noTemplate(kind: CreateKind, { node = "" }: FormValues, places: Places): { title: string; body: string; failed: boolean } | undefined {
  const here = places(node);
  if (kind === "vm" || !here || here.images?.length) return undefined;
  if (here.imagesFailure) return { title: `✗ ${tr("px.cr.templateFailed")}`, body: `${causeOf(here.imagesFailure)} ${tr("px.cr.readAgainHelp")}`, failed: true };
  return { title: tr("px.cr.noTemplate", { node: clean(node) }), body: tr("px.cr.noTemplateBody"), failed: false };
}

export function createFields(kind: CreateKind, view: ConnectionView | undefined, places: Places): FormField[] {
  const vm = kind === "vm";
  const type = vm ? "vm" : "lxc";
  const storages = (node: string | undefined) => guestStorages(view, node ?? "", type);
  const number = (id: string, label: TextKey, help: TextKey): FormField => ({ id, label, help: () => tr(help), maxLength: 9 });
  const toggle = (id: string, label: TextKey, help: TextKey): FormField => ({ id, label, help: () => tr(help), options: yesNo });
  /** What was chosen waits for the read: it stays when the node also has it. */
  const waiting = (value: string | undefined) => [{ value: value ?? "", label: tr("px.cr.reading") }];

  const image: FormField = {
    id: "image", label: vm ? "px.cr.iso" : "px.cr.template",
    help: ({ node = "", image: chosen }) => {
      const here = places(node);
      if (!here) return tr("px.cr.readingHelp");
      if (here.imagesFailure) return `${tr("px.cr.isoFailed")} ${causeOf(here.imagesFailure)}`;
      const item = here.images?.find((i) => i.volume === chosen);
      return item ? imageText(item) : tr(here.images?.length ? "px.cr.noMediaHelp" : "px.cr.noIsoHelp");
    },
    options: ({ node = "", image: chosen }) => {
      const here = places(node);
      if (!here) return waiting(chosen);
      const found = (here.images ?? []).map((i) => ({ value: i.volume, label: clean(i.name) }));
      return vm || !found.length ? [{ value: "", label: tr("px.cr.noMedia") }, ...found] : found;
    },
  };
  const bridge: FormField = {
    id: "bridge", label: "px.cr.bridge",
    help: ({ node = "", bridge: chosen }) => {
      const here = places(node);
      if (!here) return tr("px.cr.readingHelp");
      if (here.bridgesFailure) return `${tr("px.cr.bridgeFailed")} ${causeOf(here.bridgesFailure)}`;
      const item = here.bridges?.find((b) => b.name === chosen);
      if (!item) return tr("px.cr.noBridge");
      return [tr("px.cr.bridgeHelp"), ...[item.comment, item.address].flatMap((text) => (text ? [clean(text)] : []))].join(" · ");
    },
    options: ({ node = "", bridge: chosen }) => {
      const here = places(node);
      if (!here) return waiting(chosen);
      // The one the command uses comes first: it is the choice on a node that does not have the chosen one.
      const found = [...(here.bridges ?? [])].sort((a, b) => Number(b.name === "vmbr0") - Number(a.name === "vmbr0"));
      return found.length ? found.map((b) => ({ value: b.name, label: clean(b.name) })) : [{ value: "", label: tr("px.bk.noStorage") }];
    },
  };
  const storage: FormField = {
    id: "storage", label: "px.cl.storage", help: ({ node }) => tr(storages(node).length ? "px.cr.storageHelp" : "px.e.crStorage"),
    options: ({ node }) => {
      const names = storages(node);
      return names.length ? names.map((name) => ({ value: name, label: clean(name) })) : [{ value: "", label: tr("px.bk.noStorage") }];
    },
  };
  const fixed = ({ address }: FormValues) => address === "fixed";
  const rest: FormField[] = [
    { id: "name", label: "px.f.name", help: () => tr("px.cl.nameHelp"), maxLength: 63 },
    number("vmid", "px.cl.id", "px.cr.idHelp"),
    ...(vm ? [] : [image]),
    number("cores", "px.cr.cores", "px.cr.coresHelp"),
    number("memory", "px.cr.memory", "px.cr.memoryHelp"),
    ...(vm ? [] : [number("swap", "px.cr.swap", "px.cr.swapHelp")]),
    storage,
    number("disk", "px.cr.disk", "px.cr.diskHelp"),
    ...(vm ? [image] : []),
    bridge,
    ...(vm ? [
      { id: "ostype", label: "px.cr.ostype", help: () => tr("px.cr.ostypeHelp"), options: () => OS_TYPES_ORDER.map((value) => ({ value, label: tr(`px.cr.os.${value}`) })) },
      { id: "bios", label: "px.cr.bios", help: ({ bios }) => tr(`px.cr.bios.${(bios || "seabios") as VmFirmware}.help`), options: () => VM_FIRMWARES.map((value) => ({ value, label: tr(`px.cr.bios.${value}`) })) },
      toggle("agent", "px.cr.agent", "px.cr.agentHelp"),
    ] satisfies FormField[] : [
      { id: "address", label: "px.d.address", help: ({ address }) => tr(address === "fixed" ? "px.cr.fixedHelp" : "px.cr.dhcpHelp"), options: () => [{ value: "dhcp", label: "DHCP" }, { value: "fixed", label: tr("px.cr.fixed") }] },
      { id: "ip", label: "px.cr.ip", help: () => tr("px.cr.ipHelp"), maxLength: 18, when: fixed },
      { id: "gateway", label: "px.cr.gateway", help: () => tr("px.cr.gatewayHelp"), maxLength: 15, when: fixed },
      // Long enough for an RSA key of 8192 bits with its comment.
      { id: "sshKey", label: "px.cr.key", help: () => tr("px.cr.keyHelp"), maxLength: 2048 },
      toggle("privileged", "px.cr.privileged", "px.cr.privilegedHelp"),
      toggle("nesting", "px.cr.nesting", "px.cr.nestingHelp"),
    ] satisfies FormField[]),
    toggle("onboot", "px.cr.onboot", "px.cr.onbootHelp"),
    toggle("start", "px.cr.start", "px.cr.startHelp"),
  ];
  return [
    { id: "node", label: "px.d.node", help: () => tr("px.cl.nodeHelp"), options: () => onlineNodes(view).map((name) => ({ value: name, label: clean(name) })) },
    ...rest.map((field) => ({ ...field, when: (values: FormValues) => !noTemplate(kind, values, places) && (field.when?.(values) ?? true) })),
  ];
}

/** The present systems first; the list of the command is in the order of Proxmox. */
const OS_TYPES_ORDER: readonly OsType[] = [...OS_TYPES].sort((a, b) => Number(b === "l26") - Number(a === "l26"));

/** `used` are the ids of the server. */
export function checkCreate(kind: CreateKind, values: FormValues, places: Places, used: readonly number[]): FormProblem | undefined {
  const { node = "", name, vmid = "", cores, memory, swap, storage, disk, image, bridge, address, ip = "", gateway = "", sshKey = "" } = values;
  if (!isName(name)) return problem("name", "px.e.crName");
  const id = checkNewId(vmid, used);
  if (id) return { ...id, field: "vmid" };
  const here = places(node);
  if (!isWhole(cores, 1)) return problem("cores", "px.e.crCores");
  if (!isWhole(memory, 16)) return problem("memory", "px.e.crMemory");
  if (kind === "ct" && !isWhole(swap, 0)) return problem("swap", "px.e.crSwap");
  if (!storage) return problem("storage", "px.e.crStorage");
  if (!isWhole(disk, 1)) return problem("disk", "px.e.crDisk");
  if (!here) return problem("image", "px.e.crReading");
  if (kind === "ct" && !image) return problem("image", "px.e.crTemplate");
  if (!bridge) return problem("bridge", here.bridgesFailure ? "px.cr.bridgeFailed" : "px.cr.noBridge");
  if (kind === "vm") return undefined;
  if (address === "fixed") {
    if (ip === "dhcp" || !takes(() => checkAddress(ip, null))) return problem("ip", "px.e.crIp");
    if (gateway && !takes(() => checkAddress(ip, gateway))) return problem("gateway", "px.e.crGateway");
  }
  // The value is not repeated: someone may paste the private key here.
  return sshKey && !PUBLIC_KEY_PATTERN.test(sshKey) ? problem("sshKey", "px.e.crKey") : undefined;
}

function createOptions(kind: CreateKind, values: FormValues): Options {
  const { node = "", name = "", vmid, cores = "", memory = "", swap = "", storage = "", disk = "", image, bridge = "", ostype = "", bios = "", address, ip = "", gateway, sshKey, agent, privileged, nesting, onboot, start } = values;
  const vm = kind === "vm";
  return {
    node, [vm ? "name" : "hostname"]: name, ...(vmid ? { vmid } : {}),
    ...(image ? { [vm ? "iso" : "template"]: image } : {}),
    cores, memory, ...(vm ? {} : { swap }), storage, disk, bridge,
    ...(vm ? { ostype, bios, ...(agent ? { agent: true } : {}) } : {
      ip: address === "fixed" ? ip : "dhcp", ...(address === "fixed" && gateway ? { gateway } : {}), ...(sshKey ? { "ssh-public-key": sshKey } : {}),
      ...(privileged ? { privileged: true } : {}), ...(nesting ? { nesting: true } : {}),
    }),
    ...(onboot ? { onboot: true } : {}), ...(start ? { start: true } : {}),
  };
}

/* ------------------------------------------------------------ Resources */

export const settingsValues = ({ cores, memoryMiB, swapMiB, name, description, onBoot }: GuestSettings): FormValues => ({
  cores: String(cores ?? ""), memory: String(memoryMiB), swap: String(swapMiB ?? ""), name, description: oneLine(description), onboot: onBoot ? "yes" : "",
});

export function settingsFields(row: GuestRow, config: GuestSettings): FormField[] {
  // Proxmox gives the cores of each socket and the list has the total.
  const sockets = row.type === "vm" && row.cores !== null && config.cores !== null && row.cores !== config.cores;
  const text = config.description?.trim() ?? "";
  return [
    { id: "cores", label: "px.cr.cores", help: () => (sockets ? tr("px.cf.perSocket", { n: row.cores! }) : tr(config.cores === null ? "px.cf.noLimit" : "px.cr.coresHelp")), maxLength: 9 },
    { id: "memory", label: "px.cr.memory", help: () => tr("px.cr.memoryHelp"), maxLength: 9 },
    ...(row.type === "lxc" ? [{ id: "swap", label: "px.cr.swap", help: () => tr("px.cr.swapHelp"), maxLength: 9 } satisfies FormField] : []),
    { id: "name", label: "px.f.name", help: () => tr("px.cf.nameHelp"), maxLength: Math.max(63, config.name.length) },
    { id: "description", label: "px.d.description", help: () => tr(text.includes("\n") ? "px.jb.linesHelp" : "px.cf.descriptionHelp"), maxLength: Math.max(1024, text.length) },
    { id: "onboot", label: "px.cr.onboot", help: () => tr("px.cr.onbootHelp"), options: yesNo },
  ];
}

/** What is wrong with the form. What the guest already has is no reason to refuse another change. */
export function checkSettings(before: FormValues, values: FormValues): FormProblem | undefined {
  const changed = settingsOptions(before, values);
  if (!Object.keys(changed).length) return problem("cores", "px.e.unchanged");
  if (changed.cores !== undefined && !isWhole(values.cores, 1)) return problem("cores", "px.e.crCores");
  if (changed.memory !== undefined && !isWhole(values.memory, 16)) return problem("memory", "px.e.crMemory");
  if (changed.swap !== undefined && !isWhole(values.swap, 0)) return problem("swap", "px.e.crSwap");
  return changed.name !== undefined && !isName(values.name) ? problem("name", "px.e.crName") : undefined;
}

/** Options with only what changed; empty when nothing did. */
export function settingsOptions(before: FormValues, values: FormValues): Options {
  const changed = (["cores", "memory", "swap", "name", "description", "onboot"] as const).filter((field) => values[field] !== undefined && values[field] !== before[field]);
  return Object.fromEntries(changed.map((field) => [field, field === "onboot" ? String(values.onboot === "yes") : values[field]!]));
}

/* ----------------------------------------------------------------- Disk */

/** Volumes that can grow: neither a CD drive nor a folder or device of the node, and of a known size. */
const growing = ({ disks }: ProxmoxGuestDetail): Array<GuestDisk & { sizeBytes: number }> => disks.filter((d): d is GuestDisk & { sizeBytes: number } => !d.cdrom && d.storage !== null && d.sizeBytes !== null);

const inGib = (bytes: number) => Math.round((bytes / 1024 ** 3) * 100) / 100;

/** Why there is no disk to make larger. */
export function resizeRefusal(row: GuestRow, detail?: ProxmoxGuestDetail): Failure | undefined {
  const kind = row.template ? "template-disk" : detail && !growing(detail).length ? "no-disk" : undefined;
  return kind && { kind, message: tr(`px.err.${kind}`) };
}

/** `+10` or `50`, with or without the unit, as the command takes it. */
function sizeOf(text: string | undefined): { option: string; plus: boolean; amount: number } | undefined {
  const [, plus, amount] = text?.match(/^(\+?) ?([1-9]\d{0,6}) ?(?:G|GB|GiB)?$/i) ?? [];
  return amount ? { option: `${plus}${amount}G`, plus: plus === "+", amount: Number(amount) } : undefined;
}

export const resizeSize = (values: FormValues): string => sizeOf(values.size)?.option ?? "";

export function resizeFields(detail: ProxmoxGuestDetail): FormField[] {
  const disks = growing(detail);
  const current = (values: FormValues) => disks.find((d) => d.id === values.disk) ?? disks[0]!;
  return [
    {
      id: "disk", label: "px.d.disk", help: (values) => clean(current(values).source),
      options: () => disks.map((d) => ({ value: d.id, label: [d.id, d.mountPoint && d.mountPoint !== "/" ? clean(d.mountPoint) : "", gib(inGib(d.sizeBytes))].filter(Boolean).join(" · ") })),
    },
    {
      id: "size", label: "px.cr.size", maxLength: 12,
      help: (values) => {
        const size = sizeOf(values.size);
        const now = current(values).sizeBytes / 1024 ** 3;
        const next = size && (size.plus ? now + size.amount : size.amount);
        return next && next > now ? `${gib(inGib(current(values).sizeBytes))} → ${gib(Math.round(next * 100) / 100)}` : tr("px.rz.sizeHelp");
      },
    },
  ];
}

export function checkResize(detail: ProxmoxGuestDetail, values: FormValues): FormProblem | undefined {
  const size = sizeOf(values.size);
  if (!size) return problem("size", "px.e.rzSize");
  const now = growing(detail).find((d) => d.id === values.disk)!.sizeBytes;
  return !size.plus && size.amount * 1024 ** 3 <= now ? problem("size", "px.e.rzSmall", { size: gib(inGib(now)), n: size.amount }) : undefined;
}
