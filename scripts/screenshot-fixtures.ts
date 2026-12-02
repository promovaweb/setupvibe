/** Sondas locais substituídas antes de carregar os módulos da TUI. Cada edição usa um processo isolado. */
import { mock, setSystemTime, spyOn } from "bun:test";
import { join } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import { edition, selectEdition, type EditionId } from "../shared/core/app/edition.ts";
import type { Inventory } from "../shared/inventory.ts";
import type { LiveReading } from "../shared/system/live.ts";
import type { MachineInfo } from "../shared/system/info.ts";
import "../desktop/src/edition.ts";
import "../server/src/edition.ts";
import "../omarchy/src/edition.ts";

export async function prepareMachine(id: EditionId, dir: string) {
  selectEdition(id);
  process.env.TZ = "UTC";
  process.env.SETUPVIBE_LANG = "pt-BR";
  process.env.SETUPVIBE_ICONS = "0";
  process.env.NO_COLOR = "1";
  setSystemTime(new Date("2026-06-15T10:15:00Z"));
  const data = join(dir, ".setupvibe");
  mkdirSync(data, { mode: 0o700 });
  mkdirSync(join(data, "logs"), { recursive: true });
  mkdirSync(join(dir, ".local", "bin"), { recursive: true });
  process.env.SETUPVIBE_HOME = data;
  spyOn(await import("../shared/system/home.ts"), "homedir").mockReturnValue(dir);
  const system: "omarchy" | "debian" = id === "omarchy" ? "omarchy" : "debian";
  const headless = id === "server" || id === "remote";
  const detect = await import("../shared/system/detect.ts");
  spyOn(detect, "detectSystem").mockReturnValue({ system, id: system, name: system === "omarchy" ? "Omarchy 4" : "Debian 13",
    version: system === "omarchy" ? "4" : "13", arch: "x64", headless, publicIp: false, wsl: false, variant: headless ? "remote-headless" : "local" });
  spyOn(detect, "hasGraphicalSession").mockReturnValue(!headless);
  const inventory = edition().inventory as Inventory;
  const init = { done: true, at: "2026-06-15", system, prerequisites: inventory.items.filter(i => i.initOnly).map(i => i.id) };
  const selection = inventory.items.filter(i => ["bat", "jq", "fzf"].includes(i.id)).map(i => ({ id: i.id, version: i.version }));
  writeFileSync(join(data, "config.json"), JSON.stringify({ schemaVersion: 1, user: "ana", init }));
  writeFileSync(join(data, "selection.json"), JSON.stringify({ schemaVersion: 1, items: selection }));
  writeFileSync(join(data, "settings.json"), JSON.stringify({ tui: { theme: "terminal" } }));
  const log = join(data, "logs", "2026-06-15T09-00-00-000Z-auto.log");
  writeFileSync(log, JSON.stringify({ time: "2026-06-15T09:00:01Z", action: "install", item: "jq", status: "ok" }) + "\n");

  const memTotal = 8 * 1024 ** 3, memUsed = 3 * 1024 ** 3;
  const machine: MachineInfo = { hostname: "oficina-" + id, platform: "linux", kernel: "6.12", arch: "x64", cpuModel: "CPU x86_64",
    cores: 4, load: [0.48, 0.38, 0.32], memTotal, memAvailable: memTotal - memUsed, swapTotal: 0, swapFree: 0, uptimeSec: 7200,
    disks: [{ mount: "/", filesystem: "/dev/vda1", sizeKb: 80000000, usedKb: 20000000, availKb: 60000000, percent: 25 }],
    interfaces: [{ name: "eth0", addresses: ["192.0.2.10"] }], hiddenInterfaces: 0, virtualization: "KVM", user: "ana",
    shell: "/bin/zsh", timezone: "UTC", locale: "pt_BR.UTF-8" };
  spyOn(await import("../shared/system/info.ts"), "machineInfo").mockReturnValue(machine);
  const live: LiveReading = { cpu: 12, perCore: [20, 8, 12, 8], memUsed, memTotal, swapUsed: 0, swapTotal: 0,
    load: machine.load, disks: [], temps: [], processCount: 36, uptimeSec: machine.uptimeSec,
    processes: [{ pid: 712, name: "zsh", cpu: 1.2, mem: 0.2, rssKb: 16000 }],
    net: [{ name: "eth0", rxPerSec: 4096, txPerSec: 1024, rxTotal: 81920, txTotal: 20480 }],
    cpuHistory: [8, 12, 18, 9, 11, 12], memHistory: [32, 34, 35, 37] };
  await import("../shared/system/live.ts");
  mock.module("../shared/system/live.ts", () => ({ LiveSampler: class { tick() { return live; } } }));
  spyOn(await import("../shared/ops/other-manager.ts"), "otherManagerPath").mockReturnValue(undefined);
  const tailscale = await import("../shared/tailscale/status.ts");
  const node = (name: string, ip: string) => ({ HostName: name, DNSName: name + ".example.ts.net.", OS: "linux", Online: true, TailscaleIPs: [ip] });
  const network = tailscale.parseStatus(JSON.stringify({ BackendState: "Running", Version: "1.104.6", CurrentTailnet: { Name: "oficina", MagicDNSEnabled: true },
    Self: node(machine.hostname, "100.64.0.1"), Peer: { dev: node("oficina-dev", "100.64.0.2") } }));
  spyOn(tailscale, "collect").mockResolvedValue({ installed: true, serve: [], ...network });
  spyOn(tailscale, "runNetcheck").mockResolvedValue(undefined);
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
  spyOn(about, "aboutData").mockReturnValue({ ...identity, executable: "/usr/local/bin/setupvibe", runtime: "Bun 1.4.5", pid: 1234, platform: "linux-x64", dataDir: "/home/ana/.setupvibe" });
  spyOn(await import("../shared/core/cli/commands/doctor.ts"), "collectDoctorChecks").mockReturnValue({ ok: true, checks: [
    { name: "bun", status: "ok", detail: "1.4.5; minimum 1.4.4" }, { name: "settings", status: "ok", detail: "Readable JSON object" }] });
  const maintenance = await import("../shared/ops/maintenance.ts");
  const findings = maintenance.setupvibeFindings({ inventory, init: { ...init, version: identity.version }, selection, rcHasBlock: false,
    supported: undefined, home: "/home/ana", exists: path => path === "/home/ana/.local/bin", variant: headless ? "remote-headless" : "local" });
  const commands = await import("../shared/commands/maintenance.ts");
  spyOn(commands, "machineFindings").mockReturnValue(findings);
  spyOn(commands, "doctorFindings").mockResolvedValue(findings);
  return data;
}
