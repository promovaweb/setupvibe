/**
 * Fixed machine of the documentation screenshots, one per edition.
 *
 * Every probe the TUI reads (system, machine, live sampler, Tailscale,
 * accounts, doctor, update check, virtualization host) is replaced before the
 * TUI modules load, so a frame depends only on the edition, the language and
 * the code that draws it: never on the host, the clock or the release. Each
 * edition runs in its own Bun process (see `screenshot-capture.ts`), because
 * the module mocks last for the whole process.
 */
import { mock, setSystemTime, spyOn } from "bun:test";
import { join } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import type { EditionId } from "../shared/core/app/edition.ts";
import type { Inventory } from "../shared/inventory.ts";
import type { LiveReading } from "../shared/system/live.ts";
import type { MachineInfo } from "../shared/system/info.ts";
import type { Options, Result } from "../shared/core/cli/registry.ts";

/** Version printed in the screenshots: a release does not age the images. */
export const SAMPLE_VERSION = "2.0.0";
/** Fixed clock of every frame. */
export const SAMPLE_TIME = "2026-06-15T10:15:00Z";

/** Host system each edition is drawn on. WSL is managed from the Windows host. */
const HOSTS: Record<EditionId, { system: "debian" | "omarchy" | "macos" | "windows"; name: string; version: string; platform: string; headless: boolean }> = {
  remote: { system: "debian", name: "Debian 13", version: "13", platform: "linux", headless: true },
  macos: { system: "macos", name: "macOS 15.5", version: "15.5", platform: "darwin", headless: false },
  windows: { system: "windows", name: "Windows build 26100", version: "26100", platform: "win32", headless: false },
  wsl: { system: "windows", name: "Windows build 26100", version: "26100", platform: "win32", headless: false },
  omarchy: { system: "omarchy", name: "Omarchy 4", version: "4", platform: "linux", headless: false },
  linux: { system: "debian", name: "Debian 13", version: "13", platform: "linux", headless: false },
  server: { system: "debian", name: "Debian 13", version: "13", platform: "linux", headless: true },
};

/** Behavior of the fake virtualization host, switched by the capture script between states. */
export type VirtualMode = "ready" | "empty" | "denied";

/** Instances listed by the `wsl` and `qemu` screens. */
const DISTROS = [
  { name: "Debian-A", state: "running", version: 2 },
  { name: "Debian-B", state: "stopped", version: 2 },
];
const DISTRO = { name: "Debian-A", state: "running", version: 2, defaultUser: "ana", distro: "debian",
  osRelease: 'PRETTY_NAME="Debian GNU/Linux 13 (trixie)"', remote: SAMPLE_VERSION, init: "systemd", networkMode: "mirrored" };
const VM = { name: "dev", state: "running", phase: "disk-boot", cpus: 2, memoryMiB: 4096,
  iso: "debian-13-netinst", attached: false, diskGiB: 30, disk: "/home/ana/.setupvibe/vm/dev/disk.qcow2", pid: 3721, port: 2222 };
const VMS = [VM, { ...VM, name: "lab", state: "stopped", cpus: 4, memoryMiB: 8192, pid: undefined, port: 2223 }];

/** English or Portuguese plan steps, as the host would print them for `--dry-run`. */
function planFor(provider: string, action: string, target: string | undefined): Result {
  const name = target ?? "";
  const steps: Record<string, string[]> = {
    "distro remove": [`Unregister ${name} with wsl.exe --unregister`, `Erase the virtual disk of ${name}`],
    "distro stop": [`Stop ${name} with wsl.exe --terminate`],
    "distro start": [`Start ${name} with wsl.exe -d ${name}`],
    "vm start": [`Start QEMU for ${name} with 2 CPUs and 4096 MiB`, `Forward localhost:2222 to SSH on ${name}`],
    "vm stop": [`Send ACPI shutdown to ${name}`],
    "init": provider === "wsl" ? ["Enable the Windows Subsystem for Linux and Virtual Machine Platform features", "Set WSL 2 as the default version"]
      : ["Install qemu-full, qemu-img and edk2-ovmf with pacman", "Add ana to the kvm group"],
    "vm remove": [`Stop ${name}`, `Erase /home/ana/.setupvibe/vm/${name}`],
  };
  const list = steps[action] ?? [`Run ${action} ${name}`.trim()];
  return { data: { dryRun: true, provider, action, target, steps: list.map((description, i) => ({ id: "s" + i, description })) }, text: "" };
}

/**
 * Replaces the probes and writes the data folder of the sample user `ana`.
 * Returns the data folder and a switch for the virtualization host.
 */
export async function prepareMachine(id: EditionId, dir: string) {
  process.env.TZ = "UTC";
  process.env.SETUPVIBE_LANG = "pt-BR";
  process.env.SETUPVIBE_ICONS = "0";
  process.env.NO_COLOR = "1";
  setSystemTime(new Date(SAMPLE_TIME));
  const data = join(dir, ".setupvibe");
  mkdirSync(data, { recursive: true, mode: 0o700 });
  mkdirSync(join(data, "logs"), { recursive: true });
  mkdirSync(join(dir, ".local", "bin"), { recursive: true });
  process.env.SETUPVIBE_HOME = data;
  // Names read from the environment are the sample user, never the person running the script.
  Object.assign(process.env, { HOME: dir, USERPROFILE: dir, USER: "ana", LOGNAME: "ana", USERNAME: "ana" });

  // The version is pinned before any module reads the manifest.
  const manifestModule = await import("../shared/core/app/manifest.ts");
  const fixed = Object.freeze(Object.defineProperties({}, {
    ...Object.getOwnPropertyDescriptors(manifestModule.manifest),
    version: { value: SAMPLE_VERSION, enumerable: true },
  })) as typeof manifestModule.manifest;
  mock.module("../shared/core/app/manifest.ts", () => ({ ...manifestModule, manifest: fixed }));

  const { edition, selectEdition } = await import("../shared/core/app/edition.ts");
  await import("../linux/src/edition.ts");
  await import("../server/src/edition.ts");
  await import("../omarchy/src/edition.ts");
  await import("../platforms/editions.ts");
  selectEdition(id);

  spyOn(await import("../shared/system/home.ts"), "homedir").mockReturnValue(dir);
  // The host name of the real machine never reaches a frame.
  spyOn(await import("node:os"), "hostname").mockReturnValue("oficina-" + id);
  const editions = await import("../shared/commands/edition.ts");
  spyOn(editions, "suggestedEdition").mockReturnValue(id);
  writeFileSync(join(data, "edition.json"), JSON.stringify({ schemaVersion: 1, edition: id }));
  const host = HOSTS[id];
  const { system, headless } = host;
  const detect = await import("../shared/system/detect.ts");
  spyOn(detect, "detectSystem").mockReturnValue({ system, id: system === "windows" ? "windows" : system === "macos" ? "darwin" : system,
    name: host.name, version: host.version, arch: system === "macos" ? "arm64" : "x64", headless, publicIp: false, wsl: false,
    variant: headless ? "remote-headless" : "local", ...(system === "windows" ? { windowsProduct: "WinNT" } : {}),
    ...(system === "debian" ? { distro: { distro: "debian", codename: "trixie" } } : {}) });
  spyOn(detect, "hasGraphicalSession").mockReturnValue(!headless);
  const inventory = edition().inventory as Inventory;
  const init = { done: true, at: "2026-06-15", system, prerequisites: inventory.items.filter(i => i.initOnly).map(i => i.id) };
  const sample = ["bat", "jq", "fzf", "git", "node"];
  const selection = inventory.items.filter(i => sample.includes(i.id)).slice(0, 3).map(i => ({ id: i.id, version: i.version }));
  // The WSL edition keeps its state under editions/wsl; statePath resolves the folder of each edition.
  const { statePath } = await import("../shared/state/store.ts");
  mkdirSync(statePath("logs"), { recursive: true, mode: 0o700 });
  writeFileSync(statePath("config.json"), JSON.stringify({ schemaVersion: 1, user: "ana", init }));
  writeFileSync(statePath("selection.json"), JSON.stringify({ schemaVersion: 1, items: selection }));
  writeFileSync(join(data, "settings.json"), JSON.stringify({ tui: { theme: "night", mouse: true } }));
  const logged = selection[0]?.id ?? inventory.items[0]?.id ?? "jq";
  const log = statePath("logs", "2026-06-15T09-00-00-000Z-auto.log");
  writeFileSync(log, JSON.stringify({ time: "2026-06-15T09:00:01Z", action: "install", item: logged, status: "ok" }) + "\n");

  const memTotal = 8 * 1024 ** 3, memUsed = 3 * 1024 ** 3;
  const shell = system === "windows" ? "pwsh.exe" : "/bin/zsh";
  const machine: MachineInfo = { hostname: "oficina-" + id, platform: host.platform as MachineInfo["platform"], kernel: system === "macos" ? "24.5.0" : system === "windows" ? "10.0.26100" : "6.12",
    arch: system === "macos" ? "arm64" : "x64", cpuModel: system === "macos" ? "Apple M2" : "CPU x86_64",
    cores: 4, load: [0.48, 0.38, 0.32], memTotal, memAvailable: memTotal - memUsed, swapTotal: 0, swapFree: 0, uptimeSec: 7200,
    disks: [{ mount: system === "windows" ? "C:" : "/", filesystem: system === "windows" ? "NTFS" : "/dev/vda1", sizeKb: 80000000, usedKb: 20000000, availKb: 60000000, percent: 25 }],
    interfaces: [{ name: "eth0", addresses: ["192.0.2.10"] }], hiddenInterfaces: 0, virtualization: system === "debian" ? "KVM" : "", user: "ana",
    shell, timezone: "UTC", locale: "pt_BR.UTF-8" };
  spyOn(await import("../shared/system/info.ts"), "machineInfo").mockReturnValue(machine);
  const live: LiveReading = { cpu: 12, perCore: [20, 8, 12, 8], memUsed, memTotal, swapUsed: 0, swapTotal: 0,
    load: machine.load, disks: [], temps: [], processCount: 36, uptimeSec: machine.uptimeSec,
    processes: [{ pid: 712, name: system === "windows" ? "pwsh" : "zsh", cpu: 1.2, mem: 0.2, rssKb: 16000 }],
    net: [{ name: "eth0", rxPerSec: 4096, txPerSec: 1024, rxTotal: 81920, txTotal: 20480 }],
    cpuHistory: [8, 12, 18, 9, 11, 12], memHistory: [32, 34, 35, 37] };
  await import("../shared/system/live.ts");
  mock.module("../shared/system/live.ts", () => ({ LiveSampler: class { tick() { return live; } } }));
  spyOn(await import("../shared/ops/other-manager.ts"), "otherManagerPath").mockReturnValue(undefined);
  const tailscale = await import("../shared/tailscale/status.ts");
  const node = (name: string, ip: string) => ({ HostName: name, DNSName: name + ".example.ts.net.", OS: "linux", Online: true, TailscaleIPs: [ip] });
  const network = tailscale.parseStatus(JSON.stringify({ BackendState: "Running", Version: "1.104.6", CurrentTailnet: { Name: "oficina", MagicDNSEnabled: true },
    Self: node(machine.hostname, "100.64.0.1"), Peer: { dev: node("oficina-dev", "100.64.0.2"), lab: node("oficina-lab", "100.64.0.3") } }));
  spyOn(tailscale, "collect").mockResolvedValue({ installed: true, serve: [], ...network });
  spyOn(tailscale, "runNetcheck").mockResolvedValue(undefined);
  // Serve, Funnel and the node settings of the manager editions (spec 0049): fixed, the real CLI never runs here.
  const { tailscaleTuiDeps } = await import("../shared/tui/tailscale.ts");
  tailscaleTuiDeps.managed = async () => ({ services: [], funnel: { available: false, ports: [443, 8443, 10000], listeners: [] } });
  tailscaleTuiDeps.prefs = async () => ({ settings: { acceptRoutes: false, acceptDns: true, advertiseExitNode: false, exitNode: "", exitNodeAllowLan: false,
    ssh: false, shieldsUp: false, hostname: machine.hostname, advertiseRoutes: [], autoUpdate: false }, sudoRequired: false, exitNodes: [] }) as never;
  const accounts = await import("../shared/users/accounts.ts");
  spyOn(accounts, "listAccounts").mockResolvedValue(accounts.parseAccounts(
    "ana:x:1000:1000:Ana:/home/ana:/bin/zsh\ndeploy:x:1001:1001:Deploy:/home/deploy:/bin/bash\n"));
  spyOn(accounts, "readAccountDetails").mockImplementation(async name => ({ primary: name, groups: [name, "sudo"], rules: ["(ALL : ALL) ALL"],
    password: "P", changed: "2026-06-01", expires: "never", inactive: "never", accountExpires: "never", minDays: "0", maxDays: "99999", warnDays: "7" }));
  const model = await import("../shared/tui/model.ts");
  spyOn(model, "currentGroups").mockReturnValue(["ana", "sudo"]);
  spyOn(model, "sudoWithoutPassword").mockReturnValue(false);
  const checklist = model.userChecklist;
  spyOn(model, "userChecklist").mockImplementation(probes => checklist({ ...probes, home: dir, path: join(dir, ".local", "bin") }));
  spyOn(await import("../shared/legacy/v1.ts"), "detectV1Here").mockReturnValue({ found: false, traces: [], zshrc: false, tmux: false, omarchyBlock: false, sshCopyId: false, windowsState: [] });
  const update = await import("../shared/state/update.ts");
  spyOn(update, "checkForUpdate").mockImplementation(async current => ({ current, updateAvailable: false, updateRequired: false, checkedAt: "", source: "cache" }));
  const about = await import("../shared/core/cli/commands/about.ts");
  const identity = about.aboutData();
  const executable = system === "windows" ? "C:\\Users\\ana\\.setupvibe\\bin\\setupvibe.exe" : "/usr/local/bin/setupvibe";
  const dataDir = system === "windows" ? "C:\\Users\\ana\\.setupvibe" : system === "macos" ? "/Users/ana/.setupvibe" : "/home/ana/.setupvibe";
  spyOn(about, "aboutData").mockReturnValue({ ...identity, version: SAMPLE_VERSION, executable, runtime: "Bun 1.4.5", pid: 1234,
    platform: system === "windows" ? "win32-x64" : system === "macos" ? "darwin-arm64" : "linux-x64", dataDir });
  spyOn(about, "systemSummary").mockReturnValue(`${host.name} · ${system === "macos" ? "arm64" : "x64"}`);
  spyOn(await import("../shared/core/cli/commands/doctor.ts"), "collectDoctorChecks").mockReturnValue({ ok: true, checks: [
    { name: "bun", status: "ok", detail: "1.4.5; minimum 1.4.4" }, { name: "settings", status: "ok", detail: "Readable JSON object" }] });
  const maintenance = await import("../shared/ops/maintenance.ts");
  const home = system === "windows" ? "C:\\Users\\ana" : system === "macos" ? "/Users/ana" : "/home/ana";
  const findings = maintenance.setupvibeFindings({ inventory, init: { ...init, version: SAMPLE_VERSION }, selection, rcHasBlock: false,
    supported: undefined, home, exists: path => path === home + "/.local/bin", variant: headless ? "remote-headless" : "local",
    // Fixed PATH lookup and setting: the Omarchy PATH findings (spec 0080) must not depend on the host that draws the frames.
    which: cmd => `${home}/.local/bin/${cmd}`, exposePhp: true });
  const commands = await import("../shared/commands/maintenance.ts");
  spyOn(commands, "machineFindings").mockReturnValue(findings);
  spyOn(commands, "doctorFindings").mockResolvedValue(findings);

  // The `wsl` and `qemu` screens call the host through executeVirtual; the fake host answers per mode.
  let mode: VirtualMode = "ready";
  // A held gate keeps the next real action running, so the progress state stays on screen.
  let gate: Promise<void> | undefined;
  const virtualization = await import("../shared/commands/virtualization.ts");
  spyOn(virtualization, "executeVirtual").mockImplementation((async (provider: string, path: string[], args: string[] = [], options: Options = {}) => {
    const wsl = provider === "wsl";
    if (path[0] === "doctor") return { data: mode === "denied" ? (wsl ? { ready: false } : { kvm: false, ready: false }) : wsl ? { ready: true } : { ready: true, kvm: true }, text: "" };
    if (path[1] === "list") {
      if (mode === "denied") {
        const { AppError } = await import("../shared/core/app/errors.ts");
        const { ExitCode } = await import("../shared/core/app/exit-codes.ts");
        throw new AppError(ExitCode.PERMISSION, wsl ? "Access denied" : "KVM");
      }
      return { data: { items: mode === "empty" ? [] : wsl ? DISTROS : VMS }, text: "" };
    }
    if (options["dry-run"]) return planFor(provider, path.join(" "), args[0]);
    if (path[1] === "status" || path[1] === "info") return { data: wsl ? { ...DISTRO, name: args[0] ?? DISTRO.name } : { ...VM, name: args[0] ?? VM.name }, text: "" };
    if (gate) await gate;
    const target = args[0] ?? "";
    return { data: wsl ? { ...DISTRO, name: target, state: path[1] === "stop" ? "stopped" : "running" } : { ...VM, name: target, state: path[1] === "stop" ? "stopped" : "running" }, text: "" };
  }) as typeof virtualization.executeVirtual);

  return {
    data,
    setVirtual: (next: VirtualMode) => { mode = next; },
    holdVirtual: () => {
      const { promise, resolve } = Promise.withResolvers<void>();
      gate = promise;
      return () => { gate = undefined; resolve(); };
    },
  };
}
