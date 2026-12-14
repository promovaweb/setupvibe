/**
 * Turns the data returned by the WSL and QEMU adapters into the rows of the
 * detail panel: a dim label in a fixed column and the value in full color,
 * with the state as symbol, color and word. Receipts and raw JSON stay out of
 * the panel; a special return without known fields falls back to the text of
 * the command.
 */
import type { Result } from "../core/cli/registry.ts";
import { tr, type TextKey } from "./i18n.ts";
import type { Provider } from "./virtual-actions.ts";

/** Strips ANSI sequences and control characters from host text before it reaches the screen. */
export const clean = (text: string) => Bun.stripANSI(text).replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, "");

/** Tone of a value: the theme color it is drawn with. */
export type Tone = "ok" | "warn" | "error" | "dim" | undefined;

/** State of an instance as symbol, word and tone. */
export function stateOf(state: string): { symbol: string; word: string; tone: Tone } {
  if (state === "running") return { symbol: "●", word: tr("vm.state.running"), tone: "ok" };
  if (state === "stopped") return { symbol: "○", word: tr("vm.state.stopped"), tone: "dim" };
  if (state === "absent") return { symbol: "○", word: tr("vm.state.absent"), tone: "dim" };
  return { symbol: "!", word: clean(state), tone: "warn" };
}

/** `● ativa`, `○ parada`. */
export const stateLabel = (state: string) => { const s = stateOf(state); return s.symbol + " " + s.word; };

export interface DetailRow { label: string; value: string; tone?: Tone }
/** Rows of a key/value table, or the text to show as it is. */
export type Detail = { rows: DetailRow[] } | { text: string };

const record = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};

function valueText(value: unknown): string {
  if (typeof value === "string" && value) return clean(value);
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? tr("vm.d.yes") : tr("vm.d.no");
  return tr("vm.d.unknown");
}

const message = (result: Result) => clean(typeof result.text === "string" ? result.text : result.text());

/** Detail of a result: status, doctor, lists, removal and export. */
export function resultDetail(provider: Provider, result: Result): Detail {
  const data = record(result.data);
  if (result.code) return { text: message(result) };
  const rows: DetailRow[] = [];
  const add = (key: TextKey | string, value: unknown, tone?: Tone) => {
    if (value === undefined) return;
    rows.push({ label: key.startsWith("vm.") ? tr(key as TextKey) : key, value: valueText(value), tone: value === null ? "dim" : tone });
  };
  if (Array.isArray(data.items)) {
    if (!data.items.length) return { text: tr("vm.d.noItems") };
    return { rows: data.items.map(record).map((item) => {
      const extra = [item.description, typeof item.bytes === "number" ? (item.bytes / 2 ** 20).toFixed(0) + " MiB" : undefined,
        typeof item.state === "string" ? stateLabel(item.state) : undefined].filter((x) => typeof x === "string" && x) as string[];
      return { label: valueText(item.name), value: extra.map(clean).join("  ") || "—", tone: item.state === "running" ? "ok" : undefined };
    }) };
  }
  if (typeof data.state === "string") {
    const state = stateOf(data.state);
    add("vm.d.instance", data.name);
    rows.push({ label: tr("vm.d.state"), value: state.symbol + " " + state.word, tone: state.tone });
    if (provider === "wsl") {
      const os = typeof data.osRelease === "string" ? data.osRelease.match(/^PRETTY_NAME="?([^"\n]+)"?$/m)?.[1] : undefined;
      add("vm.d.distro", os || data.distro || null);
      add("vm.d.wslVersion", data.version);
      add("vm.d.user", data.defaultUser ?? (typeof data.defaultUid === "number" ? "UID " + data.defaultUid : data.user ?? null));
      if (data.networkMode !== undefined) add("vm.d.network", data.networkMode);
      add("Remote", data.remote ?? null);
      if (data.init !== undefined) add("PID 1", data.init);
    } else {
      const phases: Record<string, TextKey> = { installer: "vm.phase.installer", "disk-boot": "vm.phase.diskBoot", provisioned: "vm.phase.provisioned", "disk-preserved": "vm.phase.diskPreserved" };
      const phase = phases[String(data.phase)];
      add("vm.d.phase", phase ? tr(phase) : data.phase ?? null);
      add("vCPUs", data.cpus);
      add("vm.d.memory", data.memoryMiB);
      add("ISO", data.iso ?? null);
      add("vm.d.isoAttached", data.attached ?? null);
      add("vm.d.disk", data.diskGiB);
      add("vm.d.diskFile", data.disk ?? null);
      add("PID", data.pid ?? "—");
      add("SSH", data.port ? "127.0.0.1:" + data.port : null);
      add("Remote", record(data.remote).version ?? null);
    }
  } else if ("kvm" in data) {
    rows.push({ label: "KVM", value: data.kvm ? tr("vm.d.available") : tr("vm.d.kvmMissing"), tone: data.kvm ? "ok" : "warn" });
    const missing = Array.isArray(data.missing) ? data.missing.map(String) : null;
    add("vm.d.missing", missing ? missing.join(", ") || "—" : null, missing?.length ? "warn" : undefined);
    add("vCPUs", data.cpus);
    add("vm.d.memory", data.memoryMiB);
    add("vm.d.freeDisk", data.diskGiB);
    if (typeof data.ready === "boolean") add("vm.d.ready", data.ready, data.ready ? "ok" : "warn");
  } else if ("firmware" in data) {
    add("vm.d.virtualization", data.firmware);
    add("vm.d.hypervisor", data.hypervisor);
    add("vm.d.installed", data.installed, data.installed === false ? "warn" : undefined);
    add("vm.d.ready", data.ready, data.ready ? "ok" : "warn");
    add("vm.d.reboot", data.reboot, data.reboot ? "warn" : undefined);
    add("vm.d.version", data.version ?? null);
    add("vm.d.state", data.status ?? null);
  } else if ("previous" in data && "current" in data) {
    // Result of qemu vm rekey: the old and the new fingerprint of the pinned SSH host key.
    add("vm.d.instance", data.name);
    add("vm.d.previousKey", record(data.previous).fingerprint ?? null);
    add("vm.d.currentKey", record(data.current).fingerprint ?? null, "ok");
    add("vm.d.keyChanged", data.changed, data.changed ? "ok" : "dim");
  } else if (data.removed === true) {
    add("vm.d.removed", data.name, "ok");
    if ("diskPreserved" in data) {
      add("vm.d.diskPreserved", data.diskPreserved);
      add("vm.d.diskFile", data.disk ?? null);
    }
  } else if (data.file || data.path) {
    add("vm.d.name", data.name ?? null);
    add("vm.d.file", data.file || data.path);
    if (data.sha256) add("SHA-256", data.sha256);
  } else {
    return { text: message(result) };
  }
  return { rows };
}

/** Plain text of a detail, aligned in two columns (tests and the result log). */
export function detailText(detail: Detail): string {
  if ("text" in detail) return detail.text;
  const width = Math.max(0, ...detail.rows.map((row) => row.label.length));
  return detail.rows.map((row) => row.label.padEnd(width) + "  " + row.value).join("\n");
}

/** Steps of a `--dry-run` result: `{ dryRun: true, steps: [{ description }] }`. */
export function planSteps(data: unknown): string[] | undefined {
  const plan = record(data);
  if (plan.dryRun !== true || !Array.isArray(plan.steps)) return undefined;
  return plan.steps.map((step) => clean(String(record(step).description ?? "")));
}
