/**
 * Actions of the `wsl` and `qemu` screens, translated into calls to
 * `executeVirtual`.
 *
 * Every action points at an entry of `VIRTUAL_ACTIONS`
 * (shared/commands/virtualization.ts), the same table the CLI and the MCP
 * server use. From that entry come whether the action has a `--dry-run`
 * preview, whether it needs a terminal (shell and console) and whether it
 * only reads (no lock among its exit codes). The screen adds the title, the
 * fields it asks for and the warning shown in the plan.
 */
import { VIRTUAL_ACTIONS, type VirtualProvider } from "../commands/virtualization.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { tr, type TextKey } from "./i18n.ts";

export type Provider = VirtualProvider;

/** One value the screen asks before the plan. `arg` fields are positional arguments; the rest are options. */
export interface VirtualField {
  key: string;
  title: string;
  initial?: string;
  optional?: boolean;
}

export interface VirtualAction {
  /** Stable id of the menu entry (two entries may share a path). */
  id: string;
  title: string;
  /** Command path below the provider root, a key of `VIRTUAL_ACTIONS`. */
  path: string[];
  args?: string[];
  options?: Record<string, boolean | string>;
  fields?: VirtualField[];
  warning?: string;
  /** The action accepts `--dry-run`: the plan shown before the confirmation is its real preview. */
  dryRun: boolean;
  /** Needs the terminal (shell, console): the TUI suspends while it runs. */
  interactive: boolean;
  /** Only reads: runs without a plan or confirmation. */
  readOnly: boolean;
}

type Draft = Omit<VirtualAction, "dryRun" | "interactive" | "readOnly">;

/** Fills the flags from the action table, so the TUI never drifts from the CLI. */
function complete(provider: Provider, draft: Draft): VirtualAction {
  const spec = VIRTUAL_ACTIONS[provider][draft.path.join(" ")];
  if (!spec) throw new Error(`Unknown ${provider} action: ${draft.path.join(" ")}`);
  const interactive = spec.tty === true;
  return { ...draft, dryRun: spec.dryRun === true, interactive, readOnly: !interactive && !spec.exitCodes.includes(ExitCode.LOCKED) };
}

const text = (key: TextKey) => tr(key);

/**
 * Menu of the screen. With `name`, the actions on that instance come first;
 * the target is fixed from the start, so the plan and the confirmation act on
 * the instance that was selected, even after the list is filtered.
 */
export function virtualActions(provider: Provider, name?: string): VirtualAction[] {
  const wsl = provider === "wsl";
  const group = wsl ? "distro" : "vm";
  const instance: VirtualField = { key: "arg", title: text("vm.f.name") };
  const file: VirtualField = { key: "arg", title: text("vm.f.file") };
  const user: VirtualField = { key: "user", title: text("vm.f.user") };
  const target = (id: string, title: string, verb: string, extra: Partial<Draft> = {}): Draft =>
    ({ id, title, path: [group, verb], args: [name!], ...extra });
  const drafts: Draft[] = [];
  if (name) {
    drafts.push(
      target("status", text("vm.a.status"), "status"),
      target("start", wsl ? text("vm.a.start") : text("vm.a.start.qemu"), "start"),
      target("stop", text("vm.a.stop"), "stop"),
      target(wsl ? "shell" : "console", wsl ? text("vm.a.shell") : text("vm.a.console"), wsl ? "shell" : "console"),
      target("provision", text("vm.a.provision"), "provision", {
        fields: wsl ? [user] : [user, { key: "host-key", title: text("vm.f.hostKey"), optional: true },
          { key: "identity", title: text("vm.f.identity"), optional: true }],
      }),
      wsl ? target("export", text("vm.a.export"), "export", { fields: [file] }) : target("eject", text("vm.a.eject"), "eject"),
      ...(wsl ? [] : [target("rekey", text("vm.a.rekey"), "rekey", {
        fields: [{ key: "host-key", title: text("vm.f.newHostKey") }], options: { confirm: name! }, warning: text("vm.w.rekey"),
      })]),
      target("remove", wsl ? text("vm.a.remove.wsl") : text("vm.a.remove.qemu"), "remove", {
        options: { confirm: name! }, warning: wsl ? text("vm.w.remove.wsl") : text("vm.w.remove.qemu"),
      }),
    );
    if (!wsl) drafts.push(target("remove-disk", text("vm.a.removeDisk"), "remove", {
      options: { confirm: name!, "delete-disk": true }, warning: text("vm.w.removeDisk"),
    }));
  }
  drafts.push(
    { id: "doctor", title: text("vm.a.doctor"), path: ["doctor"] },
    { id: "init", title: text("vm.a.init"), path: ["init"], warning: wsl ? text("vm.w.init.wsl") : text("vm.w.init.qemu") },
  );
  if (wsl) {
    drafts.push(
      { id: "images", title: text("vm.a.images"), path: ["distro", "list"], options: { available: true } },
      { id: "install", title: text("vm.a.install"), path: ["distro", "install"], fields: [{ ...instance, initial: "Debian" }] },
      { id: "import", title: text("vm.a.import"), path: ["distro", "import"], fields: [instance, file, { key: "dir", title: text("vm.f.dir") }] },
    );
  } else {
    drafts.push(
      { id: "iso-list", title: text("vm.a.isoList"), path: ["iso", "list"] },
      { id: "iso-fetch", title: text("vm.a.isoFetch"), path: ["iso", "fetch"], args: ["debian"] },
      { id: "create", title: text("vm.a.create"), path: ["vm", "create"], fields: [instance,
        { key: "iso", title: text("vm.f.iso"), initial: "debian" }, { key: "cpus", title: text("vm.f.cpus"), initial: "2" },
        { key: "memory", title: text("vm.f.memory"), initial: "4G" }, { key: "disk", title: text("vm.f.disk"), initial: "30G" }] },
    );
  }
  return drafts.map((draft) => complete(provider, draft));
}

/** Splits positional arguments from options; values are passed as they are, never through a shell. */
export function virtualRequest(action: VirtualAction, values: readonly string[]) {
  const args = [...(action.args ?? [])];
  const options: Record<string, boolean | string> = { ...action.options };
  action.fields?.forEach((field, i) => {
    const value = values[i] ?? field.initial ?? "";
    if (field.key === "arg") args.push(value);
    else if (value || !field.optional) options[field.key] = value;
  });
  return { path: action.path, args, options };
}

/** The equivalent CLI command, shown in the plan; values with spaces or symbols are quoted. */
export function commandLine(provider: Provider, action: VirtualAction, values: readonly string[], dryRun = false): string {
  const { path, args, options } = virtualRequest(action, values);
  const argv = [manifest.bin, ...(provider === "wsl" ? ["wsl"] : ["omarchy", "qemu"]), ...path, ...args];
  for (const [key, value] of Object.entries(options)) {
    argv.push("--" + key);
    if (typeof value === "string") argv.push(value);
  }
  if (dryRun) argv.push("--dry-run");
  return argv.map((v) => /^[a-zA-Z0-9._/:=@+-]+$/.test(v) ? v : JSON.stringify(v)).join(" ");
}
