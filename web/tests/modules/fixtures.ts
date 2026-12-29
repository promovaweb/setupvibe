/** Data of the module tests of the web (spec 0034), in the shapes the API of spec 0031 answers. */
import type { ItemInfo, BundleDetails, BundleItem, BundlesData, AccountDetails, DockerStackCandidatesResult, DockerStackDetail, DockerStackGraph, DoctorData, InventoryData, LogEvent, MachineData, MachineLive, NetcheckResult, ProxmoxBackupJob, ProxmoxBackupJobData, ProxmoxBackupJobsData, ProxmoxBackupsData, ProxmoxBridgesData, ProxmoxCatalogData, ProxmoxCloudInit, ProxmoxCloudInitDump, ProxmoxCloudInitDumpType, ProxmoxGuestSettings, ProxmoxImagesData, ProxmoxInterface, ProxmoxInterfaceData, ProxmoxJobNodeResult, ProxmoxNetworkData, ProxmoxJobRunPlan, ProxmoxNewStorage, ProxmoxStorageCreated, ProxmoxStorageData, ProxmoxStorageDefinition, ProxmoxStoragesData, ProxmoxStorageUse, ProxmoxUncoveredData, ProxmoxConnection, ProxmoxData, ProxmoxGuest, ProxmoxGuestConsole, ProxmoxGuestData, ProxmoxNodeConsole, ProxmoxSnapshotsData, QemuData, QemuVm, TailscaleData, TailscalePrefs, TailscalePeer, UsersData } from "../../src/lib/types.ts";
import type { ProxmoxAccessGroup, ProxmoxAccessReads, ProxmoxAccessRole, ProxmoxAccessRoleData, ProxmoxAccessToken, ProxmoxAccessUser, ProxmoxAccessUserData, ProxmoxAclEntry, ProxmoxEffectiveData, ProxmoxNewToken, ProxmoxNewUser, ProxmoxRealm, ProxmoxTokenCreated, ProxmoxUserCreated } from "../../src/lib/types.ts";
import type { ProxmoxClusterNode, ProxmoxClusterOptionName, ProxmoxClusterReads, ProxmoxClusterStatus, ProxmoxHaGroup, ProxmoxHaResource, ProxmoxHaStatus } from "../../src/lib/types.ts";
import type { ProxmoxFirewallAlias, ProxmoxFirewallFilter, ProxmoxFirewallGroupData, ProxmoxFirewallIpsetData, ProxmoxFirewallLevel, ProxmoxFirewallMacro, ProxmoxFirewallReads, ProxmoxFirewallRule, ProxmoxFirewallUse, ProxmoxIpsetEntry, ProxmoxPortExposure } from "../../src/lib/types.ts";
import type { ProxmoxDisk, ProxmoxDiskData, ProxmoxDiskDetail, ProxmoxDiskIdentity, ProxmoxDiskPoolData, ProxmoxDiskPoolDetail, ProxmoxDiskPoolKind, ProxmoxDiskPoolsData, ProxmoxDisksData, ProxmoxSmartAttribute } from "../../src/lib/types.ts";
import type { ProxmoxImage, ProxmoxImageTarget, ProxmoxImageTargetsData, ProxmoxNewSnippet, ProxmoxSnippet, ProxmoxSnippetContentData, ProxmoxSnippetsData, ProxmoxSnippetSaved, ProxmoxUploadPlan } from "../../src/lib/types.ts";
import type { ProxmoxNodeCertificate, ProxmoxNodeDetail, ProxmoxNodeGuest, ProxmoxNodeReads, ProxmoxNodeService, ProxmoxNodeTask, ProxmoxNodeTaskDetail, ProxmoxNodeUpdate } from "../../src/lib/types.ts";
import type { ProxmoxMetricHistory, ProxmoxMetricName, ProxmoxMetricReads, ProxmoxMetricSeries, ProxmoxStorageForecast, ProxmoxTimeframe, ProxmoxTopConsumer, ProxmoxTopMetric } from "../../src/lib/types.ts";
import type { AnsibleCheck, AnsibleDocPart, AnsibleEvent, AnsibleFileChange, AnsibleFinding, AnsibleGalaxyItem, AnsibleGroup, AnsibleHost, AnsibleHostCheck, AnsibleHostFacts, AnsibleHostStatus, AnsibleHostSummary, AnsibleKey, AnsibleLintFinding, AnsibleLintReport, AnsibleLintResult, AnsibleModuleData, AnsibleModuleOption, AnsibleModuleSummary, AnsiblePlaybook, AnsibleProjectDetail, AnsibleRun, AnsibleSecret, AnsibleTask, AnsibleTemplate, AnsibleVariable, CliEnvelope } from "../../src/lib/types.ts";
import bundleCatalog from "../../../shared/bundles.json" with { type: "json" };
import batGuide from "../../../shared/guides/bat.json" with { type: "json" };
import buildDepsGuide from "../../../shared/guides/build-deps.json" with { type: "json" };

const bundleDetailsOf = (id: string): BundleDetails | undefined =>
  (bundleCatalog.bundles as Array<{ id: string; aliases?: string[]; details?: BundleDetails }>).find((b) => b.id === id || b.aliases?.includes(id))?.details;

export const SSH_KEY = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIGq2n1Xb0pY3rT5uV7wX9zA1bC3dE5fG7hI9jK1lM3nO ana@notebook";

const item = (id: string, status: string, version: string, installed?: string, extra: Record<string, unknown> = {}) => ({
  id,
  name: id[0]!.toUpperCase() + id.slice(1),
  description: { en: `${id} in English`, "pt-BR": `${id} em português` },
  version,
  status,
  method: "native",
  ...(installed ? { installed } : {}),
  ...extra,
});

/** Server edition: 3 installed, 1 outdated and 1 failed. */
export function inventory(): InventoryData {
  return {
    system: "debian",
    categories: [
      {
        id: "devops",
        title: "DevOps",
        counts: { installed: 3, outdated: 0, failed: 1, available: 1, other: 0, markable: 5 },
        items: [
          item("docker", "failed", "27.1.0", "27.0.0", { homepage: "https://www.docker.com" }),
          item("btop", "installed", "1.4.0", "1.4.0"),
          item("kubectl", "installed", "1.31.0", "1.31.0"),
          item("helm", "installed", "3.16.0", "3.16.0"),
          item("jq", "available", "1.7.1"),
        ],
      },
      {
        id: "languages",
        title: "Languages",
        counts: { installed: 0, outdated: 1, failed: 0, available: 0, other: 0, markable: 1 },
        items: [item("node", "outdated", "24.1.0", "22.9.0", { method: "mise node" })],
      },
    ],
  };
}

const bundleItem = (
  id: string,
  name: string,
  description: { en: string; "pt-BR": string },
  status: string,
  version: string,
  installed?: string,
  method = "mise",
): BundleItem => ({ id, name, description, status, version, method, counted: true, ...(installed ? { installed } : {}) });

/** Four kits in the four states (spec 0051 / spec 0058): complete, partial, missing and attention. */
export function bundles(): BundlesData {
  return {
    system: "debian",
    bundles: [
      {
        id: "base",
        name: { en: "Base", "pt-BR": "Base" },
        description: { en: "Productive terminal with zsh, tmux and fast search.", "pt-BR": "Terminal produtivo com zsh, tmux e busca rápida." },
        details: bundleDetailsOf("base"),
        icon: "terminal",
        items: [
          bundleItem("zsh", "zsh", { en: "Interactive shell with completions and plugins.", "pt-BR": "Shell interativo com autocompletar e plugins." }, "installed", "5.9", "5.9", "native"),
          bundleItem("tmux", "tmux", { en: "Terminal multiplexer for persistent sessions.", "pt-BR": "Multiplexador de terminal para sessões persistentes." }, "installed", "3.5", "3.5", "native"),
          bundleItem("jq", "jq", { en: "Command-line JSON processor.", "pt-BR": "Processador de JSON na linha de comando." }, "installed", "1.7.1", "1.7.1", "native"),
        ],
        total: 3,
        done: 3,
        missing: [],
        outdated: [],
        failed: [],
        state: "complete",
      },
      {
        id: "laravel",
        name: { en: "Laravel", "pt-BR": "Laravel" },
        description: { en: "PHP and Laravel stack with Composer, official installer and pnpm.", "pt-BR": "Stack PHP e Laravel com Composer, instalador oficial e pnpm." },
        details: bundleDetailsOf("laravel"),
        icon: "php",
        items: [
          bundleItem("php", "PHP", { en: "PHP runtime managed by mise with Laravel extensions.", "pt-BR": "Runtime PHP gerenciado pelo mise com extensões do Laravel." }, "installed", "8.4.1", "8.4.1", "mise php"),
          bundleItem("composer", "Composer", { en: "Dependency manager for PHP projects.", "pt-BR": "Gerenciador de dependências para projetos PHP." }, "available", "2.8.4", undefined, "installer"),
          bundleItem("laravel-installer", "Laravel Installer", { en: "Official CLI to scaffold new Laravel apps.", "pt-BR": "CLI oficial para criar novos projetos Laravel." }, "available", "5.11.0", undefined, "composer"),
          bundleItem("pnpm", "pnpm", { en: "Fast, disk-space efficient package manager.", "pt-BR": "Gerenciador de pacotes rápido e econômico em disco." }, "available", "10.0.0", undefined, "mise pnpm"),
        ],
        total: 4,
        done: 1,
        missing: ["composer", "laravel-installer", "pnpm"],
        outdated: [],
        failed: [],
        state: "partial",
      },
      {
        id: "go",
        name: { en: "Go", "pt-BR": "Go" },
        description: { en: "Go toolchain managed by mise with build dependencies for cgo.", "pt-BR": "Toolchain Go gerenciado pelo mise com dependências de compilação para cgo." },
        details: bundleDetailsOf("go"),
        icon: "go",
        items: [
          bundleItem("go", "Go", { en: "Go compiler and standard toolchain via mise.", "pt-BR": "Compilador Go e toolchain padrão via mise." }, "available", "1.24.0", undefined, "mise go"),
        ],
        total: 1,
        done: 0,
        missing: ["go"],
        outdated: [],
        failed: [],
        state: "missing",
      },
      {
        id: "javascript",
        name: { en: "Node and JavaScript", "pt-BR": "Node e JavaScript" },
        description: { en: "JavaScript and TypeScript runtimes: Node.js LTS and Bun.", "pt-BR": "Runtimes JavaScript e TypeScript: Node.js LTS e Bun." },
        details: bundleDetailsOf("javascript"),
        icon: "node",
        items: [
          bundleItem("node", "Node.js", { en: "JavaScript runtime on the LTS release line.", "pt-BR": "Runtime JavaScript na linha LTS." }, "outdated", "24.1.0", "22.9.0", "mise node"),
          bundleItem("bun", "Bun", { en: "All-in-one JavaScript runtime, bundler and test runner.", "pt-BR": "Runtime JavaScript, bundler e executor de testes integrado." }, "installed", "1.4.5", "1.4.5", "installer"),
        ],
        total: 2,
        done: 1,
        missing: [],
        outdated: ["node"],
        failed: [],
        state: "attention",
      },
    ],
  };
}

export function users(): UsersData {
  return {
    accounts: [
      { name: "luiz", uid: 1000, gid: 1000, gecos: "Luiz", home: "/home/luiz", shell: "/bin/zsh", groups: ["luiz", "sudo"], sudo: "nopasswd" },
      { name: "ana", uid: 1001, gid: 1001, gecos: "Ana", home: "/home/ana", shell: "/bin/bash", groups: ["ana", "docker"], sudo: "none" },
    ],
    checklist: [
      { label: "sudo or wheel group", ok: true, detail: "yes", group: "permissions" },
      { label: "sudo without password", ok: false, detail: "unavailable without a password", group: "permissions" },
      { label: "~/.setupvibe is 700", ok: true, detail: "yes", group: "folders" },
      { label: "init completed", ok: false, detail: "run setupvibe init", group: "setupvibe" },
    ],
    pending: 2,
  };
}

export function accountDetails(): Record<string, AccountDetails> {
  return {
    ana: { name: "ana", uid: 1001, gid: 1001, gecos: "Ana", home: "/home/ana", shell: "/bin/bash", primary: "ana", groups: ["ana", "docker"], rules: ["(ALL : ALL) ALL"], passwordStatus: "P", changed: "Dec 01, 2026", expires: "Mar 01, 2027", maxDays: "90", warnDays: "7" },
  };
}

/** 1 problem, 2 warnings (one with a safe fix) and 10 passed checks. */
export function doctor(): DoctorData {
  return {
    ok: false,
    findings: [
      { id: "web-fail", level: "fail", text: "prerequisites pending: curl, git", fix: "setupvibe init" },
      { id: "web-safe", level: "warn", text: "the shell block is missing", fix: "setupvibe shell apply", safe: true },
      { id: "web-choice", level: "warn", text: "two copies of node in the PATH", fix: "setupvibe remove node --external" },
      ...Array.from({ length: 10 }, (_, index) => ({ id: `web-ok-${index}`, level: "ok" as const, text: `check ${index + 1} passed` })),
    ],
  };
}

/** Twenty runs, newest first, as state/log.ts names the files. */
export function logs(): { runs: string[]; events: Record<string, LogEvent[]> } {
  const runs = Array.from({ length: 20 }, (_, index) => `2026-12-${String(25 - index).padStart(2, "0")}T10-00-00-000Z-install.log`);
  const events: Record<string, LogEvent[]> = {};
  for (const run of runs) {
    events[run] = [
      { time: "10:00:01", item: "btop", action: "install", status: "ok" },
      { time: "10:00:04", item: "docker", action: "install", status: "fail", message: "apt-get exited with 100" },
    ];
  }
  return { runs, events };
}

const peer = (name: string, ip: string, extra: Partial<TailscalePeer> = {}): TailscalePeer => ({
  id: name,
  name,
  dnsName: `${name}.tail1234.ts.net`,
  ips: [ip],
  os: "linux",
  user: "luiz@example.com",
  online: true,
  active: true,
  relay: "sao",
  curAddr: "203.0.113.7:41641",
  rxBytes: 2048,
  txBytes: 4096,
  exitNode: false,
  exitNodeOption: false,
  keyExpiry: "2027-03-01T00:00:00Z",
  tags: [],
  ...extra,
});

/** Client connected, with three machines in the tailnet. */
export function tailscale(): TailscaleData {
  return {
    installed: true,
    state: "Running",
    version: "1.80.2",
    tailnet: { name: "example.com", magicDNSSuffix: "tail1234.ts.net", magicDNSEnabled: true },
    self: { ...peer("vps-01", "100.64.0.1", { tags: ["tag:server"] }), routes: ["10.0.0.0/24"], capabilities: ["funnel", "ssh"], certDomains: ["vps-01.tail1234.ts.net"] },
    health: ["Tailscale SSH is not enabled"],
    peers: [peer("notebook", "100.64.0.2", { os: "macOS" }), peer("phone", "100.64.0.3", { os: "iOS", curAddr: "" }), peer("nas", "100.64.0.4", { online: false, lastSeen: "2026-12-05T08:00:00Z" })],
    serve: ["https://vps-01.tail1234.ts.net/ → http://127.0.0.1:7373 (Funnel)"],
    services: [{ host: "vps-01.tail1234.ts.net", port: 443, scheme: "https", path: "/", target: "http://127.0.0.1:7373", funnel: false, url: "https://vps-01.tail1234.ts.net" }],
    funnel: { available: true, ports: [443, 8443, 10000], listeners: [{ host: "vps-01.tail1234.ts.net", port: 443, url: "https://vps-01.tail1234.ts.net", enabled: false, paths: ["/"] }] },
  };
}

/** GET /api/v1/tailscale/prefs of spec 0049. */
export function tailscalePrefs(): TailscalePrefs {
  return {
    settings: { acceptRoutes: false, acceptDns: true, advertiseExitNode: false, exitNode: "", exitNodeAllowLan: false, ssh: false, shieldsUp: false, hostname: "vps-01", advertiseRoutes: [], autoUpdate: false },
    sudoRequired: false,
    exitNodes: [{ name: "relay-01", ip: "100.64.0.9", online: true }],
  };
}

export function netcheck(): NetcheckResult {
  return { udp: true, ipv4: true, ipv6: false, upnp: false, pmp: false, pcp: false, captivePortal: false, hardNat: true, preferred: "São Paulo (sao)", latencies: [{ region: "sao", ms: 12 }, { region: "mia", ms: 118 }] };
}

export function machineLive(cpu = 37, temps: MachineLive["temps"] = [{ name: "cpu", celsius: 54 }]): MachineLive {
  return {
    cpu,
    per_core: [cpu, 12, 80, 5],
    mem: { used: 6 * 1024 ** 3, total: 16 * 1024 ** 3 },
    swap: { used: 512 * 1024 ** 2, total: 2 * 1024 ** 3 },
    load: [0.42, 0.37, 0.31],
    net: [{ name: "eth0", rx_per_sec: 2048, tx_per_sec: 1024, rx_total: 10 * 1024 ** 2, tx_total: 5 * 1024 ** 2 }],
    disks: [{ name: "nvme0n1", read_per_sec: 4096, write_per_sec: 8192 }],
    temps,
    processes: [
      { pid: 4242, name: "bun", cpu: 61.5, mem: 3.2, rssKb: 204_800 },
      { pid: 77, name: "postgres", cpu: 4.1, mem: 1.4, rssKb: 102_400 },
    ],
    process_count: 212,
    uptime_sec: 86_400,
    measured_at: "2026-12-06T12:00:00.000Z",
  };
}

export function machine(): MachineData {
  return {
    info: {
      hostname: "vps-01",
      kernel: "6.12.74",
      arch: "x64",
      platform: "linux",
      cpuModel: "AMD EPYC 7B13",
      cores: 4,
      memTotal: 16 * 1024 ** 3,
      swapTotal: 2 * 1024 ** 3,
      uptimeSec: 86_400,
      disks: [{ mount: "/", filesystem: "/dev/nvme0n1p2", sizeKb: 100 * 1024 ** 2, usedKb: 41 * 1024 ** 2, availKb: 59 * 1024 ** 2, percent: 41 }],
      interfaces: [{ name: "eth0", addresses: ["203.0.113.7"] }],
      virtualization: "kvm",
      user: "luiz",
      shell: "/bin/zsh",
      timezone: "America/Sao_Paulo",
      locale: "pt_BR.UTF-8",
    },
    live: null,
  };
}

const vm = (name: string, state: QemuVm["state"], extra: Partial<QemuVm> = {}): QemuVm => ({
  name,
  iso: "debian-13.1.0-amd64-netinst",
  attached: false,
  cpus: 2,
  memoryMiB: 4096,
  diskGiB: 30,
  port: 2222,
  pid: state === "running" ? 31337 : null,
  state,
  phase: "provisioned",
  disk: `/home/luiz/.setupvibe/qemu/${name}/disk.qcow2`,
  ...extra,
});

/** Omarchy with the VM "dev" running and "lab" stopped. */
export function qemu(): QemuData {
  return {
    vms: { ok: true, data: { items: [vm("dev", "running"), vm("lab", "stopped", { port: 2223, phase: "disk-boot" })] } },
    isos: { ok: true, data: { items: [{ name: "debian-13.1.0-amd64-netinst.iso", bytes: 700 * 1024 ** 2 }] } },
    doctor: { ok: true, data: { kvm: true, cpus: 8, memoryMiB: 32_768, diskGiB: 400, missing: ["vncviewer"], ready: false } },
  };
}

const GIB = 1024 ** 3;
const pveGuest = (vmid: number, name: string, extra: Partial<ProxmoxGuest> = {}): ProxmoxGuest => ({
  vmid, name, type: "vm", node: "pve1", status: "running", cpu: 0.12, cores: 4, memUsedBytes: 3 * GIB, memTotalBytes: 8 * GIB,
  diskUsedBytes: null, diskTotalBytes: 64 * GIB, uptimeSeconds: 3 * 86_400 + 4 * 3600, tags: [], template: false, ...extra,
});
const pveOff = { cpu: null, memUsedBytes: null, uptimeSeconds: null };

const PVE_URL = "https://pve.casa.lan:8006";

/** `console` of a guest (spec 0098), as the service builds it; `address: false` is a local connection without the address of the node. */
export function proxmoxConsole(guest: Pick<ProxmoxGuest, "vmid" | "name" | "type" | "node" | "status" | "template">, { serial = true, address = true, mode = "tty" }: { serial?: boolean; address?: boolean; /** Of a container. */ mode?: "tty" | "console" | "shell" } = {}): ProxmoxGuestConsole {
  const { vmid, name, type, node } = guest;
  const kind = type === "lxc" ? "container" : serial ? "serial" : "graphical";
  const reason = guest.template ? "template" : guest.status !== "running" ? "stopped" : kind === "graphical" ? "no-serial" : null;
  const query = type === "lxc" ? `console=lxc&xtermjs=1&vmid=${vmid}&vmname=${name}&node=${node}` : `console=kvm&novnc=1&vmid=${vmid}&vmname=${name}&node=${node}&resize=off`;
  return { kind, mode: type === "lxc" ? mode : null, text: reason === null, reason, url: address ? `${PVE_URL}/?${query}` : null, command: reason === "no-serial" ? null : `setupvibe proxmox guest console ${vmid}` };
}

/** `console` of a node (spec 0098). */
export const proxmoxNodeConsole = (name: string, { online = true, address = true } = {}): ProxmoxNodeConsole => ({ url: address ? `${PVE_URL}/?console=shell&xtermjs=1&node=${name}` : null, command: `setupvibe proxmox node console ${name}`, online });

/** A cluster of two nodes, one of them offline, with guests in every state (spec 0090). */
export function proxmoxConnection(extra: Partial<ProxmoxConnection> = {}): ProxmoxConnection {
  return {
    name: "casa", mode: "api", url: "https://pve.casa.lan:8006", tokenId: "root@pam!setupvibe", tlsVerify: true, testedAt: "2026-12-24T12:00:00.000Z", version: "9.1.2",
    nodes: [
      { name: "pve1", status: "online", cpu: 0.23, cores: 16, memUsedBytes: 40 * GIB, memTotalBytes: 64 * GIB, diskUsedBytes: 30 * GIB, diskTotalBytes: 100 * GIB, uptimeSeconds: 12 * 86_400 + 5 * 3600, console: proxmoxNodeConsole("pve1") },
      { name: "pve2", status: "offline", cpu: null, cores: null, memUsedBytes: null, memTotalBytes: null, diskUsedBytes: null, diskTotalBytes: null, uptimeSeconds: null, console: proxmoxNodeConsole("pve2", { online: false }) },
    ],
    guests: [
      pveGuest(100, "web", { tags: ["producao"] }),
      pveGuest(101, "banco", { type: "lxc", cores: 2, cpu: 0.04, memUsedBytes: 1 * GIB, memTotalBytes: 2 * GIB, diskUsedBytes: 6 * GIB, diskTotalBytes: 16 * GIB }),
      pveGuest(102, "laboratorio", { status: "stopped", ...pveOff }),
      pveGuest(103, "janela", { status: "paused" }),
      pveGuest(200, "filial", { node: "pve2", status: "unknown", ...pveOff }),
      pveGuest(9000, "debian-13-modelo", { status: "stopped", template: true, ...pveOff }),
    ],
    storage: [
      { name: "local", node: "pve1", type: "dir", content: ["iso", "vztmpl", "backup"], usedBytes: 30 * GIB, totalBytes: 100 * GIB, active: true, shared: false },
      { name: "local-lvm", node: "pve1", type: "lvmthin", content: ["images", "rootdir"], usedBytes: 410 * GIB, totalBytes: 500 * GIB, active: true, shared: false },
      { name: "nas", node: "pve2", type: "nfs", content: ["backup"], usedBytes: null, totalBytes: null, active: false, shared: true },
    ],
    error: null,
    ...extra,
  };
}

/** The same address answering with a failure: no node, guest or storage could be read. */
export function proxmoxFailing(name = "escritorio", kind = "unreachable"): ProxmoxConnection {
  return proxmoxConnection({
    name, url: "https://10.0.0.5:8006", testedAt: null, version: null, nodes: [], guests: [], storage: [],
    error: { kind, message: "Could not reach 10.0.0.5:8006." },
  });
}

export function proxmox(...connections: ProxmoxConnection[]): ProxmoxData {
  return { connections: connections.length ? connections : [proxmoxConnection()] };
}

/** GET /api/v1/proxmox/:connection/guests/:vmid of the VM 100. */
export function proxmoxGuest(extra: Partial<ProxmoxGuestData["guest"]> = {}): ProxmoxGuestData {
  const guest: ProxmoxGuestData["guest"] = {
    ...pveGuest(100, "web", { tags: ["producao"] }), os: "l26", onBoot: true, description: "Site e proxy reverso",
    disks: [
      { id: "scsi0", source: "local-lvm:vm-100-disk-0", storage: "local-lvm", sizeBytes: 64 * GIB, cdrom: false, mountPoint: null },
      { id: "ide2", source: "local:iso/debian-13.iso", storage: "local", sizeBytes: null, cdrom: true, mountPoint: null },
    ],
    networks: [{ id: "net0", name: null, model: "virtio", mac: "BC:24:11:0A:1B:2C", bridge: "vmbr0", vlan: 20, firewall: true, ip: null, gateway: null, ip6: null }],
    unusedDisks: [],
    bootDisk: "scsi0",
    ...extra,
  };
  // As the service: a container has no boot order, and the devices of a VM are its disks and its cards (spec 0096).
  const vm = guest.type === "vm";
  const bootDevices = vm
    ? [
        ...guest.disks.map((disk) => ({ id: disk.id, kind: disk.cdrom ? ("cdrom" as const) : ("disk" as const), label: disk.source === "none" ? "empty" : disk.source })),
        ...guest.networks.map((card) => ({ id: card.id, kind: "net" as const, label: card.bridge ?? "no bridge" })),
      ]
    : [];
  return { connection: "casa", guest: { ...guest, bootDisk: vm ? guest.bootDisk : null, bootOrder: vm ? ["scsi0", "ide2", "net0"].filter((id) => bootDevices.some((device) => device.id === id)) : null, bootDevices, console: proxmoxConsole(guest), ...extra } };
}

/** A made-up public key: the type and the shape are real, the body is one repeated letter. */
export const proxmoxPublicKey = (letter: string, comment = "") => `ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI${letter.repeat(43)}${comment && ` ${comment}`}`;

/** Cloud-init of the VM 100 (spec 0097), with its drive and nothing pending. */
export function proxmoxCloudInit(extra: Partial<ProxmoxCloudInit> = {}): ProxmoxCloudInit {
  return {
    drive: { id: "ide0", volume: "local-lvm:vm-100-cloudinit", storage: "local-lvm" },
    user: "debian",
    passwordSet: false,
    sshKeys: [
      { type: "ssh-ed25519", comment: "ana@notebook", fingerprint: "SHA256:exemplo-ana", key: proxmoxPublicKey("a", "ana@notebook") },
      { type: "ssh-ed25519", comment: "deploy@ci", fingerprint: "SHA256:exemplo-deploy", key: proxmoxPublicKey("b", "deploy@ci") },
    ],
    networks: [{ net: "net0", bridge: "vmbr0", configured: true, ip: "192.168.1.20/24", gateway: "192.168.1.1", ip6: "auto", gateway6: null }],
    nameserver: "1.1.1.1 9.9.9.9",
    searchdomain: "casa.lan",
    upgrade: true,
    type: null,
    custom: null,
    pending: [],
    warning: null,
    ...extra,
  };
}

/** The same VM without a drive: the fields are kept. */
export const proxmoxCloudInitNoDrive = (extra: Partial<ProxmoxCloudInit> = {}) => proxmoxCloudInit({ drive: null, sshKeys: [], networks: [{ net: "net0", bridge: "vmbr0", configured: false, ip: null, gateway: null, ip6: null, gateway6: null }], nameserver: null, searchdomain: null, ...extra });

const CLOUDINIT_TEXTS: Record<ProxmoxCloudInitDumpType, string> = {
  user: `#cloud-config\nhostname: web\nmanage_etc_hosts: true\nfqdn: web.casa.lan\nuser: debian\npassword: (oculta)\nssh_authorized_keys:\n  - ${proxmoxPublicKey("a", "ana@notebook")}\n  - ${proxmoxPublicKey("b", "deploy@ci")}\nchpasswd:\n  expire: False\nusers:\n  - default\npackage_upgrade: true\n`,
  network: "version: 1\nconfig:\n    - type: physical\n      name: eth0\n      mac_address: 'bc:24:11:0a:1b:2c'\n      subnets:\n      - type: static\n        address: '192.168.1.20'\n        netmask: '255.255.255.0'\n        gateway: '192.168.1.1'\n      - type: ipv6_slaac\n    - type: nameserver\n      address:\n      - '1.1.1.1'\n      - '9.9.9.9'\n      search:\n      - 'casa.lan'\n",
  meta: "instance-id: 3f1c0b7e5a9d42c8\n",
};

/** GET /api/v1/proxmox/:connection/guests/:vmid/cloudinit-dump (spec 0097), masked as the service does. */
export const proxmoxCloudInitDump = (type: ProxmoxCloudInitDumpType = "user", vmid = 100): ProxmoxCloudInitDump => ({ connection: "casa", vmid, type, text: CLOUDINIT_TEXTS[type] });

/** The plan of `proxmox backup job run` (spec 0096) of a job with guests on two nodes. */
export function proxmoxJobRun(extra: Partial<ProxmoxJobRunPlan> = {}): ProxmoxJobRunPlan {
  return {
    id: "backup-1a2b3c4d-5e6f", job: { enabled: true }, storage: "local", mode: "snapshot", compress: "zstd",
    retention: { keepAll: false, keepLast: null, keepHourly: null, keepDaily: 7, keepWeekly: 4, keepMonthly: null, keepYearly: null }, notesTemplate: "{{guestname}}", options: { protected: 1, "exclude-path": ["/tmp", "/var/cache"] },
    runs: [
      { node: "pve1", vmids: [100, 101], guests: [{ vmid: 100, name: "web", type: "vm", node: "pve1" }, { vmid: 101, name: "banco", type: "lxc", node: "pve1" }] },
      { node: "pve3", vmids: [300], guests: [{ vmid: 300, name: "loja", type: "vm", node: "pve3" }] },
    ],
    warning: null,
    ...extra,
  };
}

/** The outcome of that run, by node: pve1 worked and pve3 failed. */
export function proxmoxJobRuns(): ProxmoxJobNodeResult[] {
  return [
    { node: "pve1", vmids: [100, 101], upid: "UPID:pve1:0009:vzdump::root@pam:", ok: true, message: "OK" },
    { node: "pve3", vmids: [300], upid: "UPID:pve3:000A:vzdump::root@pam:", ok: false, message: "Proxmox task failed: job errors" },
  ];
}

/** GET /api/v1/proxmox/:connection/guests/:vmid/snapshots of the VM 100 (spec 0091): one with the memory, taken from the other. */
export function proxmoxSnapshots(extra: Partial<ProxmoxSnapshotsData> = {}): ProxmoxSnapshotsData {
  return {
    connection: "casa",
    vmid: 100,
    snapshots: [
      { name: "antes-upgrade", description: "Antes de atualizar o PHP", createdAt: "2026-12-20T15:30:00.000Z", parent: "limpo", vmstate: true },
      { name: "limpo", description: null, createdAt: "2026-11-02T12:00:00.000Z", parent: null, vmstate: false },
    ],
    ...extra,
  };
}

/** GET /api/v1/proxmox/:connection/backups (spec 0092): two of the VM 100, the newest one protected, and one of the container 101. */
export function proxmoxBackups(extra: Partial<ProxmoxBackupsData> = {}): ProxmoxBackupsData {
  return {
    connection: "casa",
    backups: [
      { volid: "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst", storage: "local", node: "pve1", vmid: 100, type: "qemu", createdAt: "2026-12-20T15:00:00.000Z", size: 12 * GIB, format: "vma.zst", notes: "Antes de atualizar o PHP", protected: true },
      { volid: "local:backup/vzdump-lxc-101-2026_12_19-03_00_00.tar.zst", storage: "local", node: "pve1", vmid: 101, type: "lxc", createdAt: "2026-12-19T15:00:00.000Z", size: 2 * GIB, format: "tar.zst", notes: null, protected: false },
      { volid: "local:backup/vzdump-qemu-100-2026_12_13-03_00_00.vma.zst", storage: "local", node: "pve1", vmid: 100, type: "qemu", createdAt: "2026-12-13T15:00:00.000Z", size: 11 * GIB, format: "vma.zst", notes: null, protected: false },
    ],
    ...extra,
  };
}

/** GET /api/v1/proxmox/:connection/backup-jobs (spec 0093): one on, of two guests, and one off, of every guest but one. */
export function proxmoxJobs(extra: Partial<ProxmoxBackupJobsData> = {}): ProxmoxBackupJobsData {
  return {
    connection: "casa",
    jobs: [
      {
        id: "backup-1a2b3c4d-5e6f", schedule: "mon..fri 02:00", enabled: true, storage: "local", selection: { kind: "vmid", vmids: [100, 101] }, node: null, mode: "snapshot", compress: "zstd",
        retention: { keepAll: false, keepLast: null, keepHourly: null, keepDaily: 7, keepWeekly: 4, keepMonthly: null, keepYearly: null }, notesTemplate: "{{guestname}}", comment: "Produção", nextRun: "2026-12-28T15:00:00.000Z",
      },
      {
        id: "backup-7d8e9f0a-1b2c", schedule: "sat 03:00", enabled: false, storage: "local", selection: { kind: "all", exclude: [102] }, node: null, mode: "stop", compress: "gzip",
        retention: null, notesTemplate: null, comment: null, nextRun: null,
      },
    ],
    ...extra,
  };
}

/** GET /api/v1/proxmox/:connection/backup-jobs/:id of a job, with the guests of the sample it covers. */
export function proxmoxJob(job: ProxmoxBackupJob = proxmoxJobs().jobs[0]!, guests: ProxmoxGuest[] = proxmoxConnection().guests): ProxmoxBackupJobData {
  const { selection } = job;
  const known = guests.map(({ vmid, name, type, node }) => ({ vmid, name, type, node }));
  const covered = selection.kind === "vmid"
    ? selection.vmids.map((vmid) => known.find((guest) => guest.vmid === vmid) ?? { vmid, name: null, type: null, node: null })
    : selection.kind === "all" ? known.filter((guest) => !selection.exclude.includes(guest.vmid)) : known.slice(0, 1);
  return { connection: "casa", job: { ...job, guests: covered } };
}

/** GET /api/v1/proxmox/:connection/backup-jobs/uncovered: two guests outside every job. */
export function proxmoxUncovered(extra: Partial<ProxmoxUncoveredData> = {}): ProxmoxUncoveredData {
  return { connection: "casa", guests: [{ vmid: 102, name: "laboratorio", type: "vm" }, { vmid: 103, name: "janela", type: "vm" }], ...extra };
}

/** The server of `proxmoxConnection` with a second online node, so a guest can migrate, and a Proxmox Backup Server. */
export function proxmoxCluster(): ProxmoxConnection {
  const base = proxmoxConnection();
  return {
    ...base,
    nodes: [...base.nodes, { ...base.nodes[0]!, name: "pve3", console: proxmoxNodeConsole("pve3") }],
    storage: [
      ...base.storage,
      { name: "cofre", node: "pve1", type: "pbs", content: ["backup"], usedBytes: 200 * GIB, totalBytes: 900 * GIB, active: true, shared: true },
      { name: "local", node: "pve3", type: "dir", content: ["iso", "vztmpl"], usedBytes: 12 * GIB, totalBytes: 100 * GIB, active: true, shared: false },
      { name: "ssd-lvm", node: "pve3", type: "lvmthin", content: ["images", "rootdir"], usedBytes: 90 * GIB, totalBytes: 500 * GIB, active: true, shared: false },
    ],
  };
}

/** GET /api/v1/proxmox/:connection/images (spec 0094), of the two online nodes of `proxmoxCluster`; the service filters by kind and node. */
export function proxmoxImages(extra: Partial<ProxmoxImagesData> = {}): ProxmoxImagesData {
  return {
    connection: "casa",
    images: [
      { volume: "local:iso/debian-13.1.0-amd64-netinst.iso", name: "debian-13.1.0-amd64-netinst.iso", kind: "iso", storage: "local", node: "pve1", sizeBytes: 700 * 1024 ** 2 },
      { volume: "local:iso/ubuntu-26.04-live-server-amd64.iso", name: "ubuntu-26.04-live-server-amd64.iso", kind: "iso", storage: "local", node: "pve1", sizeBytes: 3 * GIB },
      { volume: "local:iso/virtio-win.iso", name: "virtio-win.iso", kind: "iso", storage: "local", node: "pve3", sizeBytes: 600 * 1024 ** 2 },
      { volume: "local:vztmpl/debian-13-standard_13.1-2_amd64.tar.zst", name: "debian-13-standard_13.1-2_amd64.tar.zst", kind: "template", storage: "local", node: "pve1", sizeBytes: 130 * 1024 ** 2 },
      { volume: "local:vztmpl/alpine-3.23-default_20261201_amd64.tar.xz", name: "alpine-3.23-default_20261201_amd64.tar.xz", kind: "template", storage: "local", node: "pve3", sizeBytes: 4 * 1024 ** 2 },
    ],
    ...extra,
  };
}

/** GET /api/v1/proxmox/:connection/image-catalog (spec 0095) of pve1: one of the four already is on its storage. */
export function proxmoxCatalog(extra: Partial<ProxmoxCatalogData> = {}): ProxmoxCatalogData {
  return {
    connection: "casa",
    node: "pve1",
    total: 4,
    templates: [
      { template: "debian-12-turnkey-gitea_18.0-1_amd64.tar.gz", package: "debian-12-turnkey-gitea", version: "18.0-1", section: "turnkeylinux", os: "debian-12", headline: "TurnKey Gitea", volume: null },
      { template: "alpine-3.23-default_20261201_amd64.tar.xz", package: "alpine-3.23-default", version: "20261201", section: "system", os: "alpine", headline: "LXC default image for alpine 3.23 (20261201)", volume: null },
      { template: "debian-13-standard_13.1-2_amd64.tar.zst", package: "debian-13-standard", version: "13.1-2", section: "system", os: "debian-13", headline: "Debian 13 Trixie (standard)", volume: "local:vztmpl/debian-13-standard_13.1-2_amd64.tar.zst" },
      { template: "ubuntu-26.04-standard_26.04-1_amd64.tar.zst", package: "ubuntu-26.04-standard", version: "26.04-1", section: "system", os: "ubuntu-26.04", headline: "Ubuntu 26.04 LTS (standard)", volume: null },
    ],
    ...extra,
  };
}

/** GET /api/v1/proxmox/:connection/bridges (spec 0094): two on pve1 and one, of another name, on pve3. */
export function proxmoxBridges(extra: Partial<ProxmoxBridgesData> = {}): ProxmoxBridgesData {
  return {
    connection: "casa",
    bridges: [
      { name: "vmbr0", node: "pve1", active: true, address: "192.168.1.10/24", comment: null },
      { name: "vmbr1", node: "pve1", active: true, address: null, comment: "Rede interna" },
      { name: "vmbr3", node: "pve3", active: true, address: "192.168.1.13/24", comment: null },
    ],
    offlineNodes: ["pve2"],
    ...extra,
  };
}

const pveInterface = (name: string, type: ProxmoxInterface["type"], extra: Partial<ProxmoxInterface> = {}): ProxmoxInterface => ({
  node: "pve1", name, type, rawType: type === "other" ? "OVSBridge" : type, active: true, autostart: type !== "eth", method: "manual", method6: "manual", cidr: null, gateway: null, cidr6: null, gateway6: null,
  ports: [], vlanAware: false, members: [], bondMode: null, bondPrimary: null, vlanDevice: null, vlanId: null, mtu: null, comment: null, management: false, pending: false, editable: type !== "other", ...extra,
});

/** What waits on pve1 in `proxmoxNetwork`: a new address and comment of vmbr1. */
export const PVE_PENDING = [
  "--- /etc/network/interfaces\t2026-12-20 09:12:44.000000000 -0300",
  "+++ /etc/network/interfaces.new\t2026-12-26 18:40:02.000000000 -0300",
  "@@ -21,9 +21,10 @@",
  " auto vmbr1",
  " iface vmbr1 inet static",
  "-\taddress 10.0.1.1/24",
  "+\taddress 10.0.2.1/24",
  " \tbridge-ports bond0",
  " \tbridge-stp off",
  " \tbridge-fd 0",
  "+#Rede interna",
].join("\n");
export const PVE_DIGEST = "5f1d".repeat(16);

/** GET /api/v1/proxmox/:connection/network (spec 0099): pve1 with every type and a pending change, pve3 without any, and pve2 offline. */
export function proxmoxNetwork(extra: Partial<ProxmoxNetworkData> = {}): ProxmoxNetworkData {
  return {
    connection: "casa",
    interfaces: [
      pveInterface("bond0", "bond", { members: ["eno2", "eno3"], bondMode: "active-backup", bondPrimary: "eno2" }),
      pveInterface("eno1", "eth", { management: true }),
      pveInterface("eno2", "eth"),
      pveInterface("eno3", "eth"),
      pveInterface("eno4", "eth", { active: false }),
      pveInterface("eno5", "eth", { active: false }),
      pveInterface("ovsbr0", "other", { active: false }),
      pveInterface("vmbr0", "bridge", { method: "static", cidr: "192.168.1.10/24", gateway: "192.168.1.1", ports: ["eno1"], vlanAware: true, management: true }),
      pveInterface("vmbr0.20", "vlan", { method: "static", cidr: "10.0.20.2/24", method6: "static", cidr6: "2001:db8:20::2/64", vlanDevice: "vmbr0", vlanId: 20 }),
      pveInterface("vmbr1", "bridge", { method: "static", cidr: "10.0.2.1/24", ports: ["bond0"], mtu: 9000, comment: "Rede interna", pending: true }),
      pveInterface("eno1", "eth", { node: "pve3", management: true }),
      pveInterface("eno2", "eth", { node: "pve3", method: "dhcp" }),
      pveInterface("vmbr0", "bridge", { node: "pve3", method: "static", cidr: "192.168.1.13/24", gateway: "192.168.1.1", ports: ["eno1"], management: true }),
      pveInterface("vmbr9", "bridge", { node: "pve3", method: "dhcp" }),
    ],
    nodes: [
      { node: "pve1", pending: PVE_PENDING, pendingKnown: true, management: ["vmbr0"] },
      { node: "pve3", pending: null, pendingKnown: true, management: ["vmbr0"] },
    ],
    offlineNodes: ["pve2"],
    ...extra,
  };
}

/** GET /api/v1/proxmox/:connection/network/:iface: the interface and what uses it, from the same sample. */
export function proxmoxInterface(row: ProxmoxInterface, usedBy: Partial<ProxmoxInterfaceData["interface"]["usedBy"]> = {}, rows: readonly ProxmoxInterface[] = proxmoxNetwork().interfaces): ProxmoxInterfaceData {
  const near = rows.filter((entry) => entry.node === row.node);
  const guests: ProxmoxInterfaceData["interface"]["usedBy"]["guests"] = row.node === "pve1" && row.name === "vmbr1" ? [{ vmid: 100, name: "web", type: "vm", nic: "net1" }, { vmid: 101, name: "banco", type: "lxc", nic: "net0" }] : [];
  return {
    connection: "casa",
    interface: {
      ...row,
      usedBy: {
        guests,
        guestsNotRead: [],
        parent: near.find((entry) => [...entry.ports, ...entry.members].includes(row.name))?.name ?? null,
        vlans: near.filter((entry) => entry.vlanDevice === row.name).map((entry) => entry.name),
        ...usedBy,
      },
    },
  };
}

/** What the plan of each network command answers, over the sample (spec 0099); the mockup, the preview and the stories show it. */
export function proxmoxNetworkPlans(): Record<string, Record<string, unknown>> {
  const vmbr1 = proxmoxNetwork().interfaces.find((row) => row.node === "pve1" && row.name === "vmbr1")!;
  const { usedBy, ...own } = proxmoxInterface(vmbr1).interface;
  const pending = { connection: "casa", node: "pve1", pending: PVE_PENDING, pendingDigest: PVE_DIGEST, touchesManagement: false, warning: "The network of node pve1 is reloaded." };
  return {
    "proxmox network create": { connection: "casa", node: "pve1", type: "bridge", name: "vmbr2", values: [{ field: "ports", value: "eno4" }, { field: "vlanAware", value: "yes" }, { field: "address", value: "10.0.3.1/24" }, { field: "autostart", value: "yes" }], touchesManagement: false, warning: null },
    "proxmox network set": { connection: "casa", node: "pve1", type: "bridge", name: "vmbr1", changes: [{ field: "comment", current: "Rede interna", next: "Laboratório" }, { field: "mtu", current: "9000", next: null }], touchesManagement: false, warning: null },
    "proxmox network remove": { connection: "casa", node: "pve1", name: "vmbr1", interface: own, usedBy, touchesManagement: false, warning: "Without network on this bridge: vm 100 (web), lxc 101 (banco)." },
    "proxmox network apply": pending,
    "proxmox network revert": { ...pending, warning: null },
  };
}

const pveStorage = (name: string, type: ProxmoxStorageDefinition["type"], content: string[], fields: ProxmoxStorageDefinition["fields"], extra: Partial<ProxmoxStorageDefinition> = {}): ProxmoxStorageDefinition => ({
  name, type, rawType: type, content, nodes: null, shared: ["nfs", "cifs", "pbs"].includes(type), enabled: true, editable: type !== "other", system: name === "local", hasPassword: false, hasEncryptionKey: false, fields, usage: [], ...extra,
});
const pveUse = (node: string, used: number, total: number) => ({ node, active: true, used: used * GIB, total: total * GIB, available: (total - used) * GIB });
const pveNoUse = (node: string) => ({ node, active: false, used: null, total: null, available: null });
export const PVE_FINGERPRINT = Array.from({ length: 32 }, (_, index) => (index * 7 + 16).toString(16).toUpperCase().padStart(2, "0").slice(-2)).join(":");

/** GET /api/v1/proxmox/:connection/storages (spec 0100) of `proxmoxCluster`: the one of the system, one with disks, one a job uses, two with a password, one inactive on a node, one off and one only read. */
export function proxmoxStorages(extra: Partial<ProxmoxStoragesData> = {}): ProxmoxStoragesData {
  return {
    connection: "casa",
    storages: [
      pveStorage("ceph", "other", ["images", "rootdir"], { pool: "vms", username: "admin" }, { rawType: "rbd", shared: true, usage: [pveUse("pve1", 700, 2000), pveUse("pve3", 700, 2000)] }),
      pveStorage("cofre", "pbs", ["backup"], { server: "192.0.2.9", datastore: "casa", namespace: "lab", username: "backup@pbs", fingerprint: PVE_FINGERPRINT, pruneBackups: null }, { hasPassword: true, hasEncryptionKey: true, usage: [pveUse("pve1", 200, 900), pveUse("pve3", 200, 900)] }),
      pveStorage("local", "dir", ["backup", "iso", "vztmpl"], { path: "/var/lib/vz", pruneBackups: null }, { usage: [pveUse("pve1", 30, 100), pveUse("pve3", 12, 100)] }),
      pveStorage("local-lvm", "lvmthin", ["images", "rootdir"], { vgname: "pve", thinpool: "data" }, { nodes: ["pve1"], usage: [pveUse("pve1", 410, 500)] }),
      pveStorage("nas", "nfs", ["backup", "iso"], { server: "192.0.2.5", export: "/volume1/pve", mountOptions: "vers=4.2", pruneBackups: "keep-last=3" }, { usage: [pveUse("pve1", 1200, 4000), pveUse("pve3", 1200, 4000)] }),
      pveStorage("publico", "cifs", ["iso"], { server: "192.0.2.6", share: "iso", username: null, domain: null, smbVersion: null, mountOptions: null, pruneBackups: null }, { usage: [pveUse("pve1", 80, 1000), pveNoUse("pve3")] }),
      pveStorage("usb", "dir", ["backup"], { path: "/mnt/usb", pruneBackups: null }, { nodes: ["pve1"], enabled: false }),
    ],
    offlineNodes: ["pve2"],
    nodesNotRead: [],
    ...extra,
  };
}

const PVE_STORAGE_USE: Record<string, Partial<ProxmoxStorageUse>> = {
  "local-lvm": {
    nodes: [{ node: "pve1", disks: 3, images: 0, backups: 0, snippets: 0 }],
    guests: [{ vmid: 100, name: "web", type: "vm", node: "pve1", status: "running", running: true }, { vmid: 101, name: "banco", type: "lxc", node: "pve1", status: "stopped", running: false }],
  },
  local: { nodes: [{ node: "pve1", disks: 0, images: 4, backups: 2, snippets: 0 }, { node: "pve3", disks: 0, images: 2, backups: 0, snippets: 0 }], nodesNotRead: ["pve2"] },
  nas: { nodes: [{ node: "pve1", disks: 0, images: 1, backups: 12, snippets: 0 }], jobs: [{ id: "backup-1a2b3c4d-5e6f", schedule: "mon..fri 02:00", enabled: true }] },
  cofre: { nodes: [{ node: "pve1", disks: 0, images: 0, backups: 31, snippets: 0 }] },
  usb: { nodesNotRead: ["pve1"] },
};

/** GET /api/v1/proxmox/:connection/storages/:storage: the storage and what uses it, from the same sample. */
export function proxmoxStorage(row: ProxmoxStorageDefinition, usedBy: Partial<ProxmoxStorageUse> = {}): ProxmoxStorageData {
  return { connection: "casa", storage: { ...row, usedBy: { nodes: [], nodesNotRead: [], guests: [], guestsNotRead: [], jobs: [], ...PVE_STORAGE_USE[row.name], ...usedBy } } };
}

/** What POST /api/v1/proxmox/:connection/storages answers (spec 0100): the plan of the body, without its password. */
export function proxmoxStorageCreated({ name, type, content = [], nodes, enabled = true, password, dry_run = false, ...fields }: ProxmoxNewStorage): ProxmoxStorageCreated {
  return { connection: "casa", dryRun: dry_run, changed: !dry_run, plan: { name, type, content, nodes: nodes ?? null, enabled, fields, password: password === undefined ? null : "set", note: null, warning: null } };
}

/** What the plan of a change and of a removal answers, over the sample (spec 0100). */
export function proxmoxStoragePlans(name = "nas"): Record<string, Record<string, unknown>> {
  const { storage } = proxmoxStorage(proxmoxStorages().storages.find((row) => row.name === name)!);
  return {
    "proxmox storage set": { connection: "casa", name, type: storage.type, changes: [{ field: "content", current: "backup, iso", next: "backup" }, { field: "nodes", current: "every node", next: "pve1" }], password: null, needsForce: false, warning: `1 ISO in ${name} will no longer appear in Proxmox; the data stays where it is.` },
    "proxmox storage remove": { connection: "casa", name, storage, note: "Only the definition leaves Proxmox: the data stays where it is.", warning: null },
  };
}

/** The plan of a storage command as the mockup and the preview answer it, from what was asked; with disks of machines, the removal is refused by `refused`. */
export function proxmoxStorageAnswer(action: string, name: string, options: Record<string, string | true> = {}): { plan?: Record<string, unknown>; refused?: string } {
  const row = proxmoxStorages().storages.find((entry) => entry.name === name);
  if (!row) return { refused: `No storage ${name}.` };
  const { guests } = proxmoxStorage(row).storage.usedBy;
  const list = guests.map((guest) => `${guest.type} ${guest.vmid} (${guest.name})`).join(", ");
  if (action === "remove") return guests.length ? { refused: `${name} is not removed: these machines have disks in it: ${list}. Move or remove their disks first.` } : { plan: proxmoxStoragePlans(name)["proxmox storage remove"] };
  const { connection: _connection, force: _force, enable, disable, ...values } = options;
  const changes = Object.entries(values).map(([option, value]) => {
    const field = option.replace(/-(\w)/g, (_match, letter: string) => letter.toUpperCase());
    const next = String(value).replaceAll(",", field === "content" || field === "nodes" ? ", " : ",");
    if (field === "content") return { field, current: row.content.join(", "), next };
    if (field === "nodes") return { field, current: row.nodes?.join(", ") ?? "every node", next: next || "every node" };
    return { field, current: row.fields[field as keyof typeof row.fields] ?? null, next: next || null };
  });
  if (enable || disable) changes.push({ field: "enabled", current: row.enabled ? "yes" : "no", next: enable ? "yes" : "no" });
  const needsForce = disable === true && guests.some((guest) => guest.running);
  return { plan: { ...proxmoxStoragePlans(name)["proxmox storage set"], changes, needsForce, warning: needsForce ? `Machines that are on have disks in ${name}: vm 100 (web). Without it they do not start again, and are not backed up, migrated or given snapshots. These do not start without it: lxc 101 (banco).` : null } };
}

/** Everything of the access of a server (spec 0101), from which its reads and its plans come. */
export interface ProxmoxAccessSample {
  users: ProxmoxAccessUser[];
  groups: ProxmoxAccessGroup[];
  roles: ProxmoxAccessRole[];
  tokens: ProxmoxAccessToken[];
  acl: ProxmoxAclEntry[];
  realms: ProxmoxRealm[];
  /** False when the token of the connection may not see everything. */
  complete: boolean;
}

export const PVE_PRIVILEGES = [
  "Datastore.Allocate", "Datastore.AllocateSpace", "Datastore.AllocateTemplate", "Datastore.Audit",
  "Group.Allocate", "Mapping.Audit", "Mapping.Modify", "Mapping.Use", "Permissions.Modify", "Pool.Allocate", "Pool.Audit", "Realm.Allocate", "Realm.AllocateUser",
  "SDN.Allocate", "SDN.Audit", "SDN.Use", "Sys.AccessNetwork", "Sys.Audit", "Sys.Console", "Sys.Incoming", "Sys.Modify", "Sys.PowerMgmt", "Sys.Syslog", "User.Modify",
  "VM.Allocate", "VM.Audit", "VM.Backup", "VM.Clone", "VM.Config.CDROM", "VM.Config.CPU", "VM.Config.Cloudinit", "VM.Config.Disk", "VM.Config.HWType", "VM.Config.Memory", "VM.Config.Network", "VM.Config.Options", "VM.Console", "VM.Migrate", "VM.PowerMgmt", "VM.Snapshot", "VM.Snapshot.Rollback",
];

/** `root@pam` with the token of the connection, a user with a group, a token and a permission, one that is off and one that expired; two groups, the roles of Proxmox and one of its own. */
export function proxmoxAccess(extra: Partial<ProxmoxAccessSample> = {}): ProxmoxAccessSample {
  const user = (userid: string, more: Partial<ProxmoxAccessUser> = {}): ProxmoxAccessUser => {
    const [name = "", realm = ""] = userid.split("@");
    return { userid, user: name, realm, email: null, firstname: null, lastname: null, comment: null, groups: [], enabled: true, expire: null, tokens: 0, self: false, protected: false, ...more };
  };
  const role = (roleid: string, match: RegExp, builtin = true): ProxmoxAccessRole => ({ roleid, privs: PVE_PRIVILEGES.filter((privilege) => match.test(privilege)), builtin });
  const given = (path: string, type: ProxmoxAclEntry["type"], subject: string, roleid: string, more: Partial<ProxmoxAclEntry> = {}): ProxmoxAclEntry => ({ path, type, subject, roleid, propagate: true, self: false, ...more });
  return {
    users: [
      user("ana@pve", { email: "ana@exemplo.com", firstname: "Ana", lastname: "Souza", groups: ["operadores"], expire: "2099-06-30", tokens: 1 }),
      user("bruno@pve", { firstname: "Bruno", comment: "Saiu da equipe", enabled: false }),
      user("carla@pam", { firstname: "Carla", groups: ["auditores", "operadores"], expire: "2025-11-30", tokens: 1 }),
      user("root@pam", { email: "admin@exemplo.com", tokens: 1, self: true, protected: true }),
    ],
    groups: [
      { groupid: "auditores", comment: "Só leitura", users: ["carla@pam"] },
      { groupid: "operadores", comment: null, users: ["ana@pve", "carla@pam"] },
    ],
    roles: [
      role("Administrator", /./),
      role("NoAccess", /^$/),
      role("PVEAuditor", /\.Audit$/),
      role("PVEDatastoreUser", /^Datastore\.(AllocateSpace|Audit)$/),
      role("PVEVMAdmin", /^VM\./),
      role("PVEVMUser", /^VM\.(Audit|Backup|Config\.(CDROM|Cloudinit)|Console|PowerMgmt)$/),
      role("SetupVibe", /^(Sys\.Audit|Datastore\.Audit|VM\.(Audit|PowerMgmt|Snapshot))$/, false),
    ],
    tokens: [
      { tokenid: "ana@pve!deploy", userid: "ana@pve", name: "deploy", comment: "Publicação do site", expire: "2099-06-30", privsep: true, self: false },
      { tokenid: "carla@pam!relatorio", userid: "carla@pam", name: "relatorio", comment: null, expire: "2025-11-30", privsep: false, self: false },
      { tokenid: "root@pam!setupvibe", userid: "root@pam", name: "setupvibe", comment: "SetupVibe", expire: null, privsep: true, self: true },
    ],
    acl: [
      given("/", "group", "auditores", "PVEAuditor"),
      given("/", "token", "root@pam!setupvibe", "SetupVibe", { self: true }),
      given("/nodes/pve1", "user", "carla@pam", "PVEAuditor"),
      given("/storage/local", "group", "operadores", "PVEDatastoreUser"),
      given("/vms", "group", "operadores", "PVEVMUser"),
      given("/vms", "token", "root@pam!setupvibe", "PVEVMAdmin", { self: true }),
      given("/vms/100", "token", "ana@pve!deploy", "PVEVMUser", { propagate: false }),
      given("/vms/100", "user", "ana@pve", "PVEVMAdmin"),
    ],
    realms: [
      { realm: "pam", type: "pam", comment: "Linux PAM standard authentication", storesPassword: false },
      { realm: "pve", type: "pve", comment: "Proxmox VE authentication server", storesPassword: true },
    ],
    complete: true,
    ...extra,
  };
}

export const proxmoxAccessEmpty = () => proxmoxAccess({ users: [], groups: [], roles: [], tokens: [], acl: [] });

type AccessAnswer = ProxmoxAccessReads[keyof ProxmoxAccessReads] | ProxmoxAccessUserData | ProxmoxAccessRoleData;
/** A read under `/proxmox/:connection/access`: a list, or one user or role; undefined when there is no such thing. */
export function proxmoxAccessRead(sample: ProxmoxAccessSample, resource: string, name?: string, connection = "casa"): AccessAnswer | undefined {
  const { users, groups, roles, tokens, acl, realms, complete } = sample;
  if (name !== undefined) {
    const role = resource === "roles" ? roles.find((row) => row.roleid === name) : undefined;
    if (role) return { connection, role: { ...role, usedBy: acl.filter((row) => row.roleid === name), complete } };
    const user = resource === "users" ? users.find((row) => row.userid === name) : undefined;
    const has = (row: ProxmoxAclEntry) => (row.type === "user" && row.subject === name) || (row.type === "group" && user!.groups.includes(row.subject));
    return user && { connection, user: { ...user, tokens: tokens.filter((row) => row.userid === name), permissions: acl.filter(has), complete } };
  }
  const lists: Record<string, AccessAnswer> = { users: { connection, users, complete }, groups: { connection, groups, complete }, roles: { connection, roles, privileges: PVE_PRIVILEGES }, tokens: { connection, tokens, complete }, acl: { connection, acl, complete }, realms: { connection, realms } };
  return lists[resource];
}

/** What a user or a token can do, worked out as Proxmox does: the deepest path with a permission counts, the one of the user before the ones of its groups, and a separated token has no more than its user. */
export function proxmoxEffective(sample: ProxmoxAccessSample, subject: string, only?: string | null, connection = "casa"): ProxmoxEffectiveData | undefined {
  const token = sample.tokens.find((row) => row.tokenid === subject);
  const user = sample.users.find((row) => row.userid === (token?.userid ?? subject));
  if (!user) return undefined;
  type Held = Map<string, boolean>;
  const given = (path: string, levels: Array<(row: ProxmoxAclEntry) => boolean>): Held => {
    let held: Held = new Map();
    const parts = path.split("/").filter(Boolean);
    for (let depth = 0; depth <= parts.length; depth++) {
      const at = `/${parts.slice(0, depth).join("/")}`;
      const here = sample.acl.filter((row) => row.path === at && (row.propagate || at === path));
      const rows = levels.map((level) => here.filter(level)).find((found) => found.length);
      if (rows) held = new Map(rows.flatMap((row) => sample.roles.find((role) => role.roleid === row.roleid)!.privs.map((privilege) => [privilege, row.propagate] as const)));
    }
    return held;
  };
  const ofUser = (path: string): Held => user.userid === "root@pam" ? new Map(PVE_PRIVILEGES.map((privilege) => [privilege, true])) : given(path, [(row) => row.type === "user" && row.subject === user.userid, (row) => row.type === "group" && user.groups.includes(row.subject)]);
  const heldOn = (path: string): Held => {
    const all = ofUser(path);
    return token?.privsep ? new Map([...given(path, [(row) => row.type === "token" && row.subject === subject])].filter(([privilege]) => all.has(privilege))) : all;
  };
  const paths = (only ? [only] : [...new Set(["/", "/access", "/nodes", "/storage", "/vms", ...sample.acl.map((row) => row.path)])].sort()).map((path) => {
    const held = [...heldOn(path)].sort(([a], [b]) => a.localeCompare(b));
    return { path, privs: held.map(([privilege]) => privilege), notPropagated: held.filter(([, propagates]) => !propagates).map(([privilege]) => privilege) };
  });
  return { connection, subject, paths: paths.filter((entry) => entry.privs.length) };
}

/** Answer of POST /api/v1/proxmox/:connection/access/users; the password is never in it. */
export function proxmoxUserCreated({ userid, password, dry_run = false, groups = [], enabled = true, expire, ...rest }: ProxmoxNewUser): ProxmoxUserCreated {
  const realm = userid.split("@")[1] ?? "";
  const text = { email: null, firstname: null, lastname: null, comment: null, ...rest };
  const note = realm === "pam" ? "It only enters with a user of the same name in the system of each node, which is not created here." : password ? null : "Without a password it does not enter the web interface; its API tokens work.";
  return { connection: "casa", dryRun: dry_run, changed: !dry_run, plan: { userid, realm, ...text, groups, enabled, expire: !expire || expire === "never" ? null : expire, password: password ? "set" : null, note, warning: null } };
}

export const PVE_TOKEN_SECRET = "5f2c9a4e-7b1d-4c86-9e03-2a6d8f0b7c15";
/** Answer of POST /api/v1/proxmox/:connection/access/tokens: the secret comes once, unless it was saved. */
export function proxmoxTokenCreated({ userid, name, comment, expire, privsep = true, save_connection, dry_run = false }: ProxmoxNewToken): ProxmoxTokenCreated {
  const tokenid = `${userid}!${name}`;
  return {
    connection: "casa", dryRun: dry_run, changed: !dry_run, tokenid,
    plan: { tokenid, userid, name, comment: comment ?? null, expire: !expire || expire === "never" ? null : expire, privsep, saveConnection: save_connection ?? null, warning: privsep ? null : `The token has every privilege of ${userid}, also the ones it gets later.` },
    secret: dry_run || save_connection ? null : PVE_TOKEN_SECRET,
    savedConnection: dry_run ? null : (save_connection ?? null),
    hint: privsep && !dry_run ? "Its privileges are separate and it has none, so it can do nothing yet." : null,
  };
}

const PVE_LOSES = "SetupVibe may lose its access to this server.";
/** The plan of a `proxmox access` command as the service answers it, from what was asked; a refusal comes in `refused`. */
export function proxmoxAccessAnswer(sample: ProxmoxAccessSample, command: readonly string[], args: readonly string[] = [], options: Record<string, string | true> = {}): { plan?: Record<string, unknown>; refused?: string } {
  const [kind, action] = command.slice(2);
  const words = (value: string | true | undefined) => (typeof value === "string" ? value.split(",").filter(Boolean) : []);
  const [id = "", name = ""] = args;
  const uses = (row: ProxmoxAclEntry) => `${row.path} (${row.subject})`;
  const change = (row: Record<string, unknown>, fields: string[]) =>
    fields.flatMap((field) => {
      if (options[field] === undefined) return [];
      const current = Array.isArray(row[field]) ? (row[field] as string[]).join(", ") : ((row[field] as string | null) || null);
      const next = field === "groups" ? words(options[field]).join(", ") : options[field] === "never" ? null : String(options[field]);
      return (current ?? "") === (next ?? "") ? [] : [{ field, current: current || null, next: next || null }];
    });
  if (kind === "user") {
    const user = sample.users.find((row) => row.userid === id);
    if (!user) return { refused: `No user "${id}".` };
    if (action === "remove") {
      const tokens = sample.tokens.filter((row) => row.userid === id).map((row) => row.tokenid);
      return { plan: { userid: id, user, tokens, permissions: sample.acl.filter((row) => row.subject === id || tokens.includes(row.subject)), warning: tokens.length ? `What uses its API tokens stops working: ${tokens.join(", ")}.` : null } };
    }
    const changes = change(user as unknown as Record<string, unknown>, ["email", "firstname", "lastname", "comment", "groups", "expire"]);
    if (options.enable || options.disable) changes.push({ field: "enabled", current: user.enabled ? "yes" : "no", next: options.enable ? "yes" : "no" });
    const left = options.groups === undefined ? [] : user.groups.filter((group) => !words(options.groups).includes(group));
    const needsAllowSelf = user.self && left.length > 0;
    return { plan: { userid: id, changes, needsAllowSelf, warning: needsAllowSelf ? `This connection uses ${id}, which would leave ${left.join(", ")} and what is given there: ${PVE_LOSES}` : options.disable && user.tokens ? "Its API tokens stop working too." : null } };
  }
  if (kind === "group") {
    if (action === "create") return { plan: { groupid: id, comment: options.comment ?? null, warning: null } };
    const group = sample.groups.find((row) => row.groupid === id);
    if (!group) return { refused: `No group "${id}".` };
    if (action === "set") return { plan: { groupid: id, changes: change(group as unknown as Record<string, unknown>, ["comment"]), warning: null } };
    const needsAllowSelf = sample.users.some((row) => row.self && row.groups.includes(id));
    const lose = group.users.length ? `${group.users.join(", ")} ${group.users.length === 1 ? "stays, and loses" : "stay, and lose"} what the group can do.` : "";
    return { plan: { groupid: id, members: group.users, permissions: sample.acl.filter((row) => row.type === "group" && row.subject === id), needsAllowSelf, warning: [lose, needsAllowSelf ? `The user of this connection is in it: ${PVE_LOSES}` : ""].filter(Boolean).join(" ") || null } };
  }
  if (kind === "role") {
    if (action === "create") return { plan: { roleid: id, privs: words(options.privs), warning: null } };
    const role = sample.roles.find((row) => row.roleid === id);
    if (!role) return { refused: `No role "${id}".` };
    const usedBy = sample.acl.filter((row) => row.roleid === id);
    if (action === "remove") return usedBy.length ? { refused: `${id} is not removed: it is in use on ${usedBy.map(uses).join(", ")}. Take these permissions first, with \`proxmox access acl revoke\`.` } : { plan: { roleid: id, privs: role.privs, warning: null } };
    const next = options.privs === undefined ? [...role.privs.filter((privilege) => !words(options["remove-privs"]).includes(privilege)), ...words(options["add-privs"])].sort() : words(options.privs);
    const added = next.filter((privilege) => !role.privs.includes(privilege));
    const removed = role.privs.filter((privilege) => !next.includes(privilege));
    const self = usedBy.some((row) => row.self);
    const warning = [usedBy.length ? `It changes at once what it allows on ${usedBy.map(uses).join(", ")}.` : "", removed.length && self ? `This connection has this role: ${PVE_LOSES}` : ""].filter(Boolean).join(" ") || null;
    return { plan: { roleid: id, current: role.privs, next, added, removed, usedBy, needsAllowSelf: removed.length > 0 && self, warning } };
  }
  if (kind === "token") {
    const token = sample.tokens.find((row) => row.tokenid === `${id}!${name}`);
    if (!token) return { refused: `No token "${id}!${name}".` };
    if (action === "remove") return { plan: { tokenid: token.tokenid, token, permissions: sample.acl.filter((row) => row.subject === token.tokenid), warning: "What uses it stops working at once." } };
    const changes = change(token as unknown as Record<string, unknown>, ["comment", "expire"]);
    const privsep = options.privsep ? true : options["no-privsep"] ? false : token.privsep;
    const word = (on: boolean) => (on ? "separate" : "the ones of the user");
    if (privsep !== token.privsep) changes.push({ field: "privsep", current: word(token.privsep), next: word(privsep) });
    const needsAllowSelf = token.self && privsep && !token.privsep;
    return { plan: { tokenid: token.tokenid, changes, privsep, needsAllowSelf, warning: needsAllowSelf ? `From then on it can do only what is given to the token itself. This connection uses it: ${PVE_LOSES}` : null } };
  }
  const type = (["user", "group", "token"] as const).find((entry) => options[entry] !== undefined)!;
  const subject = String(options[type]);
  const target = String(options.path);
  const roleid = String(options.role);
  const found = sample.acl.find((row) => row.path === target && row.roleid === roleid && row.type === type && row.subject === subject);
  const self = found?.self ?? sample.tokens.some((row) => row.self && row.tokenid === subject);
  const common = { target, roleid, privs: sample.roles.find((row) => row.roleid === roleid)?.privs ?? [], type, subject, current: found ? { propagate: found.propagate } : null, self };
  if (action === "revoke") return { plan: { ...common, absent: !found, needsAllowSelf: self && found !== undefined, warning: self && found ? `It is a permission of the access of this connection: ${PVE_LOSES}` : null } };
  return { plan: { ...common, propagate: !options["no-propagate"], warning: self ? `It reaches this connection, and on this path it replaces what comes from above: ${PVE_LOSES}` : null } };
}

type FirewallRuleData = Omit<ProxmoxFirewallRule, "coversManagement">;
/** The firewall of one level, as Proxmox keeps it. */
export interface ProxmoxFirewallState {
  enabled: boolean;
  policyIn: string | null;
  policyOut: string | null;
  filters: Record<ProxmoxFirewallFilter, boolean> | null;
  rules: FirewallRuleData[];
  aliases: ProxmoxFirewallAlias[];
  ipsets: Array<{ name: string; comment: string | null; entries: ProxmoxIpsetEntry[] }>;
  log: string[];
}
/** The firewall of a server (spec 0102), from which its reads and its plans come. */
export interface ProxmoxFirewallSample {
  cluster: ProxmoxFirewallState;
  nodes: Record<string, ProxmoxFirewallState>;
  guests: Record<number, ProxmoxFirewallState & { node: string; type: "vm" | "lxc"; name: string }>;
  groups: Array<{ group: string; comment: string | null; rules: FirewallRuleData[] }>;
  macros: ProxmoxFirewallMacro[];
  /** Places that could not be read, and may use a group or an alias. */
  notRead: string[];
}

export const pveRule = (extra: Partial<FirewallRuleData> = {}): FirewallRuleData => ({ pos: 0, direction: "in", action: "ACCEPT", group: null, macro: null, proto: null, source: null, dest: null, sport: null, dport: null, iface: null, log: null, enabled: true, comment: null, ...extra });
const placed = (...rules: Array<Partial<FirewallRuleData>>) => rules.map((rule, pos) => pveRule({ ...rule, pos }));
const PVE_FILTERS = { dhcp: true, ipfilter: false, macfilter: true, ndp: true, radv: false };
export const pveFirewallState = (extra: Partial<ProxmoxFirewallState> = {}): ProxmoxFirewallState => ({ enabled: true, policyIn: "DROP", policyOut: "ACCEPT", filters: null, rules: [], aliases: [], ipsets: [], log: [], ...extra });

/** The datacenter with its firewall on and the management covered by the IP set `gerencia`, the group `web`, the node pve1, the machine 100 with rules and the 101 with its firewall off. */
export function proxmoxFirewall(extra: Partial<ProxmoxFirewallSample> = {}): ProxmoxFirewallSample {
  return {
    cluster: pveFirewallState({
      rules: placed(
        { proto: "tcp", dport: "8006", source: "+gerencia", comment: "Painel do Proxmox" },
        { macro: "SSH", source: "+gerencia", comment: "SSH da equipe" },
        { direction: "group", action: null, group: "web", comment: "Sites" },
        { proto: "tcp", dport: "8000:8100", source: "escritorio", enabled: false, comment: "Ambiente de teste" },
        { action: "DROP", proto: "udp", dport: "111", log: "info" },
        { direction: "out", macro: "DNS", comment: "Consultas de nome" },
      ),
      aliases: [
        { name: "escritorio", cidr: "203.0.113.0/24", comment: "Rede do escritório" },
        { name: "filial", cidr: "198.51.100.0/24", comment: null },
      ],
      ipsets: [{ name: "gerencia", comment: "Quem administra", entries: [{ cidr: "10.0.0.0/24", nomatch: false, comment: "Rede da equipe" }, { cidr: "100.64.0.0/10", nomatch: false, comment: "Tailscale" }] }],
    }),
    nodes: {
      pve1: pveFirewallState({
        policyIn: null, policyOut: null,
        rules: placed({ proto: "tcp", dport: "3128", source: "+gerencia", comment: "Console das máquinas" }, { action: "DROP", proto: "tcp", dport: "111" }),
        log: ["0 5 PVEFW-HOST-IN 27/Dec/2026:09:14:02 policy DROP: IN=vmbr0 SRC=203.0.113.80 DST=203.0.113.10 PROTO=TCP DPT=23", "0 5 PVEFW-HOST-IN 27/Dec/2026:09:14:31 policy DROP: IN=vmbr0 SRC=198.51.100.7 DST=203.0.113.10 PROTO=TCP DPT=5900"],
      }),
    },
    guests: {
      100: {
        node: "pve1", type: "vm", name: "web",
        ...pveFirewallState({
          filters: PVE_FILTERS,
          rules: placed({ direction: "group", action: null, group: "web", iface: "net0" }, { macro: "SSH", source: "dc/escritorio", iface: "net0", comment: "SSH do escritório" }, { direction: "out", action: "REJECT", proto: "tcp", dport: "25", comment: "Sem envio direto de e-mail" }),
          log: ["100 6 tap100i0-IN 27/Dec/2026:10:02:18 policy DROP: SRC=198.51.100.7 DST=203.0.113.20 PROTO=TCP DPT=3306"],
        }),
      },
      101: { node: "pve1", type: "lxc", name: "banco", ...pveFirewallState({ enabled: false, filters: PVE_FILTERS }) },
    },
    groups: [{ group: "web", comment: "Sites públicos", rules: placed({ macro: "HTTP" }, { macro: "HTTPS" }) }],
    macros: [
      { macro: "DNS", description: "Domain Name System traffic (upd and tcp)" },
      { macro: "HTTP", description: "Hypertext Transfer Protocol (WWW)" },
      { macro: "HTTPS", description: "Hypertext Transfer Protocol (WWW) over SSL" },
      { macro: "Ping", description: "ICMP echo request" },
      { macro: "SSH", description: "Secure shell traffic" },
    ],
    notRead: [],
    ...extra,
  };
}

/** Nothing defined, as Proxmox comes: the firewall off at the datacenter. */
export const proxmoxFirewallEmpty = () => proxmoxFirewall({ cluster: pveFirewallState({ enabled: false }), nodes: { pve1: pveFirewallState({ policyIn: null, policyOut: null }) }, guests: {}, groups: [] });

/** Which level a read or a command is about. */
type FirewallAt = { node?: string | null; guest?: string | number | null; group?: string | null };
function firewallAt(sample: ProxmoxFirewallSample, { node, guest, group }: FirewallAt): { level: ProxmoxFirewallLevel; state: ProxmoxFirewallState } | undefined {
  if (group) {
    const found = sample.groups.find((row) => row.group === group);
    return found && { level: { kind: "group", group }, state: pveFirewallState({ rules: found.rules }) };
  }
  if (node) return sample.nodes[node] && { level: { kind: "node", node }, state: sample.nodes[node]! };
  if (!guest) return { level: { kind: "cluster" }, state: sample.cluster };
  const own = sample.guests[Number(guest)];
  return own && { level: { kind: "guest", vmid: Number(guest), node: own.node, type: own.type, name: own.name }, state: own };
}

/** Digest of a list of rules: another list, another digest. */
export function pveRulesDigest(rules: FirewallRuleData[]): string | null {
  let sum = 7;
  for (const char of JSON.stringify(rules)) sum = (sum * 31 + char.charCodeAt(0)) >>> 0;
  return rules.length ? sum.toString(16).padStart(8, "0") : null;
}

/** Whether a rule accepts port 8006 from some address. */
function pveCovers(sample: ProxmoxFirewallSample, rule: FirewallRuleData): boolean {
  if (!rule.enabled || rule.direction !== "in" || rule.action !== "ACCEPT" || rule.macro !== null || rule.iface !== null) return false;
  if (rule.proto !== null && rule.proto !== "tcp") return false;
  const [first = 0, last = first] = (rule.dport ?? "8006").split(":").map(Number);
  const set = rule.source?.startsWith("+") ? sample.cluster.ipsets.find((row) => row.name === rule.source!.slice(1)) : undefined;
  return first <= 8006 && 8006 <= last && (!rule.source?.startsWith("+") || Boolean(set?.entries.some((entry) => !entry.nomatch)));
}
const PVE_BUILTIN = "Proxmox itself accepts ports 8006 and 22 from the IP set management and from the local network of the node, but who comes from another network, such as Tailscale, needs a rule";
export const PVE_UNCOVERED = `no rule of the datacenter or of the node accepts port 8006 from SetupVibe; ${PVE_BUILTIN}`;
function pveManagement(sample: ProxmoxFirewallSample): ProxmoxPortExposure {
  const rule = sample.cluster.rules.find((row) => pveCovers(sample, row));
  return rule ? { covered: true, by: { place: `datacenter rule ${rule.pos}`, source: rule.source }, reason: null } : { covered: false, by: null, reason: PVE_UNCOVERED };
}
const publicPveRules = (sample: ProxmoxFirewallSample, at: ProxmoxFirewallLevel, rules: FirewallRuleData[]): ProxmoxFirewallRule[] => rules.map((rule) => ({ ...rule, coversManagement: at.kind !== "guest" && pveCovers(sample, rule) }));

/** Where a group, an alias or an IP set is used. */
function pveUses(sample: ProxmoxFirewallSample, kind: "group" | "alias" | "ipset", name: string): ProxmoxFirewallUse[] {
  const cites = (rule: FirewallRuleData) => (kind === "group" ? rule.group === name : [rule.source, rule.dest].some((value) => value?.replace(/^dc\//, "") === (kind === "ipset" ? `+${name}` : name)));
  const lists: Array<[string, FirewallRuleData[]]> = [["datacenter", sample.cluster.rules], ...Object.entries(sample.nodes).map(([node, state]): [string, FirewallRuleData[]] => [`node ${node}`, state.rules]), ...Object.entries(sample.guests).map(([vmid, state]): [string, FirewallRuleData[]] => [`guest ${vmid}`, state.rules]), ...sample.groups.map((row): [string, FirewallRuleData[]] => [`group ${row.group}`, row.rules])];
  const entries = kind === "alias" ? sample.cluster.ipsets.filter((set) => set.entries.some((entry) => entry.cidr === name)).map((set) => ({ place: `IP set ${set.name}` })) : [];
  return [...lists.flatMap(([place, rules]) => rules.filter(cites).map((rule) => ({ place: `${place} rule ${rule.pos}` }))), ...entries];
}

type FirewallAnswer = ProxmoxFirewallReads[keyof ProxmoxFirewallReads] | ProxmoxFirewallGroupData | ProxmoxFirewallIpsetData;
/** A read under `/proxmox/:connection/firewall`; undefined when there is no such level, group or IP set. */
export function proxmoxFirewallRead(sample: ProxmoxFirewallSample, resource: string, name: string | undefined, query: URLSearchParams, connection = "casa"): FirewallAnswer | undefined {
  const at = firewallAt(sample, { node: query.get("node"), guest: query.get("guest"), group: resource === "rules" ? query.get("group") : null });
  if (!at) return undefined;
  const { level, state } = at;
  if (resource === "groups" && name !== undefined) {
    const found = sample.groups.find((row) => row.group === name);
    return found && { connection, group: { group: name, comment: found.comment, rules: publicPveRules(sample, { kind: "group", group: name }, found.rules), digest: pveRulesDigest(found.rules), usedBy: pveUses(sample, "group", name) }, notRead: sample.notRead };
  }
  if (resource === "ipsets" && name !== undefined) {
    const ipset = state.ipsets.find((row) => row.name === name);
    return ipset && { connection, ipset };
  }
  switch (resource) {
    case "summary": {
      const { enabled, policyIn, policyOut, filters } = state;
      const inLevel = (count: number) => (level.kind === "node" ? null : count);
      return {
        connection,
        firewall: {
          level, enabled, policyIn, policyOut, filters, effective: enabled && sample.cluster.enabled, other: {}, cardsWithout: [],
          counts: { rules: state.rules.length, groups: level.kind === "cluster" ? sample.groups.length : null, aliases: inLevel(state.aliases.length), ipsets: inLevel(state.ipsets.length) },
          management: pveManagement(sample), ssh: { covered: true, by: { place: "datacenter rule 1", source: "+gerencia" }, reason: null }, builtin: { exists: false, entries: [] },
        },
      };
    }
    case "rules": return { connection, level, rules: publicPveRules(sample, level, state.rules), digest: pveRulesDigest(state.rules) };
    case "groups": return { connection, groups: sample.groups.map(({ group, comment, rules }) => ({ group, comment, rules: rules.length, usedBy: pveUses(sample, "group", group) })), notRead: sample.notRead };
    case "aliases": return { connection, aliases: state.aliases };
    case "ipsets": return { connection, ipsets: state.ipsets.map((set) => ({ name: set.name, comment: set.comment, entries: set.entries.length })) };
    case "macros": return { connection, macros: sample.macros };
    case "log": return { connection, level, lines: state.log.map((line, index) => ({ n: index + 1, text: line })) };
    default: return undefined;
  }
}

const PVE_LOCKOUT = "SetupVibe and the web interface of Proxmox may become unreachable";
/** Compares the way to port 8006 before and after a change, as the service does. */
function pveLockout(before: ProxmoxFirewallSample, after: ProxmoxFirewallSample): { management: ProxmoxPortExposure | null; needsAllowLockout: boolean; managementCommand: string | null; warning: string | null } {
  const open = (sample: ProxmoxFirewallSample) => !sample.cluster.enabled || sample.cluster.policyIn === "ACCEPT" || pveManagement(sample).covered;
  const management = pveManagement(after);
  if (open(after) || !open(before)) return { management, needsAllowLockout: false, managementCommand: null, warning: null };
  return { management, needsAllowLockout: true, managementCommand: "setupvibe server proxmox firewall rule add --direction in --action ACCEPT --proto tcp --dport 8006", warning: `${PVE_LOCKOUT}: ${management.reason}.` };
}

const RULE_TEXTS = ["macro", "proto", "source", "dest", "sport", "dport", "iface", "log", "comment"] as const;
/** The plan of a `proxmox firewall` command as the service answers it, from what was asked; a refusal comes in `refused`. */
export function proxmoxFirewallAnswer(sample: ProxmoxFirewallSample, command: readonly string[], args: readonly string[] = [], options: Record<string, string | true> = {}): { plan?: Record<string, unknown>; refused?: string } {
  const [kind, action] = command.slice(2);
  const word = (key: string) => (typeof options[key] === "string" ? (options[key] as string) : undefined);
  const at = firewallAt(sample, { node: word("node"), guest: word("guest"), group: kind === "rule" ? word("group") : undefined });
  if (!at) return { refused: "No such level." };
  const { level, state } = at;
  const common = { connection: "casa", node: "node" in level ? level.node : null, level };
  /** The sample with another state in the level of the command. */
  const having = (next: Partial<ProxmoxFirewallState>): ProxmoxFirewallSample =>
    level.kind === "cluster" ? { ...sample, cluster: { ...sample.cluster, ...next } } : level.kind === "group" ? { ...sample, groups: sample.groups.map((row) => (row.group === level.group ? { ...row, rules: next.rules ?? row.rules } : row)) } : sample;
  const [name = "", cidr = ""] = args;
  const comment = word("comment") || null;
  const enabledNext = options.enable ? true : options.disable ? false : undefined;
  type Change = { field: string; current: string | null; next: string | null };
  const differs = (field: string, current: string | null, next: string | null | undefined): Change[] => (next === undefined || next === current ? [] : [{ field, current, next }]);
  const asked = (key: string) => (word(key) === undefined ? undefined : word(key) || null);
  const onOff = (on: boolean) => (on ? "on" : "off");

  if (kind === "options") {
    const changes = [...differs("enabled", onOff(state.enabled), enabledNext === undefined ? undefined : onOff(enabledNext)), ...differs("policyIn", state.policyIn, word("policy-in")), ...differs("policyOut", state.policyOut, word("policy-out")),
      ...Object.entries(state.filters ?? {}).flatMap(([filter, on]) => differs(filter, onOff(on), options[filter] ? "on" : options[`no-${filter}`] ? "off" : undefined))];
    const next = having({ enabled: enabledNext ?? state.enabled, policyIn: word("policy-in") ?? state.policyIn });
    return { plan: { ...common, changes, ...pveLockout(sample, next) } };
  }
  if (kind === "group") {
    const found = sample.groups.find((row) => row.group === name);
    if (action === "create") return found ? { refused: `The group ${name} already exists.` } : { plan: { ...common, name, comment } };
    if (!found) return { refused: `No group "${name}".` };
    if (action === "set") return { plan: { ...common, name, changes: [...differs("name", name, word("rename")), ...differs("comment", found.comment, asked("comment"))] } };
    return { plan: { ...common, name, rules: found.rules, usedBy: pveUses(sample, "group", name), notRead: sample.notRead } };
  }
  if (kind === "alias") {
    const found = state.aliases.find((row) => row.name === name);
    if (action === "create") return found ? { refused: `The alias ${name} already exists.` } : { plan: { ...common, name, cidr: word("cidr"), comment } };
    if (!found) return { refused: `No alias "${name}".` };
    if (action === "set") return { plan: { ...common, name, changes: [...differs("cidr", found.cidr, word("cidr")), ...differs("comment", found.comment, asked("comment"))], management: null, needsAllowLockout: false, managementCommand: null, warning: null } };
    return { plan: { ...common, name, cidr: found.cidr, usedBy: pveUses(sample, "alias", name), notRead: sample.notRead } };
  }
  if (kind === "ipset") {
    const found = state.ipsets.find((row) => row.name === name);
    if (action === "create") return found ? { refused: `The IP set ${name} already exists.` } : { plan: { ...common, name, comment } };
    if (!found) return { refused: `No IP set "${name}".` };
    if (action === "remove") return { plan: { ...common, name, entries: found.entries, needsForce: found.entries.length > 0, usedBy: pveUses(sample, "ipset", name), notRead: sample.notRead } };
    const present = found.entries.find((entry) => entry.cidr === cidr);
    if (action === "add" && present) return { refused: `${cidr} is already in the IP set ${name}.` };
    const entry = present ?? { cidr, nomatch: options.nomatch === true, comment };
    const entries = action === "add" ? [...found.entries, entry] : found.entries.filter((row) => row !== present);
    return { plan: { ...common, name, entry, ...pveLockout(sample, having({ ipsets: state.ipsets.map((set) => (set === found ? { ...set, entries } : set)) })) } };
  }

  const rules = state.rules;
  const digest = pveRulesDigest(rules);
  const outcome = (next: FirewallRuleData[]) => pveLockout(sample, having({ rules: next.map((rule, pos) => ({ ...rule, pos })) }));
  if (action === "add") {
    const group = word("use-group") ?? null;
    const pos = Number(word("pos") ?? 0);
    const texts = Object.fromEntries(RULE_TEXTS.map((key) => [key, word(key) || null]));
    const rule = pveRule({ pos, direction: group ? "group" : (word("direction") ?? "in"), action: group ? null : (word("action") ?? null), group, ...texts, enabled: enabledNext ?? true });
    const lockout = outcome(rules.toSpliced(pos, 0, rule));
    const open = rule.enabled && rule.direction === "in" && rule.action === "ACCEPT" && rule.source === null ? "It accepts from anywhere: use --source to say who may come in." : null;
    return { plan: { ...common, digest, ...lockout, warning: [lockout.warning, open].filter(Boolean).join(" ") || null, pos, rule } };
  }
  const pos = Number(name);
  const rule = rules[pos];
  if (!rule) return { refused: `No rule ${pos}: the positions are 0 to ${rules.length - 1}.` };
  if (action === "remove") return { plan: { ...common, digest, ...outcome(rules.toSpliced(pos, 1)), pos, rule } };
  if (action === "move") {
    const to = Number(word("to"));
    const current = rules.map((_, index) => index);
    const next = current.toSpliced(pos, 1).toSpliced(to, 0, pos);
    return { plan: { ...common, digest, ...outcome(next.map((index) => rules[index]!)), pos, to, rule, rules, order: { current, next } } };
  }
  const changes = [...differs("direction", rule.direction, word("direction")), ...differs("action", rule.action, word("action")), ...differs("group", rule.group, word("use-group")), ...RULE_TEXTS.flatMap((key) => differs(key, rule[key], asked(key))), ...differs("enabled", onOff(rule.enabled), enabledNext === undefined ? undefined : onOff(enabledNext))];
  const changed = { ...rule, ...Object.fromEntries(changes.map(({ field, next }) => [field, field === "enabled" ? next === "on" : next])) };
  return { plan: { ...common, digest, ...outcome(rules.with(pos, changed)), pos, rule: changed, changes } };
}

/* ----------------------------------------------- Cluster, spec 0103 */

/** The cluster of a server (spec 0103), from which its reads and its plans come. */
export interface ProxmoxClusterSample {
  cluster: ProxmoxClusterStatus;
  options: ProxmoxClusterReads["cluster/options"];
  ha: ProxmoxHaStatus;
  resources: ProxmoxHaResource[];
  /** Null on a server that changed the groups for rules. */
  groups: Array<Omit<ProxmoxHaGroup, "usedBy">> | null;
  /** Machines of the server. */
  guests: ProxmoxGuest[];
  /** A local connection, which runs as root; an API token does not create a cluster nor remove a node. */
  local: boolean;
}

const OPTION_DEFAULTS: Record<ProxmoxClusterOptionName, string> = {
  keyboard: "chosen by Proxmox", language: "the one of the browser", console: "chosen by Proxmox", migrationType: "secure", migrationNetwork: "the one of the cluster", bwlimit: "no limit", macPrefix: "BC:24:11", emailFrom: "root@<node>",
  httpProxy: "none", haShutdownPolicy: "conditional", description: "none", maxWorkers: "4",
};
const EXACT_OPTIONS: readonly string[] = ["migrationType", "macPrefix", "haShutdownPolicy", "maxWorkers"];
/** The options of the datacenter with these set, as the service reads them. */
export const pveClusterOptions = (set: Partial<Record<ProxmoxClusterOptionName, string>> = {}, extra: Partial<ProxmoxClusterReads["cluster/options"]> = {}): ProxmoxClusterReads["cluster/options"] => ({
  connection: "casa",
  options: (Object.keys(OPTION_DEFAULTS) as ProxmoxClusterOptionName[]).map((name) => ({ name, value: set[name] ?? null, default: OPTION_DEFAULTS[name], isDefault: set[name] === undefined || (EXACT_OPTIONS.includes(name) && set[name] === OPTION_DEFAULTS[name]) })),
  other: [], complete: true, warning: null, ...extra,
});
export const pveClusterNode = (id: number, extra: Partial<ProxmoxClusterNode> = {}): ProxmoxClusterNode => ({ name: `pve${id}`, id, address: `10.10.0.1${id}`, online: true, votes: 1, local: id === 1, links: [{ link: 0, address: `10.10.0.1${id}` }], ...extra });
const pveVotes = (nodes: readonly ProxmoxClusterNode[]) => {
  const sum = (list: readonly ProxmoxClusterNode[]) => list.reduce((total, node) => total + (node.votes ?? 0), 0);
  return { expected: sum(nodes), total: sum(nodes.filter((node) => node.online)), needed: Math.floor(sum(nodes) / 2) + 1 };
};
/** The status of a cluster of these nodes. */
export function pveCluster(nodes: ProxmoxClusterNode[], name = "lab"): ProxmoxClusterStatus {
  const votes = pveVotes(nodes);
  const quorate = votes.total >= votes.needed;
  return { clustered: true, name, quorate, votes, nodes, warning: quorate ? null : "The cluster has no quorum." };
}
export const pveHaResource = (vmid: number, name: string, extra: Partial<ProxmoxHaResource> = {}): ProxmoxHaResource => ({ sid: `${extra.type ?? "vm"}:${vmid}`, vmid, type: "vm", name, state: "started", status: "started", node: "pve1", group: null, maxRestart: 1, maxRelocate: 1, comment: null, ...extra });

/** The cluster `lab` with quorum: pve1, of the connection, pve2, online, and pve3, offline; three machines in the high availability, the group `principal` and a migration network. */
export function proxmoxClusterSample(extra: Partial<ProxmoxClusterSample> = {}): ProxmoxClusterSample {
  return {
    cluster: pveCluster([pveClusterNode(1), pveClusterNode(2, { links: [{ link: 0, address: "10.10.0.12" }, { link: 1, address: "10.20.0.12" }] }), pveClusterNode(3, { online: false })]),
    options: pveClusterOptions({ migrationType: "secure", migrationNetwork: "10.20.0.0/24", keyboard: "pt-br" }, { other: [{ name: "crs", value: "ha=static" }, { name: "next-id", value: "lower=100,upper=9999" }] }),
    ha: { quorate: true, master: "pve1", masterState: "active", nodes: [{ node: "pve1", state: "active" }, { node: "pve2", state: "idle" }, { node: "pve3", state: "old timestamp - dead?" }], warning: null },
    resources: [
      pveHaResource(100, "web", { group: "principal", maxRestart: 2, comment: "Site da empresa" }),
      pveHaResource(101, "banco", { type: "ct", status: "error" }),
      pveHaResource(102, "laboratorio", { state: "stopped", status: "stopped" }),
    ],
    groups: [{ group: "principal", nodes: [{ node: "pve1", priority: 2 }, { node: "pve2", priority: 1 }], restricted: true, nofailback: false, comment: "Nós com disco rápido" }],
    guests: proxmoxConnection().guests,
    local: false,
    ...extra,
  };
}
/** A server in no cluster. */
export const proxmoxClusterAlone = (extra: Partial<ProxmoxClusterSample> = {}) =>
  proxmoxClusterSample({ cluster: { clustered: false, name: null, quorate: null, votes: null, nodes: [pveClusterNode(1, { votes: null, links: [] })], warning: null }, resources: [], groups: [], options: pveClusterOptions(), ...extra });

const pveGroups = (sample: ProxmoxClusterSample): ProxmoxHaGroup[] => (sample.groups ?? []).map((row) => ({ ...row, usedBy: sample.resources.filter((resource) => resource.group === row.group).map((resource) => resource.sid) }));

/** A read under `/proxmox/:connection/cluster` and `/ha`; undefined when there is none. */
export function proxmoxClusterRead(sample: ProxmoxClusterSample, resource: string, connection = "casa"): ProxmoxClusterReads[keyof ProxmoxClusterReads] | undefined {
  const { cluster } = sample;
  switch (resource) {
    case "cluster/status": return { connection, cluster };
    case "cluster/options": return { ...sample.options, connection };
    case "cluster/join-info": {
      if (!cluster.clustered) return undefined;
      const nodes = cluster.nodes.map(({ name, id, address, votes }) => ({ name, id, address, fingerprint: PVE_FINGERPRINT, votes }));
      return { connection, join: { cluster: cluster.name, node: nodes[0]!.name, address: nodes[0]!.address, fingerprint: PVE_FINGERPRINT, nodes } };
    }
    case "ha/status": return { connection, ha: sample.ha };
    case "ha/resources": return { connection, resources: sample.resources, warning: null };
    case "ha/groups": return { connection, supported: sample.groups !== null, groups: pveGroups(sample) };
    default: return undefined;
  }
}

const PVE_IGNORED = "While it is ignored, the high availability neither watches it nor moves it.";
const pveNodesText = (nodes: ProxmoxHaGroup["nodes"]) => nodes.map(({ node, priority }) => (priority ? `${node}:${priority}` : node)).join(",");
const said = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(" ") || null;

/** The plan of a `proxmox cluster` or `proxmox ha` command as the service answers it, from what was asked; a refusal comes in `refused`. */
export function proxmoxClusterAnswer(sample: ProxmoxClusterSample, command: readonly string[], args: readonly string[] = [], options: Record<string, string | true> = {}): { plan?: Record<string, unknown>; refused?: string } {
  const words = command.slice(1).join(" ");
  const [name = ""] = args;
  const word = (key: string) => (typeof options[key] === "string" ? (options[key] as string) : undefined);
  const { cluster } = sample;
  const common = { connection: "casa" };
  type Change = { field: string; current: string | null; next: string | null };
  const differs = (field: string, current: string | null, next: string | undefined): Change[] => (next === undefined || (next || null) === current ? [] : [{ field, current, next: next || null }]);
  const links = [word("link0"), word("link1")].filter((link) => link !== undefined);
  const linked = links.map((link, index) => ` --link${index} ${link}`).join("");
  const root = (what: string, line: string) => ({ node: "pve1", command: line, refusal: sample.local ? null : `Proxmox lets only root@pam itself ${what}, and refuses every API token, also the ones of root@pam. Do it on the node, as root, with: ${line}` });

  if (words === "cluster options set") {
    const changes = sample.options.options.flatMap((option) => differs(option.name, option.value, word(option.name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`))));
    return { plan: { ...common, changes, warning: changes.some((change) => change.next === "insecure") ? "With insecure, the memory of the machines is not encrypted on its way to the other node: use it only in a network of your own." : null } };
  }
  if (words === "cluster create") {
    if (cluster.clustered) return { refused: `This server is already in the cluster ${cluster.name}: a node is in only one.` };
    return { plan: { ...common, ...root("create a cluster", `pvecm create ${name}${linked}`), name, links, warning: "The name cannot be changed later. The services of the cluster are started on this node, and its configuration is kept." } };
  }
  if (words === "cluster join") {
    if (cluster.clustered) return { refused: `This server is already in the cluster ${cluster.name}: a node is in only one.` };
    const guests = sample.guests.map((guest) => ({ vmid: guest.vmid, name: guest.name }));
    const plan = root("join a cluster", `pvecm add ${word("hostname")} --fingerprint ${word("fingerprint")}${linked}`);
    return { plan: { ...common, ...plan, refusal: plan.refusal ?? "pvesh cannot do it.", hostname: word("hostname"), fingerprint: word("fingerprint"), links, guests, warning: "pve1 must have no machine." } };
  }
  if (words === "cluster node remove") {
    const node = cluster.nodes.find((row) => row.name === name);
    if (!node) return { refused: `No node "${name}".` };
    if (node.local || node.online) return { refused: `${name} is online: turn it off first, and do not turn it on again in this network.` };
    if (!cluster.quorate) return { refused: `The cluster has no quorum (${cluster.votes!.total} of ${cluster.votes!.expected} votes, and it needs ${cluster.votes!.needed}), and Proxmox removes no node without it. Bring nodes back first.` };
    const guests = sample.guests.filter((guest) => guest.node === name).map((guest) => ({ vmid: guest.vmid, name: guest.name }));
    return { plan: { ...common, ...root("remove a node", `pvecm delnode ${name}`), removed: name, guests, votes: pveVotes(cluster.nodes.filter((row) => row !== node)), warning: `${name} must never be turned on again in the same network with its present installation: it would still act as a node of the cluster.` } };
  }

  if (words.startsWith("ha group ")) {
    if (!sample.groups) return { refused: "This server no longer has groups in the high availability." };
    const found = pveGroups(sample).find((row) => row.group === name);
    const nodes = (word("nodes") ?? "").split(",").filter(Boolean).map((part) => ({ node: part.split(":")[0]!, priority: Number(part.split(":")[1] ?? 0) }));
    if (words === "ha group create") return found ? { refused: `The group ${name} already exists: change it with ha group set ${name}.` } : { plan: { ...common, group: name, nodes, restricted: options.restricted === true, nofailback: options.nofailback === true, comment: word("comment") || null } };
    if (!found) return { refused: `No group "${name}" in the high availability.` };
    if (words === "ha group remove") return found.usedBy.length ? { refused: `The group ${name} is used by ${found.usedBy.join(", ")}. Take them out of it first, with ha resource set <vmid> --group=.` } : { plan: { ...common, group: name, current: found } };
    const flag = (field: "restricted" | "nofailback") => differs(field, found[field] ? "yes" : "no", options[field] ? "yes" : options[`no-${field}`] ? "no" : undefined);
    const changes = [...differs("nodes", pveNodesText(found.nodes), word("nodes")), ...flag("restricted"), ...flag("nofailback"), ...differs("comment", found.comment, word("comment"))];
    return { plan: { ...common, group: name, changes, warning: found.usedBy.length && changes.some((change) => change.field !== "comment") ? `The high availability may move what is in the group: ${found.usedBy.join(", ")}.` : null } };
  }

  const vmid = Number(name);
  const state = word("state");
  const off = state === "stopped" || state === "disabled";
  const group = pveGroups(sample).find((row) => row.group === word("group"));
  const leaves = (node: string | null) => group && node && !group.nodes.some((row) => row.node === node) && `The group ${group.group} does not have ${node}, where the machine is: the high availability moves it to ${group.nodes.map((row) => row.node).join(" or ")}.`;
  if (words === "ha resource add") {
    const guest = sample.guests.find((row) => row.vmid === vmid);
    if (!guest) return { refused: `No machine ${name}.` };
    if (sample.resources.some((row) => row.vmid === vmid)) return { refused: `${vmid} is already in the high availability. Change it with ha resource set ${vmid}.` };
    return { plan: { ...common, sid: `${guest.type === "vm" ? "vm" : "ct"}:${vmid}`, vmid, name: guest.name, state: state ?? "started", group: group?.group ?? null, maxRestart: Number(word("max-restart") ?? 1), maxRelocate: Number(word("max-relocate") ?? 1), comment: word("comment") || null,
      warning: said(off ? guest.status !== "stopped" && `The machine is ${guest.status}, and the high availability turns the machine off.` : state !== "ignored" && guest.status === "stopped" && "The machine is stopped, and the high availability starts it.", state === "ignored" && PVE_IGNORED, leaves(guest.node)) } };
  }
  const resource = sample.resources.find((row) => row.vmid === vmid);
  if (!resource) return { refused: `Machine ${name} is not in the high availability.` };
  const own = { ...common, sid: resource.sid, vmid, name: resource.name };
  if (words === "ha resource remove") return { plan: { ...own, resource, warning: "The machine stays as it is, and is no longer watched: if its node fails, nothing starts it on another one." } };
  if (words === "ha resource set") {
    const changes = [...differs("state", resource.state, state), ...differs("group", resource.group, word("group")), ...differs("maxRestart", String(resource.maxRestart), word("max-restart")), ...differs("maxRelocate", String(resource.maxRelocate), word("max-relocate")), ...differs("comment", resource.comment, word("comment"))];
    return { plan: { ...own, changes, warning: said(off && `The high availability turns the machine off${state === "disabled" ? ", and does not take it to another node when its node fails" : ""}.`, state === "started" && "The high availability turns the machine on, if it is off.", state === "ignored" && PVE_IGNORED, leaves(resource.node)) } };
  }
  const action = command.at(-1)!;
  const target = word("target");
  if (resource.node === target) return { refused: `${resource.sid} is already on ${target}.` };
  return { plan: { ...own, action, from: resource.node, target, warning: action === "relocate" ? `The machine is turned off and started again on ${target}.` : resource.type === "ct" ? `A container does not move while it runs: it is turned off and started again on ${target}.` : null } };
}

/** The present configuration of a guest, as the plan of `proxmox guest set` brings it (spec 0094). */
export function proxmoxSettings(extra: Partial<ProxmoxGuestSettings> = {}): ProxmoxGuestSettings {
  return { cores: 4, memoryMiB: 8192, swapMiB: null, name: "web", description: "Site e proxy reverso", onBoot: true, ...extra };
}

export const CONTAINER_ID = "3f9a1c7e5b2d4f6a8c0e1b3d5f7a9c2e3f9a1c7e5b2d4f6a8c0e1b3d5f7a9c2e";
export const IMAGE_ID = "sha256:7a9c2e3f9a1c7e5b2d4f6a8c0e1b3d5f7a9c2e3f9a1c7e5b2d4f6a8c0e1b3d5f";

export function docker() {
  return {
    containers: [
      { id: CONTAINER_ID, short_id: CONTAINER_ID.slice(0, 12), name: "web-1", image: "nginx:1.27", state: "running", status: "Up 3 hours", ports: [{ ip: "0.0.0.0", private: 80, public: 8080, type: "tcp" }], cpu_percent: 1.5, mem_bytes: 64 * 1024 ** 2, created: "2026-12-06T09:00:00.000Z" },
      { id: "b".repeat(64), short_id: "b".repeat(12), name: "db-1", image: "postgres:17", state: "exited", status: "Exited (0) 2 days ago", ports: [], cpu_percent: null, mem_bytes: null, created: "2026-12-01T09:00:00.000Z" },
    ],
    services: [{ id: "svc1", name: "api", mode: "replicated", replicas: 3, image: "api:2" }],
    stacks: [
      {
        name: "n8n-v3",
        services: 4,
        runningReplicas: 4,
        desiredReplicas: 4,
        origin: "adopted" as const,
        status: "running" as const,
        updatedAt: "2026-12-23T10:15:00.000Z",
        source: {
          path: "/home/luizeof/stacks-internos/n8n-v3/n8n.yaml",
          sha256: "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2",
          origin: "adopted" as const,
          missing: false,
          adoptedAt: "2026-12-22T14:00:00.000Z",
          updatedAt: "2026-12-23T10:15:00.000Z",
          deployedAt: "2026-12-22T14:05:00.000Z",
          deployedSha256: "0000000000000000000000000000000000000000000000000000000000000000",
          drift: true,
        },
      },
      {
        name: "postgres",
        services: 1,
        runningReplicas: 1,
        desiredReplicas: 1,
        origin: "adopted" as const,
        status: "running" as const,
        updatedAt: "2026-12-22T12:00:00.000Z",
        source: {
          path: "/home/luizeof/stacks-internos/postgres/postgres.yaml",
          sha256: "b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3",
          origin: "adopted" as const,
          missing: false,
          adoptedAt: "2026-12-22T12:00:00.000Z",
          updatedAt: "2026-12-22T12:00:00.000Z",
          deployedAt: "2026-12-22T12:00:00.000Z",
          deployedSha256: "b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3",
          drift: false,
        },
      },
      {
        name: "redis",
        services: 1,
        runningReplicas: 1,
        desiredReplicas: 1,
        origin: "none" as const,
        status: "running" as const,
        updatedAt: null,
        source: null,
      },
      {
        name: "portainer",
        services: 2,
        runningReplicas: 2,
        desiredReplicas: 2,
        origin: "portainer" as const,
        status: "running" as const,
        updatedAt: "2026-12-20T14:30:00.000Z",
        source: {
          path: "~/.setupvibe/portainer/stack.yml",
          sha256: "abc123def456abc123def456abc123def456abc123def456abc123def456abc1",
          origin: "portainer" as const,
          missing: false,
          adoptedAt: "2026-12-20T14:30:00.000Z",
          updatedAt: "2026-12-20T14:30:00.000Z",
          deployedAt: "2026-12-20T14:30:00.000Z",
          deployedSha256: "abc123def456abc123def456abc123def456abc123def456abc123def456abc1",
          drift: false,
        },
      },
    ],
    networks: [{ id: "net1", name: "bridge", driver: "bridge", scope: "local", containers: 2 }],
    volumes: [{ name: "pgdata", driver: "local", mountpoint: "/var/lib/docker/volumes/pgdata/_data", size_bytes: 190_000_000, size_measured_at: "2026-12-06T11:55:00.000Z" }],
    images: [{ id: IMAGE_ID, tags: ["nginx:1.27"], size_bytes: 190_000_000, created: "2026-11-20T09:00:00.000Z", in_use: 1 }],
  };
}

/** Sample Swarm stack details (spec 0088 + 0089): n8n-v3 (adopted + drift), postgres (adopted), redis (no source), portainer. */
export function stackDetails(): Record<string, DockerStackDetail> {
  return {
    "n8n-v3": {
      name: "n8n-v3",
      status: "running",
      origin: "adopted",
      source: {
        path: "/home/luizeof/stacks-internos/n8n-v3/n8n.yaml",
        sha256: "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2",
        origin: "adopted",
        missing: false,
        adoptedAt: "2026-12-22T14:00:00.000Z",
        updatedAt: "2026-12-23T10:15:00.000Z",
        deployedAt: "2026-12-22T14:05:00.000Z",
        deployedSha256: "0000000000000000000000000000000000000000000000000000000000000000",
        drift: true,
      },
      services: [
        { id: "svc_n8n_editor", name: "n8n-v3_editor", mode: "replicated", runningReplicas: 1, desiredReplicas: 1, replicas: "1/1", image: "n8nio/n8n:1.80.0", ports: [{ published: 5678, target: 5678, protocol: "tcp", mode: "ingress" }] },
        { id: "svc_n8n_worker", name: "n8n-v3_worker", mode: "replicated", runningReplicas: 2, desiredReplicas: 2, replicas: "2/2", image: "n8nio/n8n:1.80.0", ports: [] },
      ],
      networks: [{ id: "net_n8n", name: "network_swarm_public", driver: "overlay", scope: "swarm" }],
      configs: [{ id: "cfg_n8n", name: "n8n-v3_config" }],
      secrets: [{ id: "sec_n8n", name: "n8n-v3_encryption_key" }],
      file: {
        origin: "adopted",
        path: "/home/luizeof/stacks-internos/n8n-v3/n8n.yaml",
        yaml: `services:\n  editor:\n    image: n8nio/n8n:1.81.0\n    environment:\n      N8N_ENCRYPTION_KEY: troque-esta-chave\n    deploy:\n      replicas: 1\n  worker:\n    image: n8nio/n8n:1.80.0\n    deploy:\n      replicas: 2\n`,
        size: 196,
        sha256: "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2",
        updatedAt: "2026-12-23T10:15:00.000Z",
        versions: [],
      },
    },
    postgres: {
      name: "postgres",
      status: "running",
      origin: "adopted",
      source: {
        path: "/home/luizeof/stacks-internos/postgres/postgres.yaml",
        sha256: "b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3",
        origin: "adopted",
        missing: false,
        adoptedAt: "2026-12-22T12:00:00.000Z",
        updatedAt: "2026-12-22T12:00:00.000Z",
        deployedAt: "2026-12-22T12:00:00.000Z",
        deployedSha256: "b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3",
        drift: false,
      },
      services: [
        { id: "svc_pg_main", name: "postgres_postgres", mode: "replicated", runningReplicas: 1, desiredReplicas: 1, replicas: "1/1", image: "postgres:17-alpine", ports: [{ published: 5432, target: 5432, protocol: "tcp", mode: "ingress" }] },
      ],
      networks: [{ id: "net_pg", name: "network_swarm_public", driver: "overlay", scope: "swarm" }],
      configs: [],
      secrets: [],
      file: {
        origin: "adopted",
        path: "/home/luizeof/stacks-internos/postgres/postgres.yaml",
        yaml: `services:\n  postgres:\n    image: postgres:17-alpine\n    environment:\n      POSTGRES_PASSWORD: troque-esta-chave\n`,
        size: 112,
        sha256: "b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3",
        updatedAt: "2026-12-22T12:00:00.000Z",
        versions: [],
      },
    },
    redis: {
      name: "redis",
      status: "running",
      origin: "none",
      source: null,
      services: [
        { id: "svc_redis_main", name: "redis_redis", mode: "replicated", runningReplicas: 1, desiredReplicas: 1, replicas: "1/1", image: "redis:7-alpine", ports: [{ published: 6379, target: 6379, protocol: "tcp", mode: "ingress" }] },
      ],
      networks: [{ id: "net_redis", name: "network_swarm_public", driver: "overlay", scope: "swarm" }],
      configs: [],
      secrets: [],
      file: null,
    },
    portainer: {
      name: "portainer",
      status: "running",
      origin: "portainer",
      source: {
        path: "~/.setupvibe/portainer/stack.yml",
        sha256: "abc123def456abc123def456abc123def456abc123def456abc123def456abc1",
        origin: "portainer",
        missing: false,
        adoptedAt: "2026-12-20T14:30:00.000Z",
        updatedAt: "2026-12-20T14:30:00.000Z",
        deployedAt: "2026-12-20T14:30:00.000Z",
        deployedSha256: "abc123def456abc123def456abc123def456abc123def456abc123def456abc1",
        drift: false,
      },
      services: [
        { id: "svc_portainer_web", name: "portainer_portainer", mode: "replicated", runningReplicas: 1, desiredReplicas: 1, replicas: "1/1", image: "portainer/portainer-ce:2.24.0", ports: [{ published: 9443, target: 9443, protocol: "tcp", mode: "ingress" }] },
        { id: "svc_portainer_agent", name: "portainer_agent", mode: "global", runningReplicas: 1, desiredReplicas: 1, replicas: "1/1", image: "portainer/agent:2.24.0", ports: [] },
      ],
      networks: [{ id: "net_portainer", name: "portainer_agent_network", driver: "overlay", scope: "swarm" }],
      configs: [],
      secrets: [],
      file: {
        origin: "portainer",
        path: "~/.setupvibe/portainer/stack.yml",
        yaml: `services:\n  portainer:\n    image: portainer/portainer-ce:2.24.0\n    ports:\n      - target: 9443\n        published: 9443\n        protocol: tcp\n`,
        size: 138,
        sha256: "abc123def456abc123def456abc123def456abc123def456abc123def456abc1",
        updatedAt: "2026-12-20T14:30:00.000Z",
        versions: [],
      },
    },
  };
}

/** Sample candidate discovery result (spec 0089). */
export function stackCandidates(): DockerStackCandidatesResult {
  return {
    partial: false,
    scannedFiles: 14,
    searchPaths: ["~/stacks*", "~/stacks-internos", "/opt/stacks", "/srv", "~"],
    stacks: [
      {
        name: "n8n-v3",
        managed: true,
        sourcePath: "/home/luizeof/stacks-internos/n8n-v3/n8n.yaml",
        candidates: [
          {
            path: "/home/luizeof/stacks-internos/n8n-v3/n8n.yaml",
            score: 410,
            common: ["editor", "worker"],
            missing: [],
            onlyInFile: ["webhooks"],
            imageMatches: 2,
            imageDiffs: [],
          },
        ],
      },
      {
        name: "postgres",
        managed: true,
        sourcePath: "/home/luizeof/stacks-internos/postgres/postgres.yaml",
        candidates: [
          {
            path: "/home/luizeof/stacks-internos/postgres/postgres.yaml",
            score: 175,
            common: ["postgres"],
            missing: [],
            onlyInFile: [],
            imageMatches: 1,
            imageDiffs: [],
          },
        ],
      },
      {
        name: "redis",
        managed: false,
        sourcePath: null,
        candidates: [
          {
            path: "/home/luizeof/stacks-internos/redis/redis.yaml",
            score: 175,
            common: ["redis"],
            missing: [],
            onlyInFile: [],
            imageMatches: 1,
            imageDiffs: [],
          },
          {
            path: "/srv/backup/redis.yaml",
            score: 100,
            common: ["redis"],
            missing: [],
            onlyInFile: [],
            imageMatches: 0,
            imageDiffs: [{ service: "redis", fileImage: "redis:6", swarmImage: "redis:7-alpine" }],
          },
        ],
      },
      {
        name: "portainer",
        managed: true,
        sourcePath: "~/.setupvibe/portainer/stack.yml",
        candidates: [],
      },
    ],
  };
}

/** Sample visual topology graphs (spec 0089): n8n-v3 (with diffs), postgres (aligned), redis (no source). */
export function stackGraphs(): Record<string, DockerStackGraph> {
  const details = stackDetails();
  return {
    "n8n-v3": {
      stack: "n8n-v3",
      source: details["n8n-v3"]!.source ?? null,
      nodes: [
        {
          id: "service:editor",
          kind: "service",
          label: "editor",
          image: "n8nio/n8n:1.80.0",
          mode: "replicated",
          replicas: { running: 1, desired: 1 },
          state: "running",
          status: "diferente",
          diff: { fileImage: "n8nio/n8n:1.81.0", swarmImage: "n8nio/n8n:1.80.0" },
        },
        {
          id: "service:worker",
          kind: "service",
          label: "worker",
          image: "n8nio/n8n:1.80.0",
          mode: "replicated",
          replicas: { running: 2, desired: 2 },
          state: "running",
          status: "ok",
        },
        {
          id: "service:webhooks",
          kind: "service",
          label: "webhooks",
          image: "n8nio/n8n:1.81.0",
          mode: "replicated",
          replicas: { running: 0, desired: 1 },
          state: "stopped",
          status: "so-no-arquivo",
        },
        { id: "port:5678:5678/tcp", kind: "port", label: "5678:5678/tcp" },
        { id: "network:network_swarm_public", kind: "network", label: "network_swarm_public", external: true },
        { id: "volume:n8n_data", kind: "volume", label: "n8n_data", external: false },
        { id: "secret:n8n-v3_encryption_key", kind: "secret", label: "n8n-v3_encryption_key", external: true },
        { id: "config:n8n-v3_config", kind: "config", label: "n8n-v3_config", external: false },
      ],
      edges: [
        { from: "service:editor", to: "port:5678:5678/tcp", kind: "port" },
        { from: "service:editor", to: "network:network_swarm_public", kind: "network" },
        { from: "service:worker", to: "network:network_swarm_public", kind: "network" },
        { from: "service:editor", to: "volume:n8n_data", kind: "volume", target: "/home/node/.n8n" },
        { from: "service:editor", to: "secret:n8n-v3_encryption_key", kind: "secret" },
        { from: "service:worker", to: "config:n8n-v3_config", kind: "config" },
      ],
      diff: [
        { service: "editor", status: "diferente", fileImage: "n8nio/n8n:1.81.0", swarmImage: "n8nio/n8n:1.80.0" },
        { service: "webhooks", status: "so-no-arquivo", fileImage: "n8nio/n8n:1.81.0", fileReplicas: 1 },
      ],
    },
    redis: {
      stack: "redis",
      source: null,
      nodes: [
        {
          id: "service:redis",
          kind: "service",
          label: "redis",
          image: "redis:7-alpine",
          mode: "replicated",
          replicas: { running: 1, desired: 1 },
          state: "running",
          status: "ok",
        },
        { id: "port:6379:6379/tcp", kind: "port", label: "6379:6379/tcp" },
        { id: "network:network_swarm_public", kind: "network", label: "network_swarm_public", external: true },
        { id: "volume:redis_data", kind: "volume", label: "redis_data", external: true },
      ],
      edges: [
        { from: "service:redis", to: "port:6379:6379/tcp", kind: "port" },
        { from: "service:redis", to: "network:network_swarm_public", kind: "network" },
        { from: "service:redis", to: "volume:redis_data", kind: "volume", target: "/data" },
      ],
      diff: [],
    },
  };
}

/** Sheets of the items (spec 0052 / spec 0072), as GET /api/v1/inventory/:id answers them. */
export function itemInfo(id: "composer" | "php" | "bat" | "build-deps"): ItemInfo {
  if (id === "bat") {
    return {
      id: "bat",
      name: "bat",
      category: "cli",
      categoryName: { en: "CLI & Terminal", "pt-BR": "CLI e Terminal" },
      description: { en: "cat clone with syntax highlighting and Git integration.", "pt-BR": "Clone do cat com destaque de sintaxe e integração com Git." },
      details: { en: "bat displays files in the terminal with syntax highlighting, line numbers and Git markers.", "pt-BR": "O bat exibe arquivos no terminal com destaque de sintaxe, numeração de linhas e marcadores do Git." },
      homepage: "https://github.com/sharkdp/bat",
      status: "installed",
      method: "mise bat",
      version: "0.25.0",
      versionPolicy: "exact",
      installed: "0.25.0",
      installedAt: "2026-12-08T14:20:00.000Z",
      installedAtSource: "selection",
      binary: "/home/ana/.local/share/mise/shims/bat",
      verify: "bat --version",
      guide: batGuide,
      requires: [],
      requiredBy: [],
      bundles: [{ id: "base", name: { en: "Base", "pt-BR": "Base" } }],
      actions: ["remove"],
      command: "setupvibe linux remove bat",
    };
  }
  if (id === "build-deps") {
    return {
      id: "build-deps",
      name: "Build dependencies",
      category: "base",
      categoryName: { en: "Base", "pt-BR": "Base" },
      description: { en: "Compilers and native headers required to build runtimes.", "pt-BR": "Compiladores e cabeçalhos nativos necessários para compilar runtimes." },
      details: { en: "Installs build-essential, pkg-config, git, curl and native development headers via APT.", "pt-BR": "Instala build-essential, pkg-config, git, curl e cabeçalhos nativos de desenvolvimento via APT." },
      homepage: "https://packages.debian.org/stable/build-essential",
      status: "installed",
      method: "native",
      version: "system",
      versionPolicy: "system",
      installed: "system",
      installedAt: "2026-12-01T10:00:00.000Z",
      installedAtSource: "selection",
      binary: null,
      verify: "gcc --version && make --version && git --version",
      guide: buildDepsGuide,
      requires: [],
      requiredBy: [
        { id: "php", name: "PHP", status: "installed" },
        { id: "ruby", name: "Ruby", status: "available" },
      ],
      bundles: [{ id: "base", name: { en: "Base", "pt-BR": "Base" } }],
      actions: ["remove"],
      command: "setupvibe linux remove build-deps",
    };
  }
  const php = id === "php";
  return {
    id,
    name: php ? "PHP" : "Composer",
    category: "languages",
    categoryName: { en: "Languages", "pt-BR": "Linguagens" },
    description: php ? { en: "PHP built by mise.", "pt-BR": "PHP compilado pelo mise." } : { en: "PHP dependency manager.", "pt-BR": "Gerenciador de dependências do PHP." },
    details: php
      ? { en: "PHP is the language Laravel runs on. SetupVibe builds it with mise.", "pt-BR": "O PHP é a linguagem em que o Laravel roda. O SetupVibe o compila com o mise." }
      : { en: "Composer is the dependency manager of PHP. It reads composer.json and installs the packages of a project.", "pt-BR": "O Composer é o gerenciador de dependências do PHP. Ele lê o composer.json e instala os pacotes de um projeto." },
    homepage: php ? "https://www.php.net/" : "https://getcomposer.org/",
    ...(php ? { docs: "https://www.php.net/manual/" } : { docs: "https://getcomposer.org/doc/" }),
    status: "installed",
    method: php ? "mise php" : "composer (oficial)",
    version: php ? "8.4.1" : "2.8.4",
    versionPolicy: "exact",
    installed: php ? "8.4.1" : "2.8.3",
    installedAt: "2026-12-01T10:00:00.000Z",
    installedAtSource: "selection",
    binary: php ? "/home/ana/.local/share/mise/shims/php" : "/home/ana/.local/bin/composer",
    verify: php ? "php --version" : "composer --version",
    requires: php ? [{ id: "build-deps", name: "Build dependencies", status: "installed" }] : [{ id: "php", name: "PHP", status: "installed" }],
    requiredBy: php ? [{ id: "composer", name: "Composer", status: "installed" }, { id: "laravel-installer", name: "Laravel Installer", status: "available" }] : [{ id: "laravel-installer", name: "Laravel Installer", status: "available" }],
    bundles: [{ id: "laravel", name: { en: "Laravel", "pt-BR": "Laravel" } }],
    actions: ["remove"],
    command: `setupvibe linux remove ${id}`,
  };
}

/** Address of an ISO, for the download by URL (spec 0095). */
export const proxmoxIsoUrl = "https://cdimage.debian.org/debian-cd/13.2.0/amd64/iso-cd/debian-13.2.0-amd64-netinst.iso";

/* ------------------------------------------------- Files of Proxmox (spec 0104) */

const MIB = 1024 ** 2;
const pveDisk = (name: string, sizeBytes: number, extra: Partial<ProxmoxImage> = {}): ProxmoxImage => ({ volume: `local:import/${name}`, name, kind: "disk", format: name.split(".").pop(), storage: "local", node: "pve1", sizeBytes, ...extra });

/** The two disk images of the `local` of pve1. */
export const proxmoxDiskImages = (): ProxmoxImage[] => [pveDisk("debian-13-genericcloud.qcow2", 410 * MIB), pveDisk("noble-server-cloudimg-amd64.qcow2", 600 * MIB)];

const pveTarget = (node: string, storage: string, extra: Partial<ProxmoxImageTarget> = {}): ProxmoxImageTarget => ({ node, storage, type: "dir", contents: ["iso", "vztmpl", "import", "snippets"], folderBased: true, active: true, availableBytes: 70 * GIB, totalBytes: 100 * GIB, ...extra });

/** What the files of a server are made of: the reads, and the content of each snippet by its volume. */
export interface ProxmoxFilesSample {
  targets: ProxmoxImageTarget[];
  snippets: ProxmoxSnippet[];
  contents: Record<string, string>;
  /** VMs whose configuration was not read. */
  unchecked: number[];
  /** Images whose volume an upload finds there. */
  images: ProxmoxImage[];
  /** By a token the content is neither read nor saved. */
  token: boolean;
}

export const PVE_SNIPPET = "#cloud-config\nhostname: web\npackages:\n  - qemu-guest-agent\nruncmd:\n  - systemctl enable --now qemu-guest-agent\n";
const pveSnippet = (name: string, sizeBytes: number, usedBy: ProxmoxSnippet["usedBy"] = []): ProxmoxSnippet => ({ volume: `local:snippets/${name}`, name, storage: "local", node: "pve1", sizeBytes, usedBy });

/** Three files of cloud-init: one used by two VMs, one by one of them and one by none. */
export function proxmoxFiles(extra: Partial<ProxmoxFilesSample> = {}): ProxmoxFilesSample {
  return {
    targets: [pveTarget("pve1", "local"), pveTarget("pve1", "nas", { type: "nfs", contents: ["iso"], availableBytes: 500 * MIB, totalBytes: 900 * GIB }), pveTarget("pve3", "local", { contents: ["iso", "vztmpl"], availableBytes: 88 * GIB })],
    snippets: [
      pveSnippet("base-user.yaml", 412, [{ vmid: 100, name: "web", node: "pve1", parts: ["user"] }, { vmid: 102, name: "laboratorio", node: "pve1", parts: ["user", "vendor"] }]),
      pveSnippet("rede.yaml", 208, [{ vmid: 100, name: "web", node: "pve1", parts: ["network"] }]),
      pveSnippet("teste.yaml", 96),
    ],
    contents: { "local:snippets/base-user.yaml": PVE_SNIPPET, "local:snippets/rede.yaml": "version: 2\nethernets:\n  eth0:\n    dhcp4: true\n", "local:snippets/teste.yaml": "#cloud-config\nuser: ana\npassword: (oculta)\n" },
    unchecked: [],
    images: [...proxmoxImages().images, ...proxmoxDiskImages()],
    token: false,
    ...extra,
  };
}

export const proxmoxImageTargets = ({ targets }: ProxmoxFilesSample, connection = "casa"): ProxmoxImageTargetsData => ({ connection, targets, offlineNodes: ["pve2"], nodesNotRead: [] });
export const proxmoxSnippets = ({ snippets, unchecked }: ProxmoxFilesSample, connection = "casa", node?: string | null): ProxmoxSnippetsData => ({ connection, snippets: node ? snippets.filter((entry) => entry.node === node) : snippets, offlineNodes: ["pve2"], unchecked });
export const pveSnippetPath = (name: string) => `/var/lib/vz/snippets/${name}`;
export function proxmoxSnippetContent(sample: ProxmoxFilesSample, volume: string, connection = "casa"): ProxmoxSnippetContentData | undefined {
  const found = sample.snippets.find((entry) => entry.volume === volume);
  if (!found) return undefined;
  const { usedBy: _, ...snippet } = found;
  return { connection, snippet: { ...snippet, path: pveSnippetPath(snippet.name), content: sample.contents[volume] ?? "", masked: true } };
}
/** Answer of PUT /api/v1/proxmox/:connection/snippets/content, which never has the content. */
export function proxmoxSnippetSaved(sample: ProxmoxFilesSample, { name, storage, node, content, overwrite = false, dry_run = false }: ProxmoxNewSnippet, connection = "casa"): ProxmoxSnippetSaved {
  const volume = `${storage}:snippets/${name}`;
  const present = sample.snippets.find((entry) => entry.volume === volume);
  return { connection, dryRun: dry_run, changed: !dry_run, plan: { node, storage, name, volume, path: pveSnippetPath(name), sizeBytes: new TextEncoder().encode(content).length, exists: present !== undefined, overwrite, usedBy: present?.usedBy ?? [], unchecked: [] } };
}
const PVE_FOLDER = { iso: "iso", template: "vztmpl", disk: "import" } as const;
export function proxmoxUploadPlan(sample: ProxmoxFilesSample, query: URLSearchParams, connection = "casa"): { connection: string; dryRun: true; changed: false; plan: ProxmoxUploadPlan } {
  const [node, storage, filename] = ["node", "storage", "filename"].map((name) => query.get(name) ?? "") as [string, string, string];
  const kind = (query.get("kind") ?? "iso") as ProxmoxImage["kind"];
  const volume = `${storage}:${PVE_FOLDER[kind]}/${filename}`;
  return { connection, dryRun: true, changed: false, plan: { node, storage, kind, filename, volume, sizeBytes: Number(query.get("size")), availableBytes: sample.targets.find((entry) => entry.node === node && entry.storage === storage)?.availableBytes ?? null, exists: sample.images.some((image) => image.node === node && image.volume === volume), overwrite: query.get("overwrite") === "true" } };
}

/** The plan of `proxmox image template`, `snippet remove` and `image remove`, from what was asked. */
export function proxmoxFilesAnswer(sample: ProxmoxFilesSample, command: readonly string[], args: readonly string[] = [], options: Record<string, unknown> = {}): Record<string, unknown> {
  const [volume = ""] = args;
  if (command[2] === "template") {
    const { name, storage, memory = "2048", cores = "2", bridge = "vmbr0" } = options as Record<string, string>;
    const vmid = Number(options.vmid ?? 9001);
    const diskGiB = options["disk-size"] === undefined ? null : Number(options["disk-size"]);
    const steps = [
      { id: "create", description: `Create VM ${vmid} (${name}) with the disk of ${volume}` },
      ...(diskGiB === null ? [] : [{ id: "resize", description: `Grow the disk scsi0 to ${diskGiB} GiB` }]),
      { id: "template", description: `Convert VM ${vmid} into a template` },
    ];
    return { connection: "casa", node: "pve1", vmid, name, volume, storage, memoryMiB: Number(memory), cores: Number(cores), bridge, imageDiskBytes: 3 * GIB, diskGiB, agent: true, template: true, steps, warning: null, runs: [] };
  }
  if (command[1] === "snippet") {
    const found = sample.snippets.find((entry) => entry.volume === volume);
    return { connection: "casa", node: "pve1", storage: "local", volume, sizeBytes: found?.sizeBytes ?? null, usedBy: found?.usedBy ?? [], unchecked: sample.unchecked, force: options.force === true };
  }
  if (command[1] === "image") {
    const kind = sample.images.find((image) => image.volume === volume)?.kind;
    return { volume, kind, usedBy: kind === "iso" ? [100] : [], unchecked: [], ...(kind === "disk" ? { templates: [9000] } : {}) };
  }
  return {};
}
const pveStep = (id: string, description: string, state: string) => ({ id, description, state });
export const PVE_FILES_ROUTE = /^(?:\/api\/v1)?\/proxmox\/([^/]+)\/(image-targets|images\/upload|snippets|snippets\/content)$/;
/** What the service answers on the routes of the files; the file itself is not sent through here. */
export function proxmoxFilesRoute(sample: ProxmoxFilesSample, method: string, resource: string, query: URLSearchParams, body: unknown, connection = "casa"): { status: number; data?: unknown; code?: string; details?: Record<string, unknown> } {
  if (resource === "image-targets") return { status: 200, data: proxmoxImageTargets(sample, connection) };
  if (resource === "snippets") return { status: 200, data: proxmoxSnippets(sample, connection, query.get("node")) };
  if (resource === "images/upload") return query.get("dry_run") === "true" ? { status: 200, data: proxmoxUploadPlan(sample, query, connection) } : { status: 400, code: "invalid_argument", details: { field: "body" } };
  const volume = query.get("volume") ?? "";
  if (sample.token) return { status: 409, code: "conflict", details: { field: "volume", path: pveSnippetPath(method === "GET" ? volume.split("/").pop()! : (body as ProxmoxNewSnippet).name) } };
  if (method === "PUT") return { status: 200, data: proxmoxSnippetSaved(sample, body as ProxmoxNewSnippet, connection) };
  const found = proxmoxSnippetContent(sample, volume, connection);
  return found ? { status: 200, data: found } : { status: 404, code: "not_found" };
}

/** Result of a template whose three steps were done. */
export const proxmoxTemplateMade = (vmid = 9001) => ({ changed: true, vmid, template: true, failure: null, steps: [pveStep("create", `Create VM ${vmid}`, "done"), pveStep("resize", "Grow the disk scsi0 to 20 GiB", "done"), pveStep("template", `Convert VM ${vmid} into a template`, "done")] });
/** Result of a template that stopped when the disk was going to grow. */
export function proxmoxTemplateStopped(vmid = 9001) {
  const failed = "resize failed: storage 'local-lvm' has no free space";
  return {
    changed: true, vmid, template: false,
    steps: [pveStep("create", `Create VM ${vmid}`, "done"), pveStep("resize", "Grow the disk scsi0 to 20 GiB", "failed"), pveStep("template", `Convert VM ${vmid} into a template`, "not-run")],
    failure: { step: "resize", message: failed, finish: [`setupvibe linux proxmox guest resize ${vmid} --disk scsi0 --size 20G --yes --connection casa`, `qm template ${vmid}`], finishNode: "pve1", remove: `setupvibe linux proxmox guest remove ${vmid} --confirm ${vmid} --connection casa` },
  };
}

/* ------------------------------------------------- Disks and pools, spec 0105 */

/** The disks of a server and the pools over them, from which the reads and the plans come. */
export interface ProxmoxDisksSample {
  disks: ProxmoxDiskDetail[];
  pools: ProxmoxDiskPoolDetail[];
  /** Machines with disks in a pool, by its name, as the refusal writes them. */
  machines: Record<string, string>;
  offlineNodes: string[];
  nodesNotRead: string[];
  healthNotRead: string[];
  notes: string[];
  /** A local connection, which runs as root; an API token does not wipe. */
  local: boolean;
}

const TB = 1_000_204_886_016;
const FOUR_TB = 4_000_787_030_016;
type SmartRow = [id: number, name: string, value: number, worst: number, threshold: number, raw: string, failed?: string];
const smartRows = (rows: SmartRow[]): ProxmoxSmartAttribute[] => rows.map(([id, name, value, worst, threshold, raw, failed = null]) => ({ id, name, value, worst, threshold, raw, failed, flags: "PO--CK" }));
const ataSmart = (healthy: boolean, attributes: ProxmoxSmartAttribute[]): ProxmoxDiskDetail["smart"] => ({ available: true, health: healthy ? "PASSED" : "FAILED!", healthy, type: "ata", attributes, text: null, reason: null });
export const PVE_NVME_TEXT = "SMART/Health Information (NVMe Log 0x02)\nCritical Warning:                   0x00\nTemperature:                        38 Celsius\nAvailable Spare:                    100%\nPercentage Used:                    12%\nData Units Written:                 41,220,118 [21.1 TB]\nPower On Hours:                     9,204";

/** One disk without use, in good health; `extra` is what makes it another. */
export function pvePhysicalDisk(path: string, extra: Partial<ProxmoxDiskDetail> = {}): ProxmoxDiskDetail {
  const healthy = extra.healthy === undefined ? true : extra.healthy;
  return {
    path, node: "pve1", model: "Crucial MX500", vendor: "ATA", serial: `SN-${path.split("/").pop()!.toUpperCase()}`, wwn: null, sizeBytes: TB, type: "ssd", byId: null, used: null, unused: true, system: false, gpt: false, mounted: false,
    pool: null, partitions: [], health: healthy === null ? null : healthy ? "PASSED" : "FAILED!", healthy, wearoutUsedPercent: null, attention: [],
    smart: healthy === null
      ? { available: false, health: null, healthy: null, type: null, attributes: [], text: null, reason: null }
      : ataSmart(healthy, smartRows([[5, "Reallocated_Sector_Ct", 100, 100, 10, "0"], [9, "Power_On_Hours", 98, 98, 0, "9204"], [194, "Temperature_Celsius", 66, 48, 0, "34"]])),
    ...extra,
  };
}
const identity = ({ path, model, serial, wwn, sizeBytes }: ProxmoxDiskIdentity): ProxmoxDiskIdentity => ({ path, model, serial, wwn, sizeBytes });
export const pvePool = (kind: ProxmoxDiskPoolKind, name: string, extra: Partial<ProxmoxDiskPoolDetail> = {}): ProxmoxDiskPoolDetail => ({
  node: "pve1", kind, name, volumeGroup: null, sizeBytes: TB, freeBytes: TB / 2, disks: [], disksInferred: false, health: null, healthy: null, mountPoint: null, filesystem: null, logicalVolumes: null, system: false, storages: [], zfs: null, ...extra,
});

/** pve1 with a disk of the system, a mirror of ZFS, a group of LVM, two disks without use (one worn, one failing) and a USB one without serial nor SMART; pve3 with a directory; pve2 offline. */
export function proxmoxDisksSample(extra: Partial<ProxmoxDisksSample> = {}): ProxmoxDisksSample {
  const system = pvePhysicalDisk("/dev/nvme0n1", {
    model: "Samsung SSD 980 1TB", serial: "S649NX0T123456", vendor: null, wwn: "eui.002538d911b0c1a2", type: "nvme", byId: "/dev/disk/by-id/nvme-Samsung_SSD_980_1TB_S649NX0T123456", used: "LVM", unused: false, system: true, gpt: true, mounted: true, pool: { kind: "lvm", name: "pve" }, wearoutUsedPercent: 12,
    partitions: [{ path: "/dev/nvme0n1p1", sizeBytes: 1_031_168, used: "BIOS boot", mounted: false }, { path: "/dev/nvme0n1p2", sizeBytes: GIB, used: "EFI", mounted: true }, { path: "/dev/nvme0n1p3", sizeBytes: TB - 2 * GIB, used: "LVM", mounted: false }],
    smart: { available: true, health: "PASSED", healthy: true, type: "text", attributes: [], text: PVE_NVME_TEXT, reason: null },
  });
  const member = (path: string, serial: string) => pvePhysicalDisk(path, { model: "WDC WD40EFRX-68N32N0", serial, type: "hdd", sizeBytes: FOUR_TB, used: "ZFS", unused: false, gpt: true, pool: { kind: "zfs", name: "tank" }, partitions: [{ path: `${path}1`, sizeBytes: FOUR_TB, used: "ZFS", mounted: false }] });
  const [first, second] = [member("/dev/sda", "WD-WCC7K0000001"), member("/dev/sdb", "WD-WCC7K0000002")];
  const group = pvePhysicalDisk("/dev/sdc", { serial: "1903E1E0AAAA", used: "LVM", unused: false, pool: { kind: "lvm", name: "dados" }, wearoutUsedPercent: 34 });
  const worn = pvePhysicalDisk("/dev/sdd", { model: "Samsung SSD 870 EVO 1TB", serial: "S6PTNM0R700001", wearoutUsedPercent: 81 });
  const failing = pvePhysicalDisk("/dev/sde", {
    model: "ST4000VN008-2DR166", serial: "ZGY0AAAA", type: "hdd", sizeBytes: FOUR_TB, healthy: false, attention: ["health"],
    smart: ataSmart(false, smartRows([[5, "Reallocated_Sector_Ct", 1, 1, 10, "3904", "FAILING_NOW"], [9, "Power_On_Hours", 41, 41, 0, "52016"], [197, "Current_Pending_Sector", 88, 76, 0, "212"]])),
  });
  const usb = pvePhysicalDisk("/dev/sdf", { model: "SanDisk Ultra", serial: null, vendor: "USB", type: "usb", sizeBytes: 62_008_590_336, healthy: null, used: "vfat", unused: false, partitions: [{ path: "/dev/sdf1", sizeBytes: 62_007_541_760, used: "vfat", mounted: false }] });
  const copies = pvePhysicalDisk("/dev/sdb", { node: "pve3", model: "TOSHIBA HDWG440", serial: "Y0Q0A0XXFAUH", type: "hdd", sizeBytes: FOUR_TB, used: "ext4", unused: false, gpt: true, mounted: true, partitions: [{ path: "/dev/sdb1", sizeBytes: FOUR_TB, used: "ext4", mounted: true }] });
  const leaf = (disk: ProxmoxDiskDetail, checksum = 0) => ({ name: disk.path, state: "ONLINE", read: 0, write: 0, checksum, message: null, children: [] });
  return {
    disks: [system, first, second, group, worn, failing, usb, copies],
    pools: [
      pvePool("lvm", "dados", { disks: [identity(group)], logicalVolumes: 2, storages: [{ name: "dados", type: "lvm", enabled: true }] }),
      pvePool("lvm", "pve", { disks: [identity(system)], logicalVolumes: 3, freeBytes: 16 * GIB, system: true, storages: [{ name: "local-lvm", type: "lvmthin", enabled: true }] }),
      pvePool("zfs", "tank", {
        disks: [identity(first), identity(second)], sizeBytes: 3_985_729_650_688, freeBytes: 1_195_718_895_206, health: "ONLINE", healthy: true, storages: [{ name: "tank", type: "zfspool", enabled: true }],
        zfs: { state: "ONLINE", status: null, action: null, scan: "scrub repaired 0B in 05:12:44 with 0 errors on Sun Dec 14 05:36:45 2026", errors: "No known data errors", devices: [{ name: "tank", state: "ONLINE", read: 0, write: 0, checksum: 0, message: null, children: [{ name: "mirror-0", state: "ONLINE", read: 0, write: 0, checksum: 0, message: null, children: [leaf(first), leaf(second, 3)] }] }] },
      }),
      pvePool("directory", "copias", { node: "pve3", disks: [identity(copies)], disksInferred: true, sizeBytes: FOUR_TB, freeBytes: FOUR_TB / 4, mountPoint: "/mnt/pve/copias", filesystem: "ext4", storages: [{ name: "copias", type: "dir", enabled: true }] }),
    ],
    machines: { tank: "vm 100 (web), ct 101 (banco)" },
    offlineNodes: ["pve2"], nodesNotRead: [], healthNotRead: [], notes: [], local: false,
    ...extra,
  };
}
/** A server without disks to show, as one whose nodes are all offline. */
export const proxmoxDisksEmpty = (extra: Partial<ProxmoxDisksSample> = {}) => proxmoxDisksSample({ disks: [], pools: [], machines: {}, offlineNodes: [], ...extra });

export const PVE_DISKS_ROUTE = /^(?:\/api\/v1)?\/proxmox\/([^/]+)\/(disks|disks\/detail|disk-pools|disk-pools\/detail)$/;
/** A read of the disks or of the pools; undefined when there is none. */
export function proxmoxDisksRead(sample: ProxmoxDisksSample, resource: string, query: URLSearchParams, connection = "casa"): ProxmoxDisksData | ProxmoxDiskData | ProxmoxDiskPoolsData | ProxmoxDiskPoolData | undefined {
  const { offlineNodes, nodesNotRead, healthNotRead, notes } = sample;
  if (resource === "disks") return { connection, disks: sample.disks.map(({ smart: _smart, ...disk }): ProxmoxDisk => disk), offlineNodes, nodesNotRead, healthNotRead };
  if (resource === "disk-pools") return { connection, pools: sample.pools.map(({ zfs: _zfs, ...pool }) => pool), offlineNodes, nodesNotRead, notes };
  const node = query.get("node");
  if (resource === "disks/detail") {
    const disk = sample.disks.find((entry) => entry.node === node && entry.path === query.get("disk"));
    return disk && { connection, disk };
  }
  const pool = sample.pools.find((entry) => entry.node === node && entry.kind === query.get("kind") && entry.name === query.get("name") && (entry.volumeGroup ?? null) === query.get("volume_group"));
  return pool && { connection, pool, notes };
}

const POOL_LABELS: Record<ProxmoxDiskPoolKind, string> = { lvm: "volume group", lvmthin: "LVM-thin pool", zfs: "ZFS pool", directory: "directory" };
const diskSaid = (disk: ProxmoxDiskIdentity) => `${disk.path} (${disk.model ?? "unknown model"}, serial ${disk.serial ?? "unknown"}, ${Math.round((disk.sizeBytes ?? 0) / GIB)} GiB)`;
function zfsEstimate(raid: string, sizes: number[]): number {
  const smallest = Math.min(...sizes);
  if (raid === "mirror") return smallest;
  if (raid === "raid10") return sizes.reduce((sum, size, index) => (index % 2 ? sum + Math.min(size, sizes[index - 1]!) : sum), 0);
  return raid === "single" ? sizes[0]! : (sizes.length - Number(raid.slice(5) || 1)) * smallest;
}

/** The plan of a `proxmox disk` command as the service answers it, from what was asked; a refusal comes in `refused`. */
export function proxmoxDisksAnswer(sample: ProxmoxDisksSample, command: readonly string[], args: readonly string[] = [], options: Record<string, string | true> = {}): { plan?: Record<string, unknown>; refused?: string } {
  const words = command.slice(1).join(" ");
  const [name = ""] = args;
  const word = (key: string) => (typeof options[key] === "string" ? (options[key] as string) : undefined);
  const node = word("node") ?? "pve1";
  const paths = words === "disk pool create" ? (word("device")?.split("\n") ?? []) : [name];
  const common = { connection: "casa", node };
  if (words === "disk pool remove") {
    const pool = sample.pools.find((entry) => entry.node === node && entry.name === name && entry.kind === word("kind"));
    if (!pool) return { refused: `There is no pool ${name} on ${node}.` };
    const label = `${POOL_LABELS[pool.kind]} ${name}`;
    if (pool.system) return { refused: `The ${label} is of the system of ${node}, or shares a disk with it: SetupVibe never removes it, with any option.` };
    if (sample.machines[name]) return { refused: `The ${label} is not removed: these machines have disks in it: ${sample.machines[name]}. Move or remove their disks first.` };
    const [config, erase] = [options["cleanup-config"] === true, options["cleanup-disks"] === true];
    const staying = config ? [] : (pool.storages ?? []).map((storage) => storage.name);
    const warning = said(
      pool.kind !== "directory" ? "All the data of the pool are lost." : erase ? "All the data of the directory are lost." : "The directory is unmounted and leaves Proxmox; its data stay on the disk.",
      erase && `After it, ${pool.disks.map((disk) => disk.path).join(", ")} ${pool.disks.length > 1 ? "become" : "becomes"} empty.`,
      pool.kind === "lvm" && !!pool.logicalVolumes && `It has ${pool.logicalVolumes} logical volume${pool.logicalVolumes === 1 ? "" : "s"}, which go with it.`,
      staying.length > 0 && `These storages stay defined without their pool: ${staying.join(", ")}. Take them out with --cleanup-config.`,
    );
    return { plan: { ...common, kind: pool.kind, name, volumeGroup: pool.volumeGroup, disks: pool.disks, storages: pool.storages ?? [], guests: [], cleanupConfig: config, cleanupDisks: erase, warning } };
  }
  const disks = paths.map((path) => sample.disks.find((disk) => disk.node === node && disk.path === path));
  if (disks.some((disk) => !disk)) return { refused: `There is no disk ${paths.join(", ")} on ${node}.` };
  const found = (disks as ProxmoxDiskDetail[]).map(({ smart: _smart, ...disk }): ProxmoxDisk => disk);
  const expected = word("expect-serial")?.split("\n");
  const moved = expected && found.findIndex((disk, index) => disk.serial !== expected[index]);
  if (expected && moved !== undefined && moved >= 0) return { refused: `${found[moved]!.path} is not the disk of the plan: expected the serial number ${expected[moved]}, and found ${found[moved]!.serial}. Nothing was sent: see the disks again.` };
  const [disk] = found as [ProxmoxDisk];
  if (words === "disk init") return disk.gpt ? { refused: `${diskSaid(disk)} is already initialized: it has a GPT and is ready for a pool.` } : { plan: { ...common, disk, expectSerial: disk.serial, warning: null } };
  if (words === "disk wipe") {
    return { plan: { ...common, disk, expectSerial: disk.serial, warning: "All the data of this disk and its partitions are lost.", refusal: sample.local ? null : "Proxmox lets only root@pam itself wipe a disk, and refuses every API token, also the ones of root@pam. Use SetupVibe on the node, with a connection added there with --local, or the web interface of Proxmox." } };
  }
  if (words !== "disk pool create") return {};
  const kind = word("kind") as ProxmoxDiskPoolKind;
  const zfs = kind === "zfs";
  const raid = zfs ? (word("raid") ?? "single") : null;
  const sizes = found.map((entry) => entry.sizeBytes ?? 0);
  return {
    plan: {
      ...common, kind, name, disks: found, addStorage: options["no-storage"] !== true, raid, ashift: zfs ? Number(word("ashift") ?? 12) : null, compression: zfs ? (word("compression") ?? "on") : null,
      expectSerial: found.every((entry) => entry.serial !== null) ? found.map((entry) => entry.serial) : null, estimatedBytes: raid ? zfsEstimate(raid, sizes) : null,
      filesystem: kind === "directory" ? (word("filesystem") ?? "ext4") : null, mountPoint: kind === "directory" ? `/mnt/pve/${name}` : null,
      warning: new Set(sizes).size > 1 ? "The disks have different sizes: the capacity follows the smallest one." : null,
    },
  };
}

/* ------------------------------------------------------- One node, spec 0106 */

/** One node with all it answers, from which the reads and the plans come. */
export interface ProxmoxNodeSample {
  node: ProxmoxNodeDetail;
  services: ProxmoxNodeService[];
  updates: ProxmoxNodeUpdate[];
  refreshedAt: string | null;
  dns: { servers: string[]; search: string | null };
  time: { timezone: string | null; utc: string | null; local: string | null };
  certificates: ProxmoxNodeCertificate[];
  log: string[];
  tasks: ProxmoxNodeTaskDetail[];
  /** Machines that are on. */
  guests: Array<ProxmoxNodeGuest & { ha: boolean | null }>;
  haPolicy: string | null;
  quorum: { clustered: boolean; expected: number | null; total: number | null; needed: number | null; after: number | null; kept: boolean };
  throughNode: boolean;
}

const pveService = (name: string, description: string, extra: Partial<ProxmoxNodeService> = {}): ProxmoxNodeService => ({ name, description, state: "running", detail: "running", enabled: true, unitState: "enabled", essential: false, ...extra });
const pveUpdate = (name: string, installed: string | null, version: string, title: string, extra: Partial<ProxmoxNodeUpdate> = {}): ProxmoxNodeUpdate => ({ package: name, title, installed, version, origin: "Proxmox", reboot: false, ...extra });
/** The start of each task goes back from the last one; `seconds` null is one that still runs. */
function pveTask(index: number, type: string, target: string | null, seconds: number | null, extra: Partial<ProxmoxNodeTaskDetail> = {}): ProxmoxNodeTaskDetail {
  const start = Date.UTC(2026, 11, 27, 11, 40) - index * 97 * 60_000;
  const running = seconds === null;
  const user = extra.user ?? "root@pam";
  return {
    upid: `UPID:pve1:0000${(0x1a2b + index).toString(16).toUpperCase()}:0${(0x3c4d5e - index * 4096).toString(16).toUpperCase()}:${Math.floor(start / 1000).toString(16).toUpperCase()}:${type}:${target ?? ""}:${user}:`,
    node: "pve1", type, target, user, startedAt: new Date(start).toISOString(), endedAt: running ? null : new Date(start + seconds * 1000).toISOString(), durationSeconds: seconds,
    state: running ? "running" : "ok", status: running ? null : "OK", log: { lines: running ? [`starting ${type} ${target ?? ""}`.trim()] : [`starting ${type} ${target ?? ""}`.trim(), "TASK OK"], total: running ? 1 : 2 }, ...extra,
  };
}

/** pve1 with a kernel that waits for a restart, a failed and a stopped service, six updates, a certificate that ends in 21 days and two tasks that failed. */
export function proxmoxNodeSample(extra: Partial<ProxmoxNodeSample> = {}): ProxmoxNodeSample {
  const essential = { essential: true };
  return {
    node: {
      name: "pve1", status: "online", version: "9.1.2", kernel: "6.14.8-2-pve", newestKernel: "6.14.11-4-pve", rebootPending: true,
      cpu: { model: "AMD Ryzen 7 5700G with Radeon Graphics", sockets: 1, cores: 8, threads: 16, used: 0.23 }, load: [1.42, 1.18, 0.97],
      memory: { usedBytes: 40 * GIB, totalBytes: 64 * GIB }, swap: { usedBytes: 0.5 * GIB, totalBytes: 8 * GIB }, rootDisk: { usedBytes: 30 * GIB, totalBytes: 100 * GIB },
      uptimeSeconds: 12 * 86_400 + 5 * 3600, bootMode: "efi", secureBoot: false,
      subscription: { status: "notfound", level: null, product: null, nextDue: null, message: "There is no subscription key" },
      repositories: [
        { file: "/etc/apt/sources.list.d/debian.sources", enabled: true, types: ["deb"], uris: ["deb.debian.org/debian"], suites: ["trixie", "trixie-updates"], components: ["main", "contrib"], comment: null, enterprise: false },
        { file: "/etc/apt/sources.list.d/pve-enterprise.sources", enabled: true, types: ["deb"], uris: ["enterprise.proxmox.com/debian/pve"], suites: ["trixie"], components: ["pve-enterprise"], comment: null, enterprise: true },
        { file: "/etc/apt/sources.list.d/pve-no-subscription.sources", enabled: true, types: ["deb"], uris: ["download.proxmox.com/debian/pve"], suites: ["trixie"], components: ["pve-no-subscription"], comment: null, enterprise: false },
      ],
      warning: "An enterprise repository is on without an active subscription: the refresh of the list of packages fails on it. In the web interface of Proxmox, in Updates, Repositories of the node, turn it off and add the no-subscription one.", notes: [],
    },
    services: [
      pveService("chrony", "chrony, an NTP client/server"),
      pveService("corosync", "Corosync Cluster Engine", essential),
      pveService("cron", "Regular background program processing daemon"),
      pveService("ksmtuned", "Kernel Samepage Merging (KSM) Tuning Daemon", { state: "stopped", detail: "dead", enabled: false, unitState: "disabled" }),
      pveService("postfix", "Postfix Mail Transport Agent", { state: "failed", detail: "failed" }),
      pveService("pve-cluster", "The Proxmox VE cluster filesystem", essential),
      pveService("pve-firewall", "Proxmox VE firewall"),
      pveService("pve-ha-lrm", "PVE Local HA Resource Manager Daemon"),
      pveService("pvedaemon", "PVE API Daemon", essential),
      pveService("pveproxy", "PVE API Proxy Server", essential),
      pveService("pvestatd", "PVE Status Daemon"),
      pveService("sshd", "OpenBSD Secure Shell server", essential),
      pveService("systemd-journald", "Journal Service", { enabled: null, unitState: "static" }),
    ],
    updates: [
      pveUpdate("libpve-storage-perl", "9.0.13", "9.0.18", "Proxmox VE storage management library"),
      pveUpdate("openssl", "3.5.1-1", "3.5.4-1~deb13u1", "Secure Sockets Layer toolkit", { origin: "Debian" }),
      pveUpdate("proxmox-backup-client", "4.0.14-1", "4.0.20-1", "Proxmox Backup Client tools"),
      pveUpdate("proxmox-kernel-6.17.2-1-pve-signed", null, "6.17.2-1", "Proxmox Kernel Image (signed)", { reboot: true }),
      pveUpdate("pve-manager", "9.1.2", "9.1.4", "Proxmox Virtual Environment Management Tools"),
      pveUpdate("qemu-server", "9.0.22", "9.1.1", "Qemu Server Tools"),
    ],
    refreshedAt: "2026-12-27T04:12:31.000Z",
    dns: { servers: ["192.168.1.1", "1.1.1.1"], search: "casa.lan" },
    time: { timezone: "America/Sao_Paulo", utc: "2026-12-27T11:58:20.000Z", local: "2026-12-27 08:58:20" },
    certificates: [
      { file: "pve-ssl.pem", issuer: "/CN=Proxmox Virtual Environment/OU=8f6f1c1e/O=PVE Cluster Manager CA", subject: "/OU=PVE Cluster Node/O=Proxmox Virtual Environment/CN=pve1.casa.lan", names: ["127.0.0.1", "192.168.1.10", "localhost", "pve1", "pve1.casa.lan"], notBefore: "2025-11-02T10:00:00.000Z", notAfter: "2027-11-02T10:00:00.000Z", daysLeft: 309, fingerprint: "3A:91:5C:0E:77:B2:48:D1:6F:20:9A:CC:14:E8:53:7B:02:DF:61:A4:98:35:EE:1C:B7:40:8D:F3:26:59:CA:7E", state: "ok" },
      { file: "pveproxy-ssl.pem", issuer: "/C=US/O=Let's Encrypt/CN=R12", subject: "/CN=pve.casa.lan", names: ["pve.casa.lan"], notBefore: "2026-10-19T09:00:00.000Z", notAfter: "2027-01-17T09:00:00.000Z", daysLeft: 21, fingerprint: "C4:0B:E9:72:5D:18:A6:3F:91:DC:47:6A:F0:2E:85:BB:13:7C:D9:04:6E:A8:F5:31:9B:22:C7:50:EA:4D:88:16", state: "expiring" },
    ],
    log: Array.from({ length: 40 }, (_, index) => {
      const said = [
        "pvedaemon[1821]: <root@pam> successful auth for user 'root@pam'", "pveproxy[1904]: worker 1912 started", "systemd[1]: Starting postfix.service - Postfix Mail Transport Agent...", "postfix/master[2210]: fatal: bind 127.0.0.1 port 25: Address already in use",
        "systemd[1]: postfix.service: Failed with result 'exit-code'.", "pvestatd[1799]: status update time (5.211 seconds)", "CRON[40122]: (root) CMD (/usr/share/proxmox-ve/pve-apt-hook --token=***)", "corosync[1602]:   [KNET  ] link: host: 3 link: 0 is up",
      ][index % 8]!;
      return `Dec 27 ${String(8 + Math.floor(index / 20)).padStart(2, "0")}:${String((index * 3) % 60).padStart(2, "0")}:07 pve1 ${said}`;
    }),
    tasks: [
      pveTask(0, "vzdump", "101", null, { log: { lines: ["INFO: starting new backup job: vzdump 101 --storage nas --mode snapshot", "INFO: Starting Backup of VM 101 (lxc)", "INFO: creating vzdump archive"], total: 3 } }),
      pveTask(1, "qmstart", "100", 4),
      pveTask(2, "vzdump", "100", 312, {
        state: "failed", status: "job errors", user: "backup@pve",
        log: { lines: ["INFO: starting new backup job: vzdump 100 --storage nas --mode snapshot", "INFO: Starting Backup of VM 100 (qemu)", "ERROR: Backup of VM 100 failed - storage 'nas' is not online", "INFO: Backup job finished with errors", "TASK ERROR: job errors"], total: 5 },
      }),
      pveTask(3, "aptupdate", null, 9),
      pveTask(4, "qmsnapshot", "100", 6),
      pveTask(5, "vncshell", null, 421),
      pveTask(6, "qmclone", "9000", 88, { state: "warning", status: "WARNINGS: 1" }),
      pveTask(7, "srvstart", "postfix", 2, { state: "failed", status: "command 'systemctl start postfix' failed: exit code 1", log: { lines: ["starting service postfix: Job for postfix.service failed.", "TASK ERROR: command 'systemctl start postfix' failed: exit code 1"], total: 2 } }),
      pveTask(8, "vzstart", "101", 3),
      pveTask(9, "qmshutdown", "102", 41),
      pveTask(10, "imgcopy", "local", 17),
      pveTask(11, "startall", null, 26),
      pveTask(12, "qmconfig", "100", 1, { user: "maria@pve" }),
      pveTask(13, "download", "debian-13.iso", 64),
      pveTask(14, "srvreload", "pveproxy", 2),
    ],
    guests: [{ vmid: 100, name: "web", type: "vm", ha: true }, { vmid: 101, name: "banco", type: "lxc", ha: false }, { vmid: 103, name: "janela", type: "vm", ha: false }],
    haPolicy: "conditional",
    quorum: { clustered: true, expected: 3, total: 3, needed: 2, after: 2, kept: true },
    throughNode: false,
    ...extra,
  };
}
/** The same node with nothing to update, restart or renew, and without a service that failed. */
export function proxmoxNodeCalm(extra: Partial<ProxmoxNodeSample> = {}): ProxmoxNodeSample {
  const base = proxmoxNodeSample();
  return {
    ...base, updates: [], services: base.services.filter((service) => service.state !== "failed"), certificates: base.certificates.slice(0, 1),
    node: { ...base.node, newestKernel: base.node.kernel, rebootPending: false, repositories: base.node.repositories!.filter((repository) => !repository.enterprise), warning: null }, ...extra,
  };
}
/** The cluster has a node off already: without this one it loses the quorum. */
export const PVE_QUORUM_LOST = { clustered: true, expected: 3, total: 2, needed: 2, after: 1, kept: false };

export const PVE_NODE_ROUTE = /^(?:\/api\/v1)?\/proxmox\/([^/]+)\/nodes\/([^/]+)\/(status|services|updates|updates\/changelog|dns|time|certificates|log|tasks|tasks\/detail)$/;
/** A read of the node; undefined when there is none. */
export function proxmoxNodeRead(sample: ProxmoxNodeSample, resource: string, query: URLSearchParams, connection = "casa"): ProxmoxNodeReads[keyof ProxmoxNodeReads] | undefined {
  const common = { connection, node: sample.node.name };
  switch (resource) {
    case "status": return { connection, node: sample.node };
    case "services": return { ...common, services: sample.services };
    case "updates": {
      const { updates, refreshedAt } = sample;
      if (query.get("plan") !== "true") return { ...common, updates, refreshedAt };
      const reboot = updates.find((update) => update.reboot);
      return {
        ...common, updates, refreshedAt,
        guide: { node: sample.node.name, updates, refreshedAt, kernel: reboot?.version ?? null, reboot: !!reboot, guests: sample.guests.map(({ ha: _ha, ...guest }) => guest), command: "apt update && apt dist-upgrade", console: `proxmox node console ${sample.node.name}`, warning: sample.node.warning, notes: [] },
      };
    }
    case "updates/changelog": {
      const update = sample.updates.find((entry) => entry.package === query.get("package"));
      return update && { ...common, package: update.package, version: update.version, changelog: `${update.package} (${update.version}) trixie; urgency=medium\n\n  * fix a problem of the previous version.\n\n -- Proxmox Support Team  Fri, 18 Dec 2026 10:21:07 +0100` };
    }
    case "dns": return { ...common, dns: sample.dns };
    case "time": return { ...common, time: sample.time };
    case "certificates": return { ...common, certificates: sample.certificates };
    case "log": {
      const service = query.get("service");
      const found = service ? sample.log.filter((line) => line.includes(service)) : sample.log;
      const limit = Number(query.get("lines") ?? 100);
      return { ...common, log: { lines: found.slice(-limit), truncated: found.length > limit, note: null } };
    }
    case "tasks": return { ...common, tasks: sample.tasks.filter((task) => query.get("errors") !== "true" || task.state === "failed").map(({ log: _log, ...task }): ProxmoxNodeTask => task) };
    case "tasks/detail": {
      const task = sample.tasks.find((entry) => entry.upid === query.get("upid"));
      return task && { connection, task };
    }
  }
  return undefined;
}

/** What a dry run of a command of the node answers, from what was asked: the plan or its refusal. */
export function proxmoxNodeAnswer(sample: ProxmoxNodeSample, command: readonly string[], args: readonly string[] = [], options: Record<string, string | true> = {}): { plan?: Record<string, unknown>; refused?: string } {
  const [, , area, action = ""] = command;
  const node = sample.node.name;
  const common = { connection: String(options.connection ?? "casa"), node };
  if (area === "service") {
    const service = sample.services.find((entry) => entry.name === args[0]);
    if (!service) return { refused: `No service "${args[0]}" on ${node}. Existing: ${sample.services.map((entry) => entry.name).join(", ")}.` };
    if (action === "stop" && service.essential) return { refused: `SetupVibe never stops ${service.name}, with any option: the connection with the node or the cluster depends on it. If it has to stop, do it on the node, with \`proxmox node console\`.` };
    if (action === "reload" && service.state !== "running") return { refused: `${service.name} is not running, and Proxmox does nothing with a reload of it: use start.` };
    const disturbs = service.essential && (action === "restart" || action === "reload");
    const warning = [disturbs && `The connection may drop for some seconds: it, or the cluster, depends on ${service.name}.`, action === "reload" && "A service that cannot reload is restarted."].filter(Boolean).join(" ");
    return {
      plan: {
        ...common, action, service, noop: (action === "start" && service.state === "running") || (action === "stop" && service.state === "stopped"),
        refusal: disturbs && options["allow-essential"] !== true ? `The connection or the cluster depends on ${service.name}. To ${action} it anyway, pass --allow-essential.` : null, warning: warning || null,
      },
    };
  }
  if (area === "update") return { plan: { ...common, warning: sample.node.warning } };
  if (area === "dns") {
    const servers = typeof options.server === "string" ? options.server.split("\n") : undefined;
    const search = typeof options.search === "string" ? options.search : undefined;
    const current = sample.dns.servers.join(", ");
    const changes = [
      ...(servers && servers.join(", ") !== current ? [{ field: "servers", current: current || null, next: servers.join(", ") }] : []),
      ...(search !== undefined && search !== sample.dns.search ? [{ field: "search", current: sample.dns.search, next: search }] : []),
    ];
    return { plan: { ...common, changes, warning: changes.some((change) => change.field === "servers") ? "If these servers do not answer, the node stops finding names, as the ones of its repositories." : null } };
  }
  if (area === "time") return { plan: { ...common, changes: options.timezone === sample.time.timezone ? [] : [{ field: "timezone", current: sample.time.timezone, next: options.timezone }], warning: "The scheduled jobs of the node, such as the backups, follow its new local time." } };
  const { guests, haPolicy, quorum, throughNode } = sample;
  const allowed = options["allow-quorum-loss"] === true;
  return {
    plan: {
      ...common, action, guests, haPolicy, quorum, throughNode, thisMachine: false,
      fate: guests.length ? "Proxmox shuts them down, and cuts the power of the ones that do not finish in their time limit, 180 s unless they have another." : "no machine is on",
      refusal: quorum.kept || allowed ? null : `Without ${node}, the cluster would be without quorum: ${quorum.after} of ${quorum.expected} votes, and it needs ${quorum.needed}. Its configuration locks, and nodes with high availability may restart by themselves. Bring nodes back first, or pass --allow-quorum-loss.`,
      warning: throughNode ? `The connection ${common.connection} goes through ${node}: it drops until the node is back.` : null,
    },
  };
}

/* --------------------------------------------- History of use (spec 0107) */

/** What the history of a connection answers; every number comes from the same formulas, so two reads are equal. */
export interface ProxmoxMetricsSample {
  /** Without data in any period, as a node that was just added or a guest that stayed off. */
  empty: boolean;
  /** Epoch of the last point. */
  now: number;
  storages: ProxmoxStorageForecast[];
  /** The consumers of each metric, in any order. */
  consumers: Record<ProxmoxTopMetric, ProxmoxTopConsumer[]>;
  /** Consumers left out, as the service says it. */
  warnings: string[];
}

const PVE_METRICS_NOW = Date.UTC(2026, 11, 27, 14, 0) / 1000;
const PVE_DAY = 86_400;
const PVE_SPANS: Record<ProxmoxTimeframe, number> = { hour: 3600, day: PVE_DAY, week: 7 * PVE_DAY, month: 30 * PVE_DAY, year: 365 * PVE_DAY };
/** How many points Proxmox 9 keeps of each period. */
const PVE_POINTS: Record<ProxmoxTimeframe, number> = { hour: 60, day: 1440, week: 336, month: 1440, year: 1440 };
const MIB_S = 1024 ** 2;

/** Between 0 and 1, always the same for the same number. */
const pveNoise = (seed: number) => {
  const raw = Math.sin(seed * 12.9898) * 43_758.5453;
  return raw - Math.floor(raw);
};
/** Between 0 and 1, high for some hours around `hour` (UTC) of each day. */
const pvePeak = (epoch: number, hour: number, width: number) => {
  const away = Math.abs((((epoch % PVE_DAY) / 3600 - hour + 36) % 24) - 12);
  return Math.exp(-((away / width) ** 2));
};
interface PveCurve {
  unit: ProxmoxMetricSeries["unit"];
  total?: number;
  trend: ProxmoxMetricSeries["trend"];
  /** `part` goes from 0 to 1 along the period and `noise` is of the point. */
  at(epoch: number, part: number, noise: number): number;
}
/** 23h in Brasília is 2h in UTC: the processor of pve1 is busy at night, with the backups. */
const PVE_NODE_CURVES: Partial<Record<ProxmoxMetricName, PveCurve>> = {
  cpu: { unit: "ratio", trend: { direction: "stable", perDay: 0.001 }, at: (epoch, _part, noise) => 0.16 + 0.55 * pvePeak(epoch, 2, 2) + 0.07 * noise },
  iowait: { unit: "ratio", trend: { direction: "stable", perDay: 0 }, at: (epoch, _part, noise) => 0.01 + 0.12 * pvePeak(epoch, 2.5, 1.5) + 0.01 * noise },
  memory: { unit: "bytes", total: 64 * GIB, trend: { direction: "rising", perDay: 2.4 * GIB }, at: (_epoch, part, noise) => (37.2 + 2.6 * part + 0.4 * noise) * GIB },
  "net-in": { unit: "bytes-per-second", trend: { direction: "stable", perDay: 0 }, at: (epoch, _part, noise) => (1.8 + 5 * pvePeak(epoch, 18, 4) + 0.8 * noise) * MIB_S },
  "net-out": { unit: "bytes-per-second", trend: { direction: "rising", perDay: 0.4 * MIB_S }, at: (epoch, _part, noise) => (0.9 + 21 * pvePeak(epoch, 2, 1.6) + 0.6 * noise) * MIB_S },
  load: { unit: "count", trend: { direction: "falling", perDay: -0.2 }, at: (epoch, part, noise) => 1.5 - 0.3 * part + 5 * pvePeak(epoch, 2, 2) + 0.3 * noise },
  rootfs: { unit: "bytes", total: 100 * GIB, trend: { direction: "stable", perDay: 0.03 * GIB }, at: (_epoch, part) => (29.9 + 0.1 * part) * GIB },
};
const PVE_GUEST_CURVES: Partial<Record<ProxmoxMetricName, PveCurve>> = {
  cpu: { unit: "ratio", trend: { direction: "rising", perDay: 0.02 }, at: (epoch, part, noise) => 0.06 + 0.04 * part + 0.32 * pvePeak(epoch, 18, 4) + 0.05 * noise },
  memory: { unit: "bytes", total: 4 * GIB, trend: { direction: "stable", perDay: 0 }, at: (epoch, _part, noise) => (1.9 + 0.3 * pvePeak(epoch, 18, 4) + 0.06 * noise) * GIB },
  "net-in": { unit: "bytes-per-second", trend: { direction: "stable", perDay: 0 }, at: (epoch, _part, noise) => (0.1 + 0.7 * pvePeak(epoch, 18, 4) + 0.1 * noise) * MIB_S },
  "net-out": { unit: "bytes-per-second", trend: { direction: "stable", perDay: 0 }, at: (epoch, _part, noise) => (0.4 + 3.4 * pvePeak(epoch, 18, 4) + 0.3 * noise) * MIB_S },
  "disk-read": { unit: "bytes-per-second", trend: { direction: "stable", perDay: 0 }, at: (epoch, _part, noise) => (0.1 + 9 * pvePeak(epoch, 2, 1.2) + 0.2 * noise) * MIB_S },
  "disk-write": { unit: "bytes-per-second", trend: { direction: "stable", perDay: 0 }, at: (epoch, _part, noise) => (0.3 + 0.6 * pvePeak(epoch, 18, 4) + 0.2 * noise) * MIB_S },
};
/** A straight line that ends on the use of now, as the forecast sees it. */
const pveStorageCurve = ({ usedBytes, totalBytes, perDayBytes, state }: ProxmoxStorageForecast, timeframe: ProxmoxTimeframe): PveCurve => ({
  unit: "bytes", total: totalBytes, trend: { direction: state === "filling" ? "rising" : state === "shrinking" ? "falling" : state === "stable" ? "stable" : "unknown", perDay: perDayBytes },
  at: (_epoch, part, noise) => usedBytes - ((perDayBytes ?? 0) * (1 - part) * PVE_SPANS[timeframe]) / PVE_DAY - totalBytes * 0.004 * noise * (part < 1 ? 1 : 0),
});

/** A history made of curves; half an hour of the day before has no data, and the summary comes from what is drawn. */
export function proxmoxHistory(curves: Partial<Record<ProxmoxMetricName, PveCurve>>, query: URLSearchParams, { empty = false, now = PVE_METRICS_NOW, reason = "There is no data in the period." }: { empty?: boolean; now?: number; reason?: string } = {}): ProxmoxMetricHistory {
  const timeframe = (query.get("timeframe") ?? "day") as ProxmoxTimeframe;
  const cf = query.get("cf") === "max" ? ("max" as const) : ("average" as const);
  const asked = (query.get("metric") ?? Object.keys(curves).join(",")).split(",") as ProxmoxMetricName[];
  const count = Math.min(Number(query.get("points") ?? 70), PVE_POINTS[timeframe]);
  const step = PVE_SPANS[timeframe] / count;
  const epochs = Array.from({ length: count }, (_, index) => Math.round(now - (count - 1 - index) * step));
  const from = Math.round(count * 0.3);
  const gap = timeframe === "day" ? Math.max(1, Math.round(1800 / step)) : 0;
  return {
    timeframe, cf, stepSeconds: Math.round(step), epochs, warnings: [],
    series: asked.flatMap((metric, line): ProxmoxMetricSeries[] => {
      const curve = curves[metric];
      if (!curve) return [];
      const values = epochs.map((epoch, index) => (empty || (index >= from && index < from + gap) ? null : curve.at(epoch, count > 1 ? index / (count - 1) : 1, pveNoise(index + line * 97 + 1)) * (cf === "max" ? 1.12 : 1)));
      const known = values.flatMap((value, index) => (value === null ? [] : [{ value, at: new Date(epochs[index]! * 1000).toISOString() }]));
      const top = known.reduce((a, b) => (b.value > a.value ? b : a), known[0]!);
      const last = known.at(-1)!;
      return [
        {
          metric, unit: curve.unit, total: curve.total ?? null, totals: null, values, reason: known.length ? null : reason,
          summary: known.length ? { min: Math.min(...known.map(({ value }) => value)), average: known.reduce((sum, { value }) => sum + value, 0) / known.length, max: top.value, last: last.value, maxAt: top.at, lastAt: last.at, coveragePercent: Math.round((known.length / count) * 1000) / 10 } : null,
          trend: known.length ? curve.trend : { direction: "unknown", perDay: null },
        },
      ];
    }),
  };
}

export function proxmoxForecast(storage: string, extra: Partial<ProxmoxStorageForecast> = {}): ProxmoxStorageForecast {
  const usedBytes = extra.usedBytes ?? 410 * GIB;
  const totalBytes = extra.totalBytes ?? 500 * GIB;
  return { storage, node: "pve1", type: "lvmthin", shared: false, usedBytes, totalBytes, usedPercent: Math.round((usedBytes / totalBytes) * 1000) / 10, state: "stable", perDayBytes: 0, daysLeft: null, reachesAt: null, overTenYears: false, reached: usedBytes >= totalBytes, historyDays: 30, ...extra };
}
/** `local-lvm` fills in 23 days and `nas`, which is shared, stays as it is. */
export const proxmoxForecasts = (): ProxmoxStorageForecast[] => [
  proxmoxForecast("local-lvm", { state: "filling", perDayBytes: Math.round((90 * GIB) / 23), daysLeft: 23, reachesAt: "2027-01-19T14:00:00.000Z" }),
  proxmoxForecast("nas", { type: "nfs", shared: true, usedBytes: 1200 * GIB, totalBytes: 4000 * GIB, perDayBytes: Math.round(0.2 * GIB) }),
];

const pveConsumer = (vmid: number, name: string, average: number, max: number, extra: Partial<ProxmoxTopConsumer> = {}): ProxmoxTopConsumer => {
  const total = extra.total ?? null;
  const part = (value: number) => Math.round((value / total!) * 1000) / 10;
  return { vmid, name, type: "vm", node: "pve1", status: "running", cores: 4, average, max, maxAt: "2026-12-27T02:10:00.000Z", total, percent: total ? { average: part(average), max: part(max) } : null, coveragePercent: 97.9, ...extra };
};
const pveBanco = { type: "lxc", cores: 2 } as const;

export function proxmoxMetricsSample(extra: Partial<ProxmoxMetricsSample> = {}): ProxmoxMetricsSample {
  return {
    empty: false, now: PVE_METRICS_NOW, storages: proxmoxForecasts(),
    consumers: {
      cpu: [pveConsumer(100, "web", 0.21, 0.47), pveConsumer(103, "janela", 0.12, 0.83), pveConsumer(101, "banco", 0.04, 0.19, pveBanco)],
      memory: [pveConsumer(103, "janela", 6.1 * GIB, 7.4 * GIB, { total: 8 * GIB }), pveConsumer(100, "web", 2.1 * GIB, 2.3 * GIB, { total: 4 * GIB }), pveConsumer(101, "banco", 1 * GIB, 1.2 * GIB, { ...pveBanco, total: 2 * GIB })],
      network: [pveConsumer(100, "web", 1.9 * MIB_S, 4.8 * MIB_S), pveConsumer(101, "banco", 0.4 * MIB_S, 1.1 * MIB_S, pveBanco), pveConsumer(103, "janela", 0.1 * MIB_S, 2.2 * MIB_S)],
      "disk-io": [pveConsumer(101, "banco", 3.2 * MIB_S, 11 * MIB_S, pveBanco), pveConsumer(100, "web", 1.4 * MIB_S, 9.6 * MIB_S), pveConsumer(103, "janela", 0.6 * MIB_S, 3 * MIB_S)],
    },
    warnings: ["1 guest left out: no data in the period."],
    ...extra,
  };
}
/** No data anywhere, no storage that tells its use and no consumer. */
export const proxmoxMetricsEmpty = (extra: Partial<ProxmoxMetricsSample> = {}) => proxmoxMetricsSample({ empty: true, storages: [], consumers: { cpu: [], memory: [], network: [], "disk-io": [] }, warnings: [], ...extra });

export const PVE_METRICS_ROUTE = /^(?:\/api\/v1)?\/proxmox\/([^/]+)\/metrics\/(node|guest|storage|top|forecast)$/;
/** A read of the history, as the service answers it; undefined when the target does not exist. */
export function proxmoxMetricsRead(sample: ProxmoxMetricsSample, resource: string, query: URLSearchParams, connection = "casa"): ProxmoxMetricReads[keyof ProxmoxMetricReads] | undefined {
  const { empty, now, storages, consumers, warnings } = sample;
  const timeframe = (query.get("timeframe") ?? "day") as ProxmoxTimeframe;
  switch (resource) {
    case "node": return { connection, metrics: proxmoxHistory(PVE_NODE_CURVES, query, { empty, now }) };
    case "guest": return { connection, metrics: proxmoxHistory(PVE_GUEST_CURVES, query, { empty, now }) };
    case "storage": {
      const found = storages.find((entry) => entry.storage === query.get("storage") && (query.get("node") === null || entry.node === query.get("node")));
      return found && { connection, metrics: proxmoxHistory({ usage: pveStorageCurve(found, timeframe) }, query, { empty, now }) };
    }
    case "top": {
      const metric = (query.get("metric") ?? "cpu") as ProxmoxTopMetric;
      const by = query.get("by") === "max" ? ("max" as const) : ("average" as const);
      const limit = Number(query.get("limit") ?? 10);
      const found = [...consumers[metric]].sort((a, b) => b[by] - a[by]).slice(0, limit);
      return { connection, top: { metric, unit: metric === "cpu" ? "ratio" : metric === "memory" ? "bytes" : "bytes-per-second", by, timeframe, node: query.get("node"), limit, consumers: found, guestsRead: found.length + warnings.length, guestsWithoutData: warnings.length, warnings } };
    }
    case "forecast": return { connection, forecast: { timeframe: (query.get("timeframe") ?? "month") as ProxmoxTimeframe, threshold: 100, estimate: true, note: "This is an estimate from a straight line over the history, and it may be wrong.", storages, warnings: [] } };
  }
  return undefined;
}

/* ------------------------------------------------------- Ansible (spec 0109) */

/** One environment of a sample project. */
export interface AnsibleEnvironmentSample {
  name: string;
  key: AnsibleKey;
  groups: AnsibleGroup[];
  hosts: Array<AnsibleHost & { variables: AnsibleVariable[] }>;
  secrets: AnsibleSecret[];
  warnings?: string[];
}
export interface AnsibleProjectSample {
  detail: AnsibleProjectDetail;
  environments: AnsibleEnvironmentSample[];
  findings: AnsibleFinding[];
  checks: AnsibleCheck[];
  /** Playbooks of the project (spec 0110), each with what it does. */
  playbooks?: AnsiblePlaybookSample[];
}
type AnsibleRefusal = { status: number; code: string; message?: string; details?: Record<string, unknown> };
export interface AnsibleSample {
  projects: AnsibleProjectSample[];
  /** False when Ansible is not on the machine: the inventory and the facts are refused with the way to install it. */
  installed: boolean;
  /** How a read fails, by its resource (`projects` for the list), `all` for every one. */
  fails?: Record<string, AnsibleRefusal>;
  /** Refusal of the routes that take a value, a key or a phrase. */
  refuse?: (method: string, path: string, body: any) => AnsibleRefusal | undefined;
  /** The history, newest first (spec 0110). A confirmed run enters it. */
  runs?: AnsibleRun[];
  /** A run that starts stays running, with this many of its events. */
  holdAt?: number;
  /** What Galaxy knows of the projects (spec 0113); without it, the one of the sample. */
  galaxy?: AnsibleGalaxyItem[];
  /** The modules of the search. */
  modules?: AnsibleModuleSummary[];
  /** How many reads of the modules answer while the collections are still being read. */
  modulesLoading?: number;
  lint?: AnsibleLintResult;
  /** False when ansible-lint is not on the machine. */
  lintInstalled?: boolean;
  /** Galaxy does not reach the network. */
  galaxyOffline?: boolean;
}

export const ANSIBLE_INSTALL = "setupvibe server install ansible";
const ansibleVariable = (name: string, value: unknown, file: string | null, line: number | null, secret = false): AnsibleVariable => ({ name, value: secret ? "(secret)" : value, secret, file, line });
const ansibleHost = (name: string, address: string, groups: string[], variables: AnsibleVariable[] = [], more: Partial<AnsibleHost> = {}) => ({ name, address, user: "deploy", port: 22, groups, readOnly: false, variables, ...more });
const ansibleSecret = (name: string, scope: AnsibleSecret["scope"], file: string, more: Partial<AnsibleSecret> = {}): AnsibleSecret => ({ name, variable: name.startsWith("ansible_") ? name : `vault_${name}`, scope, file, kind: "file", opened: true, usedIn: [], missingIn: [], unknownIn: [], ...more });
export const ansibleKey = (environment: string, more: Partial<AnsibleKey> = {}): AnsibleKey => ({ environment, state: "ok", stored: true, encryptedFiles: 2, locked: [], exportedAt: null, rotationPending: false, ...more });

const ansibleDetail = (name: string, environments: string[], more: Partial<AnsibleProjectDetail> = {}): AnsibleProjectDetail => ({
  name, path: `/home/ana/projetos/${name}`, exists: true, createdAt: "2026-12-10T12:00:00.000Z", readAt: "2026-12-28T09:30:00.000Z", keyExports: {},
  config: "ansible.cfg", environments: environments.map((env) => ({ name: env, sources: [`inventory/${env}/hosts.yml`] })),
  playbooks: ["site.yml", "backup.yml"], roles: ["nginx", "postgres"], collections: [{ name: "community.docker", version: "4.1.0" }], warnings: [], ...more,
});

function ansibleProduction(): AnsibleEnvironmentSample {
  const web = "inventory/producao/group_vars/web/vars.yml";
  const web01 = [ansibleVariable("app_dir", "/srv/app", web, 3), ansibleVariable("db_password", null, "inventory/producao/group_vars/web/vars.yml", 4, true), ansibleVariable("nginx_workers", 4, "inventory/producao/host_vars/web-01.yml", 1)];
  return {
    name: "producao",
    key: ansibleKey("producao", { encryptedFiles: 3, exportedAt: "2026-12-20T15:00:00.000Z" }),
    groups: [{ name: "app", hosts: [], children: [{ name: "web", hosts: ["web-01", "web-02"], children: [] }, { name: "db", hosts: ["db-01"], children: [] }] }, { name: "staycloud", hosts: ["vps-01"], children: [] }],
    hosts: [
      ansibleHost("db-01", "10.0.0.21", ["app", "db"], [ansibleVariable("ansible_become_password", null, "inventory/producao/group_vars/db/vault.yml", 2, true)]),
      ansibleHost("vps-01", "203.0.113.10", ["staycloud"], [ansibleVariable("provider", "staycloud", "inventory/producao/group_vars/staycloud.yml", 1)]),
      ansibleHost("web-01", "10.0.0.11", ["app", "web"], web01),
      ansibleHost("web-02", "10.0.0.12", ["app", "web"], web01.slice(0, 2), { port: 2222 }),
    ],
    secrets: [
      ansibleSecret("db_password", { kind: "group", name: "web" }, "inventory/producao/group_vars/web/vault.yml", { usedIn: [{ file: web, line: 4 }, { file: "roles/postgres/templates/app.env.j2", line: 7 }] }),
      ansibleSecret("api_token", { kind: "group", name: "all" }, "inventory/producao/group_vars/all/vault.yml", { missingIn: ["homologacao"] }),
      ansibleSecret("ansible_become_password", { kind: "group", name: "db" }, "inventory/producao/group_vars/db/vault.yml", { usedIn: [{ file: "site.yml", line: 12 }] }),
    ],
  };
}
function ansibleStaging(): AnsibleEnvironmentSample {
  return {
    name: "homologacao",
    key: ansibleKey("homologacao", { encryptedFiles: 1 }),
    groups: [{ name: "web", hosts: ["hml-web-01"], children: [] }, { name: "db", hosts: ["hml-db-01"], children: [] }],
    hosts: [ansibleHost("hml-db-01", "10.0.1.21", ["db"]), ansibleHost("hml-web-01", "10.0.1.11", ["web"])],
    secrets: [ansibleSecret("db_password", { kind: "group", name: "web" }, "inventory/homologacao/group_vars/web/vault.yml", { usedIn: [{ file: "inventory/homologacao/group_vars/web/vars.yml", line: 2 }] })],
  };
}
const ansibleChecks = (): AnsibleCheck[] => [
  { id: "ansible", status: "ok", message: "ansible-core 2.19.4, tested with ansible-core 2.19 and later 2.x.", solution: null },
  { id: "config", status: "ok", message: "ansible.cfg found.", solution: null },
  { id: "environment:producao", status: "ok", message: "4 machines in inventory/producao/hosts.yml.", solution: null },
  { id: "key:producao", status: "ok", message: "The key of producao opens its files; exported on 2026-12-20.", solution: null },
  { id: "environment:homologacao", status: "ok", message: "2 machines in inventory/homologacao/hosts.yml.", solution: null },
  { id: "key:homologacao", status: "warn", message: "The key of homologacao has no copy: without it the secrets do not open.", solution: "Export it with: setupvibe server ansible key export --project infra --env homologacao --out <file>" },
  { id: "collection:ansible.posix", status: "fail", message: "The collection ansible.posix is missing.", solution: "Install it with: ansible-galaxy collection install ansible.posix" },
];

/** `infra`: two environments with their keys, six machines, secrets and open values. */
export const ansibleInfra = (more: Partial<AnsibleProjectSample> = {}): AnsibleProjectSample => ({
  detail: ansibleDetail("infra", ["producao", "homologacao"], { keyExports: { producao: "2026-12-20T15:00:00.000Z" } }),
  environments: [ansibleProduction(), ansibleStaging()],
  findings: [
    { file: "inventory/producao/group_vars/all.yml", line: 6, name: "smtp_password", reason: "name", value: "(secret)", environment: "producao", inGit: true, fix: "setupvibe server ansible secret protect smtp_password --project infra --env producao --file inventory/producao/group_vars/all.yml --line 6" },
    { file: "files/deploy.pem", line: 1, name: null, reason: "private-key", value: "(secret)", environment: null, inGit: false, fix: null },
  ],
  checks: ansibleChecks(),
  playbooks: ansiblePlaybooks(),
  ...more,
});
/** `loja`: a project that still has no key, no machine and no secret. */
export const ansibleLoja = (): AnsibleProjectSample => ({
  detail: ansibleDetail("loja", ["producao"], { readAt: null, playbooks: ["site.yml"], roles: [], collections: [] }),
  environments: [{ name: "producao", key: ansibleKey("producao", { state: "not-needed", stored: false, encryptedFiles: 0 }), groups: [], hosts: [], secrets: [] }],
  findings: [],
  checks: [{ id: "ansible", status: "ok", message: "ansible-core 2.19.4, tested with ansible-core 2.19 and later 2.x.", solution: null }, { id: "config", status: "warn", message: "There is no ansible.cfg.", solution: "Create one with [defaults] and the inventory, so the project also works without SetupVibe." }],
});
/** `antigo`: its folder is gone. */
export const ansibleGone = (): AnsibleProjectSample => ({
  detail: ansibleDetail("antigo", [], { exists: false, config: null, playbooks: [], roles: [], collections: [] }),
  environments: [],
  findings: [],
  checks: [{ id: "folder", status: "fail", message: "The folder is gone: /home/ana/projetos/antigo.", solution: "Point to the new place with: setupvibe server ansible project add <folder> --name antigo" }],
});
export const ansibleSample = (more: Partial<AnsibleSample> = {}): AnsibleSample => ({ installed: true, projects: [ansibleInfra(), ansibleLoja(), ansibleGone()], runs: ansibleRuns(), ...more });
/** `infra` with another state of the key of an environment. */
export function ansibleWithKey(environment: string, key: Partial<AnsibleKey>): AnsibleSample {
  const infra = ansibleInfra();
  const found = infra.environments.find((entry) => entry.name === environment)!;
  found.key = { ...found.key, ...key };
  if (key.state === "missing" || key.state === "wrong") found.secrets = found.secrets.map((secret) => ({ ...secret, opened: false, file: null, kind: "reference" }));
  return ansibleSample({ projects: [infra] });
}

/* ------------------------------------------------ Ansible runs (spec 0110) */

export type AnsiblePlaybookSample = AnsiblePlaybook & { hosts: string[]; tasks: AnsibleTask[]; warnings?: string[] };
const ansibleTask = (play: string, name: string, ...tags: string[]): AnsibleTask => ({ play, name, tags });
/** `site.yml` reaches the machines of `app`, `backup.yml` only the database, and `antigo.yml` cannot be read. */
export const ansiblePlaybooks = (): AnsiblePlaybookSample[] => [
  {
    file: "site.yml", plays: [{ name: "Servidores web", hosts: "web" }, { name: "Banco de dados", hosts: "db" }], error: null, hosts: ["db-01", "web-01", "web-02"],
    tasks: [ansibleTask("Servidores web", "Instalar o nginx", "nginx"), ansibleTask("Servidores web", "Gravar a configuração", "nginx", "config"), ansibleTask("Servidores web", "Reiniciar o nginx", "nginx"), ansibleTask("Banco de dados", "Conferir o Postgres", "db")],
  },
  { file: "playbooks/backup.yml", plays: [{ name: "Cópia do banco", hosts: "db" }], error: null, hosts: ["db-01"], tasks: [ansibleTask("Cópia do banco", "Gerar o arquivo"), ansibleTask("Cópia do banco", "Enviar a cópia", "envio")], warnings: ["host_key_checking is off in ansible.cfg:3"] },
  { file: "antigo.yml", plays: [], error: "mapping values are not allowed here (line 4)", hosts: [], tasks: [] },
];

interface AnsibleRunAsk {
  id: string;
  kind?: AnsibleRun["kind"];
  target?: string;
  environment?: string;
  actor?: string;
  status?: AnsibleRun["status"];
  startedAt?: string;
  seconds?: number;
  hosts?: string[];
  tasks?: string[];
  /** The task where a machine stops, and how. */
  stops?: Record<string, { task: string; status: "failed" | "unreachable"; message: string }>;
  /** The task that changes the machines, with a difference. */
  changes?: string;
  options?: Record<string, unknown>;
  parentRunId?: string | null;
}
const ANSIBLE_DIFF = { before_header: "/etc/nginx/nginx.conf", after_header: "/etc/nginx/nginx.conf", before: "worker_processes 2;\nserver_tokens on;\n", after: "worker_processes 4;\nserver_tokens on;\n" };

/** Totals of each machine from the events, as the service counts them. */
export function ansibleHostTotals(events: readonly AnsibleEvent[]): Record<string, AnsibleHostSummary> {
  const totals: Record<string, AnsibleHostSummary> = {};
  for (const event of events) {
    if (event.type !== "host_result") continue;
    const host = (totals[event.host] ??= { ok: 0, changed: 0, failed: 0, unreachable: 0, skipped: 0, status: "ok", failedTask: null, message: null });
    host[event.status] += 1;
    if (event.status === "changed") host.ok += 1;
    if (event.status !== "ok" && event.status !== "skipped") host.status = event.status;
    if (event.status === "failed" || event.status === "unreachable") Object.assign(host, { failedTask: event.task, message: event.message });
  }
  return totals;
}
/** A run with every event it would have. */
export function ansibleRun({ id, kind = "run", target = "site.yml", environment = "producao", actor = "luiz", status = "succeeded", startedAt = "2026-12-28T11:00:00.000Z", seconds = 42, hosts = ["db-01", "web-01", "web-02"], tasks = ["Instalar o nginx", "Gravar a configuração", "Reiniciar o nginx"], stops = {}, changes = "Gravar a configuração", options = {}, parentRunId = null }: AnsibleRunAsk): AnsibleRun {
  const events: AnsibleEvent[] = [{ type: "play_start", play: kind === "adhoc" ? "Ansible Ad-Hoc" : "Servidores web", hosts: ["web"], checkMode: kind === "simulate" }];
  const out = new Set<string>();
  for (const task of tasks) {
    events.push({ type: "task_start", task, action: "ansible.builtin.template" });
    for (const host of hosts) {
      if (out.has(host)) continue;
      const stop = stops[host]?.task === task ? stops[host] : undefined;
      if (stop) out.add(host);
      const result: AnsibleHostStatus = stop?.status ?? (task === changes ? "changed" : "ok");
      events.push({ type: "host_result", host, task, action: "ansible.builtin.template", status: result, changed: result === "changed", ignored: false, message: stop?.message ?? null, stdout: kind === "adhoc" ? " 11:00:01 up 42 days, load average: 0.08" : null, stderr: null, rc: kind === "adhoc" ? 0 : null, diff: result === "changed" ? [ANSIBLE_DIFF] : null, durationMs: 1200, noLog: false });
    }
  }
  const finished = status === "running" ? null : new Date(Date.parse(startedAt) + seconds * 1000).toISOString();
  return { id, project: "infra", environment, kind, target, options: kind === "adhoc" ? { pattern: "all", module: target, args: "uptime", timeoutSeconds: 3600, ...options } : { limit: null, tags: [], skipTags: [], vars: {}, startAt: null, timeoutSeconds: 3600, diff: kind === "simulate", ...options }, actor, status, startedAt, finishedAt: finished, exitCode: status === "running" ? null : status === "succeeded" ? 0 : status === "cancelled" ? 130 : 5, hosts: ansibleHostTotals(events), eventsTruncated: false, parentRunId, events };
}
/** The run as it was after its first events. */
export function ansibleCut(run: AnsibleRun, count: number, status: AnsibleRun["status"] = "running"): AnsibleRun {
  const events = run.events.slice(0, count);
  return { ...run, status, events, hosts: ansibleHostTotals(events), ...(status === "running" ? { finishedAt: null, exitCode: null } : {}) };
}
export const ansibleRunId = (n: number) => `0198f3a0-7c10-7a00-8000-0000000000${String(n).padStart(2, "0")}`;
const ANSIBLE_STOPS: AnsibleRunAsk["stops"] = {
  "db-01": { task: "Instalar o nginx", status: "unreachable", message: "ssh: connect to host 10.0.0.21 port 22: Connection timed out" },
  "web-02": { task: "Gravar a configuração", status: "failed", message: "Destination directory /etc/nginx does not exist" },
};
/** The partial failure of the sample. */
export const ansiblePartialRun = (more: Partial<AnsibleRunAsk> = {}) => ansibleRun({ id: ansibleRunId(7), status: "failed", startedAt: "2026-12-28T11:20:00.000Z", seconds: 95, stops: ANSIBLE_STOPS, ...more });
/** One run of each kind and of each end, newest first. */
export const ansibleRuns = (): AnsibleRun[] => [
  ansiblePartialRun(),
  ansibleCut(ansibleRun({ id: ansibleRunId(6), target: "playbooks/backup.yml", status: "cancelled", startedAt: "2026-12-28T10:40:00.000Z", seconds: 12, hosts: ["db-01"], tasks: ["Gerar o arquivo", "Enviar a cópia"], changes: "Gerar o arquivo" }), 3, "cancelled"),
  ansibleRun({ id: ansibleRunId(5), kind: "simulate", startedAt: "2026-12-28T10:10:00.000Z", seconds: 21 }),
  ansibleRun({ id: ansibleRunId(4), kind: "adhoc", target: "command", actor: "api", startedAt: "2026-12-28T09:30:00.000Z", seconds: 3, tasks: ["command"], changes: "" }),
  ansibleRun({ id: ansibleRunId(3), startedAt: "2026-12-27T18:00:00.000Z", environment: "homologacao", hosts: ["hml-db-01", "hml-web-01"] }),
  ansibleCut(ansibleRun({ id: ansibleRunId(2), status: "timed_out", startedAt: "2026-12-27T15:00:00.000Z", seconds: 3600 }), 6, "timed_out"),
  ansibleCut(ansibleRun({ id: ansibleRunId(1), status: "interrupted", startedAt: "2026-12-26T15:00:00.000Z", seconds: 60 }), 4, "interrupted"),
];

/* ------------------------------------------------- Ansible tools (spec 0113) */

const HOME_COLLECTIONS = "/home/ana/.ansible/collections/ansible_collections";
const SYSTEM_COLLECTIONS = "/usr/lib/python3/dist-packages/ansible_collections";
const galaxyItem = (kind: AnsibleGalaxyItem["kind"], name: string, version: string | null, more: Partial<AnsibleGalaxyItem> = {}): AnsibleGalaxyItem => {
  const folder = more.folder ?? (kind === "role" ? "/home/ana/projetos/infra/roles" : HOME_COLLECTIONS);
  return { kind, name, version, folder, path: `${folder}/${kind === "role" ? name : name.replace(".", "/")}`, origin: { kind: "galaxy", address: null }, requested: false, requestedVersion: null, missing: false, used: true, locked: null, ...more };
};
/** One collection asked and missing, one installed, the one that came with Ansible, a role of Galaxy and one of the project. */
export const ansibleGalaxy = (): AnsibleGalaxyItem[] => [
  galaxyItem("role", "geerlingguy.nginx", "3.2.0", { requested: true, requestedVersion: "3.2.0" }),
  galaxyItem("role", "postgres", null, { origin: { kind: "own", address: null }, locked: "own-code" }),
  galaxyItem("collection", "community.docker", "4.7.0", { requested: true, requestedVersion: ">=4.7.0,<6.0.0" }),
  galaxyItem("collection", "ansible.posix", null, { path: null, requested: true, requestedVersion: "2.1.0", missing: true }),
  galaxyItem("collection", "community.general", "11.2.1", { folder: SYSTEM_COLLECTIONS, origin: { kind: "system", address: null }, locked: "system" }),
];
const moduleOf = (name: string, summary: string): AnsibleModuleSummary => ({ name, collection: name.split(".").slice(0, 2).join("."), summary });
/** Enough modules for three pages. */
export const ansibleModules = (): AnsibleModuleSummary[] => [
  moduleOf("ansible.builtin.apt", "Manages apt-packages"),
  moduleOf("ansible.builtin.copy", "Copy files to remote locations"),
  moduleOf("ansible.builtin.service", "Manage services"),
  moduleOf("community.docker.docker_container", "manage Docker containers"),
  ...Array.from({ length: 116 }, (_, index) => moduleOf(`community.general.modulo_${String(index + 1).padStart(3, "0")}`, `Sample module ${index + 1}`)),
];
const docText = (text: string): AnsibleDocPart[] => [{ type: "text", text }];
const moduleOption = (name: string, type: string, text: string, more: Partial<AnsibleModuleOption> = {}): AnsibleModuleOption => ({ name, description: [docText(text)], type, elements: null, required: false, default: null, choices: [], aliases: [], suboptions: [], ...more });
export const ansibleModule = (known: AnsibleModuleSummary, project = "infra"): AnsibleModuleData => ({
  ...known,
  project,
  description: [[{ type: "text", text: "The " }, { type: "module", text: known.name }, { type: "text", text: " module copies a file or a directory structure to a location on the remote machine." }], [{ type: "text", text: "Use " }, { type: "option", text: "remote_src" }, { type: "text", text: " to copy what is already there. See " }, { type: "link", text: "the guide", url: "https://docs.ansible.com/" }, { type: "text", text: "." }]],
  notes: [docText("Works better with small files.")],
  requirements: [],
  deprecated: null,
  options: [
    moduleOption("dest", "path", "Remote absolute path where the file should be copied to.", { required: true }),
    moduleOption("backup", "bool", "Create a backup file with the date in its name.", { default: "false" }),
    moduleOption("follow", "str", "What to do with a link.", { default: "yes", choices: [{ value: "yes", description: docText("Follow it.") }, { value: "no", description: [] }], aliases: ["follow_links"] }),
    moduleOption("healthcheck", "dict", "How to know it works.", { suboptions: [moduleOption("retries", "int", "How many times to try.")] }),
  ],
  returns: [{ name: "dest", description: [docText("Destination file or path.")], type: "str", elements: null, returned: docText("success"), sample: "/path/to/file.txt", contains: [] }],
  examples: "- name: Copy a file\n  ansible.builtin.copy:\n    src: app.conf\n    dest: /etc/app.conf\n",
});
const lintFinding = (rule: string, severity: AnsibleLintFinding["severity"], line: number, text: string, more: Partial<AnsibleLintFinding> = {}): AnsibleLintFinding => ({ line, column: null, rule, severity, text, url: `https://docs.ansible.com/projects/lint/rules/${rule.split("[")[0]}/`, fixable: false, missingCollection: null, ...more });
const lintReport = (files: AnsibleLintReport["files"]): AnsibleLintReport => {
  const all = files.flatMap((entry) => entry.findings);
  const count = (severity: string) => all.filter((entry) => entry.severity === severity).length;
  return { files, totals: { error: count("error"), warning: count("warning"), note: count("note"), total: all.length, fixable: all.filter((entry) => entry.fixable).length }, missingCollections: [...new Set(all.flatMap((entry) => entry.missingCollection ?? []))] };
};
/** What stays after the automatic correction. */
export const ansibleLintLeft = (): AnsibleLintReport => lintReport([{ file: "site.yml", findings: [lintFinding("no-changed-when", "error", 14, "Commands should not change things if nothing needs doing.")] }]);
export const ansibleLint = (): AnsibleLintResult => ({
  project: "infra",
  profile: { name: "basic", source: "default", file: null },
  ok: false,
  warnings: [],
  ...lintReport([
    { file: "playbooks/backup.yml", findings: [lintFinding("syntax-check[unknown-module]", "error", 6, "couldn't resolve module/action 'ansible.posix.mount'", { missingCollection: "ansible.posix" })] },
    { file: "site.yml", findings: [lintFinding("name[missing]", "warning", 7, "All tasks should be named.", { fixable: true }), lintFinding("yaml[truthy]", "note", 11, "Truthy value should be one of [false, true]", { column: 15, fixable: true }), ...ansibleLintLeft().files[0]!.findings] },
  ]),
});
export const ansibleLintClean = (): AnsibleLintResult => ({ ...ansibleLint(), ...lintReport([]), ok: true });
export const LINT_INSTALL = "setupvibe server install ansible-lint";

/** The tasks of each play, in order: the number beside a name is 1 for what runs on a failure and 2 for what runs on a change. */
const ansibleTasks = (plays: Array<[string, Array<string | [string, number]>]>): AnsibleTemplate["tasks"] =>
  plays.flatMap(([play, tasks]) => tasks.map((task) => (typeof task === "string" ? { play, name: task, when: "always" as const } : { play, name: task[0], when: task[1] === 1 ? ("on-failure" as const) : ("on-change" as const) })));
/** The templates of the product, as the service answers them; a test compares them with the ones of the service. */
export const ansibleTemplates = (): AnsibleTemplate[] => [
  { ...{"id":"vps-setup","title":{"en":"Prepare a new VPS","pt-BR":"Preparar uma VPS nova"},"summary":{"en":"Updates the system, creates the administrator, turns on firewall, fail2ban and automatic updates, sets time zone and swap, and closes the password and root after proving the new way in.","pt-BR":"Atualiza o sistema, cria o administrador, liga firewall, fail2ban e atualizações automáticas, ajusta fuso e swap e fecha a senha e o root depois de provar o acesso novo."},"collections":[{"name":"ansible.posix","version":">=2.1.0,<3.0.0"},{"name":"community.general","version":">=11.2.1,<14.0.0"}],"changesAccess":true,"systems":["debian","ubuntu"],"warnings":[{"en":"At the end nobody enters with a password or as root. If the key does not work, it stops before closing and the first way in goes on working.","pt-BR":"No fim, ninguém entra com senha nem como root. Se a chave não funcionar, ele para antes de fechar, e a entrada antiga continua valendo."},{"en":"A simulation does not connect as the new user, so it does not prove the new way in.","pt-BR":"A simulação não conecta com o usuário novo, por isso não prova o acesso novo."},{"en":"When it ends, change the user of the machine in the inventory to the administrator with ansible host set. Entering as root no longer works.","pt-BR":"Ao terminar, troque o usuário da máquina no inventário para o administrador com ansible host set. Entrar como root não funciona mais."},{"en":"The firewall closes every port besides the one of the SSH connection in use and the ones of the list.","pt-BR":"O firewall fecha todas as portas, menos a da conexão SSH em uso e as da lista."},{"en":"Without the two secrets of the sudo password, the administrator becomes root without a password. With them, set ansible_become_password in the inventory to the reference of vault_admin_password before running again.","pt-BR":"Sem os dois segredos da senha do sudo, o administrador vira root sem senha. Com eles, aponte ansible_become_password no inventário para vault_admin_password antes de executar de novo."},{"en":"The port of SSH is not changed. fail2ban never blocks the address you connect from.","pt-BR":"A porta do SSH não muda. O fail2ban nunca bloqueia o endereço de onde você conecta."}],"variables":[{"name":"admin_user","type":"text","default":"deploy","required":false,"description":{"en":"Account that manages the server from now on.","pt-BR":"Conta que administra o servidor daqui em diante."},"rule":{"en":"Lower-case letters, digits, hyphens and underscores, up to 32, other than root.","pt-BR":"Letras minúsculas, números, hífen e sublinhado, até 32, menos root."}},{"name":"admin_public_key","type":"public-key","default":"","required":true,"description":{"en":"Public key of the administrator: the whole line of the .pub file.","pt-BR":"Chave pública do administrador: a linha inteira do arquivo .pub."},"rule":null},{"name":"extra_tcp_ports","type":"integers","default":[80,443],"required":false,"description":{"en":"Ports open to everyone, besides the one of SSH.","pt-BR":"Portas abertas para todos, além da do SSH."},"rule":{"en":"Ports from 1 to 65535.","pt-BR":"Portas de 1 a 65535."}},{"name":"timezone","type":"text","default":"America/Sao_Paulo","required":false,"description":{"en":"Time zone of the server.","pt-BR":"Fuso horário do servidor."},"rule":{"en":"A name such as America/Sao_Paulo.","pt-BR":"Um nome como America/Sao_Paulo."}},{"name":"swap_size_mb","type":"integer","default":2048,"required":false,"description":{"en":"Size of the swap file in MB. Zero creates none, and swap that exists is kept.","pt-BR":"Tamanho do arquivo de swap em MB. Zero não cria, e o swap que já existe fica."},"rule":{"en":"Zero or more, in MB.","pt-BR":"Zero ou mais, em MB."}},{"name":"auto_reboot","type":"boolean","default":false,"required":false,"description":{"en":"Restart at four in the morning when an automatic update asks for it.","pt-BR":"Reiniciar às quatro da manhã quando uma atualização automática pedir."},"rule":null}],"secrets":[{"name":"vault_admin_password_hash","optional":true,"description":{"en":"SHA-512 hash of the sudo password of the administrator. It goes together with vault_admin_password.","pt-BR":"Hash SHA-512 da senha do sudo do administrador. Anda junto com vault_admin_password."}},{"name":"vault_admin_password","optional":true,"description":{"en":"The same sudo password, so Ansible can become root.","pt-BR":"A mesma senha do sudo, para o Ansible virar root."}},{"name":"vault_root_password","optional":true,"description":{"en":"First password of the VPS, when it comes with one. Cite it in ansible_password in the inventory.","pt-BR":"Primeira senha da VPS, quando ela vem com uma. Cite-a em ansible_password no inventário."}}]}, tasks: ansibleTasks([["Prepare the server",["Require Debian or Ubuntu","Require a valid administrator and public key","Require both forms of the sudo password, or none","Read the SSH connection in use","Require an SSH connection","Keep the port and the address of the connection","Read the installed packages","Update the system","Install the packages","Create the administrator","Set the sudo password of the administrator","Look for the account of the administrator","Allow the key of the administrator","Allow the administrator to become root","Set the time zone","Turn on the automatic updates","Read the swap in use","Reserve the space of the swap file","Close the swap file to other users","Format the swap file","Turn on the swap file","Keep the swap file after a restart","Open the SSH port in use","Open the other ports","Turn on the firewall","Set up fail2ban without blocking who is connected","Keep fail2ban running",["Restart fail2ban",2]]],["Prove the new way in and close the old one",["Tell what a simulation does not prove","Connect as the administrator with the key","Become root as the administrator","Require root before closing anything","Write the SSH settings","Check the whole SSH configuration","Read the values sshd will use","Require the final values","Reload SSH",["Take the SSH settings back",1],["Stop with the old way in still open",1],"Connect again with the new settings","Tell the next step"]]]) },
  { ...{"id":"docker-host","title":{"en":"Server with Docker","pt-BR":"Servidor com Docker"},"summary":{"en":"Installs Docker Engine and Compose from the official repository and limits the size of the logs.","pt-BR":"Instala o Docker Engine e o Compose pelo repositório oficial e limita o tamanho dos logs."},"collections":[],"changesAccess":false,"systems":["debian","ubuntu"],"warnings":[{"en":"Who is in the docker group can become root of the machine.","pt-BR":"Quem está no grupo docker pode virar root da máquina."},{"en":"A port published by a container is open to the internet even when UFW does not allow it. Publish on 127.0.0.1 what only the machine should reach.","pt-BR":"Porta publicada por um container fica aberta para a internet mesmo sem liberação no UFW. Publique em 127.0.0.1 o que só a máquina deve alcançar."},{"en":"A change in the settings of Docker restarts it, and the containers with it.","pt-BR":"Mudança na configuração do Docker reinicia o Docker e os containers."},{"en":"A simulation installs nothing, so it skips what depends on a new package.","pt-BR":"A simulação não instala nada, por isso pula o que depende de um pacote novo."}],"variables":[{"name":"docker_users","type":"texts","default":[],"required":false,"description":{"en":"Accounts that use docker without sudo. They must exist.","pt-BR":"Contas que usam o docker sem sudo. Elas precisam existir."},"rule":{"en":"Lower-case letters, digits, hyphens and underscores, up to 32, other than root.","pt-BR":"Letras minúsculas, números, hífen e sublinhado, até 32, menos root."}},{"name":"docker_log_max_size","type":"text","default":"20m","required":false,"description":{"en":"Size at which the log of a container starts a new file.","pt-BR":"Tamanho em que o log de um container começa outro arquivo."},"rule":{"en":"A number with k, m or g, such as 20m.","pt-BR":"Um número com k, m ou g, como 20m."}},{"name":"docker_log_max_file","type":"integer","default":3,"required":false,"description":{"en":"How many files of log each container keeps.","pt-BR":"Quantos arquivos de log cada container guarda."},"rule":{"en":"From 1 to 1000.","pt-BR":"De 1 a 1000."}}],"secrets":[]}, tasks: ansibleTasks([["Install Docker",["Require Debian or Ubuntu","Read the installed packages","Refuse to replace the Docker of the system","Look for the accounts","Install what the repository needs","Add the repository of Docker","Read the packages of the new repository","Install Docker and Compose","Create the folder of the settings","Look for settings that exist","Read the settings that exist","Limit the size of the logs","Keep Docker running","Allow the accounts to use Docker",["Restart Docker",2]]]]) },
  { ...{"id":"compose-app","title":{"en":"Publish an application with Compose","pt-BR":"Publicar uma aplicação com Compose"},"summary":{"en":"Sends the compose file and the .env, downloads the images and starts the containers.","pt-BR":"Envia o arquivo do Compose e o .env, baixa as imagens e sobe os containers."},"collections":[{"name":"community.docker","version":">=4.7.0,<6.0.0"}],"changesAccess":false,"systems":["debian","ubuntu"],"warnings":[{"en":"The server needs Docker: run docker-host first.","pt-BR":"O servidor precisa do Docker: execute antes o docker-host."},{"en":"A port published by a container is open to the internet even when UFW does not allow it.","pt-BR":"Porta publicada por um container fica aberta para a internet mesmo sem liberação no UFW."},{"en":"Without a compose file of yours, it publishes an example that answers only inside the machine.","pt-BR":"Sem um arquivo do Compose seu, ele publica um exemplo que só responde dentro da máquina."}],"variables":[{"name":"app_name","type":"text","default":"app","required":false,"description":{"en":"Name of the project in Compose.","pt-BR":"Nome do projeto no Compose."},"rule":{"en":"Lower-case letters, digits, hyphens and underscores.","pt-BR":"Letras minúsculas, números, hífen e sublinhado."}},{"name":"app_dir","type":"text","default":"/opt/{{ app_name }}","required":false,"description":{"en":"Folder of the application on the server.","pt-BR":"Pasta da aplicação no servidor."},"rule":{"en":"Full path of a folder inside another one, such as /opt/app.","pt-BR":"Caminho completo de uma pasta dentro de outra, como /opt/app."}},{"name":"compose_source","type":"file","default":"compose-app/compose.yml","required":false,"description":{"en":"Compose file to send. Without it, an example is created to edit.","pt-BR":"Arquivo do Compose a enviar. Sem ele, nasce um exemplo para editar."},"rule":{"en":"A file of the project.","pt-BR":"Um arquivo do projeto."}}],"secrets":[{"name":"vault_app_env","optional":true,"description":{"en":"Whole text of the .env file of the application.","pt-BR":"Texto inteiro do arquivo .env da aplicação."}}]}, tasks: ansibleTasks([["Publish the application",["Require Debian or Ubuntu","Look for Docker Compose","Require Docker Compose","Create the folder of the application","Send the compose file","Send the .env file","Look for the folder of the application","Start the application"]]]) },
  { ...{"id":"backup-offsite","title":{"en":"Backup to outside of the server","pt-BR":"Backup para fora do servidor"},"summary":{"en":"Copies folders every day with restic, keeps the last days and weeks and checks the copy.","pt-BR":"Copia pastas todo dia com o restic, guarda os últimos dias e semanas e confere a cópia."},"collections":[],"changesAccess":false,"systems":["debian","ubuntu"],"warnings":[{"en":"Losing the password of restic is losing the backup. Keep a copy of it outside of this project.","pt-BR":"Perder a senha do restic é perder o backup. Guarde uma cópia dela fora deste projeto."},{"en":"A database needs a dump: its folder copied while it runs may not open again.","pt-BR":"Banco de dados precisa de dump: a pasta dele copiada em uso pode não abrir de novo."},{"en":"Copies older than the days and weeks chosen are deleted from the repository.","pt-BR":"Cópias mais antigas que os dias e as semanas escolhidos são apagadas do repositório."},{"en":"A simulation installs nothing, so it skips what depends on a new package.","pt-BR":"A simulação não instala nada, por isso pula o que depende de um pacote novo."}],"variables":[{"name":"backup_paths","type":"texts","default":["/etc","/home"],"required":false,"description":{"en":"Folders to copy. They must exist on the server.","pt-BR":"Pastas a copiar. Elas precisam existir no servidor."},"rule":{"en":"Full paths, starting with a slash.","pt-BR":"Caminhos completos, começando com barra."}},{"name":"backup_repository","type":"text","default":"","required":true,"description":{"en":"Where the copy goes, as restic writes it.","pt-BR":"Para onde vai a cópia, como o restic escreve."},"rule":{"en":"The address without a password, such as s3:https://server/bucket.","pt-BR":"O endereço sem senha, como s3:https://servidor/bucket."}},{"name":"backup_time","type":"text","default":"03:30","required":false,"description":{"en":"Time of the day, in the time zone of the server.","pt-BR":"Hora do dia, no fuso do servidor."},"rule":{"en":"Hour and minute, such as 03:30.","pt-BR":"Hora e minuto, como 03:30."}},{"name":"backup_keep_daily","type":"integer","default":7,"required":false,"description":{"en":"How many daily copies to keep.","pt-BR":"Quantas cópias diárias guardar."},"rule":{"en":"From 1 to 3650.","pt-BR":"De 1 a 3650."}},{"name":"backup_keep_weekly","type":"integer","default":4,"required":false,"description":{"en":"How many weekly copies to keep.","pt-BR":"Quantas cópias semanais guardar."},"rule":{"en":"From 0 to 520.","pt-BR":"De 0 a 520."}}],"secrets":[{"name":"vault_restic_password","optional":false,"description":{"en":"Password that encrypts the backup.","pt-BR":"Senha que criptografa o backup."}},{"name":"vault_backup_access_key","optional":true,"description":{"en":"Access key of an S3 storage.","pt-BR":"Chave de acesso de um armazenamento S3."}},{"name":"vault_backup_secret_key","optional":true,"description":{"en":"Secret key of an S3 storage.","pt-BR":"Chave secreta de um armazenamento S3."}}]}, tasks: ansibleTasks([["Back up to outside of the server",["Require Debian or Ubuntu","Require the repository, the time and the folders","Require the password of the backup","Look for the folders to copy","Require the folders to copy","Read the installed packages","Install restic","Create the folder of the settings","Write the password of the backup","Write the credentials of the storage","Write the address of the repository","Write the list of folders","Write the command that runs restic","Write the service of the backup","Write the timer of the backup","Look for the repository","Create the repository","Turn on the timer of the backup","Tell how to make the first copy",["Restart the timer of the backup",2]]]]) },
  { ...{"id":"system-update","title":{"en":"Update the servers","pt-BR":"Atualizar os servidores"},"summary":{"en":"Updates one machine at a time, restarts it only when allowed and stops at the first failure.","pt-BR":"Atualiza uma máquina por vez, reinicia só com permissão e para na primeira falha."},"collections":[],"changesAccess":false,"systems":["debian","ubuntu"],"warnings":[{"en":"An updated service may restart during the update.","pt-BR":"Um serviço atualizado pode reiniciar durante a atualização."},{"en":"With the restart allowed, the machine is out of the air until it comes back.","pt-BR":"Com o reinício permitido, a máquina fica fora do ar até voltar."}],"variables":[{"name":"update_serial","type":"integer","default":1,"required":false,"description":{"en":"How many machines to update at the same time.","pt-BR":"Quantas máquinas atualizar ao mesmo tempo."},"rule":{"en":"One or more.","pt-BR":"Um ou mais."}},{"name":"allow_reboot","type":"boolean","default":false,"required":false,"description":{"en":"Restart a machine when an update asks for it.","pt-BR":"Reiniciar a máquina quando uma atualização pedir."},"rule":null},{"name":"reboot_timeout","type":"integer","default":600,"required":false,"description":{"en":"How long to wait for a machine to come back, in seconds.","pt-BR":"Quanto esperar a máquina voltar, em segundos."},"rule":{"en":"From 30 to 7200 seconds.","pt-BR":"De 30 a 7200 segundos."}}],"secrets":[]}, tasks: ansibleTasks([["Update the servers",["Require Debian or Ubuntu","Update the packages","Look for a pending restart","Restart and wait for the machine","Tell that a restart is pending"]]]) },
  { ...{"id":"team-access","title":{"en":"Access of the team","pt-BR":"Acesso da equipe"},"summary":{"en":"Creates the accounts and SSH keys of the team and takes the access away from who left.","pt-BR":"Cria as contas e as chaves SSH da equipe e retira o acesso de quem saiu."},"collections":[{"name":"ansible.posix","version":">=2.1.0,<3.0.0"}],"changesAccess":true,"systems":["debian","ubuntu"],"warnings":[{"en":"The keys of each person become exactly the ones of the list. The account of the connection only gains keys and is never removed.","pt-BR":"As chaves de cada pessoa passam a ser exatamente as da lista. A conta da conexão só ganha chaves e nunca é retirada."},{"en":"An account that leaves is locked and loses its keys, and its folder stays. A session that is open goes on until it ends.","pt-BR":"A conta de quem saiu é bloqueada e perde as chaves, e a pasta fica. Uma sessão aberta continua até terminar."},{"en":"The accounts have no password. For someone of the sudo group to become root, create one on the server with: sudo passwd <name>.","pt-BR":"As contas não têm senha. Para alguém do grupo sudo virar root, crie uma no servidor com: sudo passwd <nome>."}],"variables":[{"name":"team_users","type":"people","default":[],"required":false,"description":{"en":"People with access: name, groups that exist and public keys.","pt-BR":"Pessoas com acesso: nome, grupos que existem e chaves públicas."},"rule":{"en":"Each person with name, keys and, when needed, groups.","pt-BR":"Cada pessoa com name, keys e, quando preciso, groups."}},{"name":"removed_users","type":"texts","default":[],"required":false,"description":{"en":"Accounts that lose the access.","pt-BR":"Contas que perdem o acesso."},"rule":{"en":"Lower-case letters, digits, hyphens and underscores, up to 32, other than root.","pt-BR":"Letras minúsculas, números, hífen e sublinhado, até 32, menos root."}}],"secrets":[]}, tasks: ansibleTasks([["Manage the access of the team",["Require Debian or Ubuntu","Read the account of the connection","Refuse to remove the account of the connection or root","Refuse an account in both lists","Refuse a person without a valid key","Read the accounts","Create the accounts","Set the keys of each person","Lock the accounts of who left","Take the keys of who left"]]]) },
  { ...{"id":"server-check","title":{"en":"General check","pt-BR":"Conferência geral"},"summary":{"en":"Reports disk, memory, pending restart, services that failed and certificates. Changes nothing.","pt-BR":"Mostra disco, memória, reinício pendente, serviços com falha e certificados. Não muda nada."},"collections":[],"changesAccess":false,"systems":["debian","ubuntu"],"warnings":[],"variables":[{"name":"disk_warn_percent","type":"integer","default":80,"required":false,"description":{"en":"Use of a disk, in percent, from which it is a warning.","pt-BR":"Uso de um disco, em porcentagem, a partir do qual ele é um aviso."},"rule":{"en":"From 1 to 100.","pt-BR":"De 1 a 100."}},{"name":"certificate_paths","type":"texts","default":[],"required":false,"description":{"en":"Certificates whose validity to check.","pt-BR":"Certificados cuja validade conferir."},"rule":{"en":"Full paths, starting with a slash.","pt-BR":"Caminhos completos, começando com barra."}}],"secrets":[]}, tasks: ansibleTasks([["Check the servers",["Require Debian or Ubuntu","Read the disks above the limit","Look for a pending restart","Read the services that failed","Read the certificates","Show the report","Show the certificates"]]]) },
] as AnsibleTemplate[];

const galaxyOf = (sample: AnsibleSample) => sample.galaxy ?? ansibleGalaxy();
/** What a template would write, from the values that were given. */
function ansibleTemplatePlan(sample: AnsibleSample, id: string, options: Record<string, string | true>): Record<string, unknown> {
  const template = ansibleTemplates().find((entry) => entry.id === id)!;
  const env = sample.projects.find((entry) => entry.detail.name === options.project)?.environments.find((entry) => entry.name === options.env);
  const wanted = String(options.hosts ?? "web");
  const hosts = (env?.hosts ?? []).filter((host) => wanted === "all" || host.name === wanted || host.groups.includes(wanted)).map((host) => host.name);
  const file = String(options.file ?? `playbooks/${id}.yml`);
  const lines = [`- name: ${template.tasks[0]?.play}`, `  hosts: ${wanted}`, "  vars:", ...ansibleItems(options.var).map((entry) => `    ${entry.replace("=", ": ")}`)];
  const collections = template.collections.map((entry) => {
    const found = galaxyOf(sample).find((item) => item.name === entry.name);
    return { ...entry, requested: found?.requested ?? false, requestedVersion: found?.requestedVersion ?? null, added: !found?.requested, installed: found?.version ?? null, missing: !found?.version };
  });
  return {
    project: options.project, environment: options.env, template: id, target: { name: wanted, kind: "group", hosts }, file, files: [{ ...ansibleAdded(file, lines, "create"), content: lines.join("\n") }], collections,
    install: collections.some((entry) => entry.missing) ? `setupvibe server ansible galaxy install --project ${options.project}` : null,
    secrets: template.secrets.map((secret) => ({ ...secret, state: "missing", command: `setupvibe server ansible secret set ${secret.name} --project ${options.project} --env ${options.env}` })),
    warnings: template.warnings, digest: "digest-1",
  };
}

const ansibleItems = (value: unknown) => (typeof value === "string" && value !== "" ? value.split("\n") : []);
/** The machines of an environment a limit reaches, among the ones of a playbook. */
function ansibleReached(sample: AnsibleSample, options: Record<string, string | true>, among?: string[]): string[] {
  const env = sample.projects.find((entry) => entry.detail.name === options.project)?.environments.find((entry) => entry.name === options.env);
  const wanted = String(options.limit ?? "all").split(",");
  return (env?.hosts ?? []).filter((host) => (!among || among.includes(host.name) || options.env !== "producao") && (wanted.includes("all") || wanted.includes(host.name) || host.groups.some((group) => wanted.includes(group)))).map((host) => host.name);
}
/** The plan of a playbook or of a single command, as the service writes it. */
function ansibleRunPlan(sample: AnsibleSample, key: string, args: string[], options: Record<string, string | true>): Record<string, unknown> {
  if (key === "adhoc") {
    const hosts = ansibleReached(sample, { ...options, limit: args[0] ?? "all" });
    return { project: options.project, environment: options.env, target: args[0], module: options.module ?? "command", args: options.args ?? null, hosts, hostCount: hosts.length, timeoutSeconds: Number(options.timeout ?? 3600), warnings: [], actor: "luiz" };
  }
  const source = key === "playbook retry" ? sample.runs?.find((run) => run.id === args[0]) : undefined;
  const file = source?.target ?? args[0] ?? "";
  const playbook = sample.projects.find((entry) => entry.detail.name === (source?.project ?? options.project))?.playbooks?.find((entry) => entry.file === file);
  const failed = Object.entries(source?.hosts ?? {}).filter(([, host]) => host.failed + host.unreachable > 0).map(([name]) => name);
  const hosts = source ? failed : ansibleReached(sample, options, playbook?.hosts);
  const vars = Object.fromEntries(ansibleItems(options.var).map((entry) => [entry.slice(0, entry.indexOf("=")), entry.slice(entry.indexOf("=") + 1)]));
  return { project: source?.project ?? options.project, environment: source?.environment ?? options.env, kind: source?.kind ?? (key === "playbook simulate" ? "simulate" : "run"), file, hosts, hostCount: hosts.length, tasks: playbook?.tasks ?? [], tags: [], selectedTags: ansibleItems(options.tag), skipTags: ansibleItems(options["skip-tag"]), vars, limit: source ? failed.join(",") : (options.limit ?? null), startAt: options["start-at"] ?? null, timeoutSeconds: Number(options.timeout ?? 3600), checkModeDisabled: [], warnings: [], parentRunId: source?.id ?? null, playbookChanged: false, droppedHosts: [], actor: "luiz" };
}
const ANSIBLE_STARTS = new Set(["playbook run", "playbook simulate", "playbook retry", "adhoc"]);
/** True for a command that leaves a run in the history. */
export const ansibleStarts = (command: readonly string[]) => command[0] === "ansible" && ANSIBLE_STARTS.has(command.slice(1).join(" "));
/** Puts the run of a confirmed command in the history: finished, or held at `holdAt`. */
export function ansibleStart(sample: AnsibleSample, command: string[], args: string[] = [], options: Record<string, string | true> = {}): AnsibleRun {
  const key = command.slice(1).join(" ");
  const plan = ansibleRunPlan(sample, key, args, options) as any;
  const adhoc = key === "adhoc";
  const runs = (sample.runs ??= []);
  const full = ansibleRun({
    id: ansibleRunId(90 - runs.length), kind: adhoc ? "adhoc" : plan.kind, target: adhoc ? plan.module : plan.file, environment: plan.environment, startedAt: new Date().toISOString(), hosts: plan.hosts,
    tasks: adhoc ? [plan.module] : plan.tasks.map((task: AnsibleTask) => task.name), parentRunId: plan.parentRunId ?? null, options: adhoc ? { pattern: plan.target, args: plan.args } : { limit: plan.limit, tags: plan.selectedTags, skipTags: plan.skipTags, vars: plan.vars },
  });
  const run = sample.holdAt === undefined ? full : ansibleCut(full, sample.holdAt);
  runs.unshift(run);
  return run;
}

export const ANSIBLE_ROUTE = /^(?:\/api\/v1)?\/ansible\/projects(?:\/([^/]+)(?:\/(.+))?)?$/;
type AnsibleAnswer = { status: number; data?: unknown; code?: string; message?: string; details?: Record<string, unknown> };
const ansibleRefused = ({ status, code, message, details }: AnsibleRefusal): AnsibleAnswer => ({ status, code, message: message ?? code, details });
const ANSIBLE_MISSING: AnsibleRefusal = { status: 503, code: "ansible_missing", message: "Ansible is not installed: the program ansible-inventory was not found.", details: { program: "ansible-inventory", install: ANSIBLE_INSTALL } };

/** Difference of a file where these lines come in. */
const ansibleAdded = (path: string, lines: string[], action: AnsibleFileChange["action"] = "update"): AnsibleFileChange => ({ path, action, diff: [`@@ -4,${action === "create" ? 0 : 1} +4,${lines.length + (action === "create" ? 0 : 1)} @@`, ...(action === "create" ? [] : ["       hosts:"]), ...lines.map((line) => `+${line}`), ""].join("\n") });
const ansibleRemoved = (path: string, lines: string[]): AnsibleFileChange => ({ path, action: "update", diff: [`@@ -4,${lines.length + 1} +4,1 @@`, "       hosts:", ...lines.map((line) => `-${line}`), ""].join("\n") });
const ansibleScopeFolder = (options: Record<string, unknown>) => (options.host ? `host_vars/${options.host}` : `group_vars/${options.group ?? "all"}`);
const ansibleSecretFiles = (env: string, options: Record<string, unknown>, name: string): AnsibleFileChange[] => {
  const folder = `inventory/${env}/${ansibleScopeFolder(options)}`;
  if (name.startsWith("ansible_")) return [{ ...ansibleAdded(`${folder}/vault.yml`, [`${name}: (secret)`]), encrypted: true }];
  return [{ ...ansibleAdded(`${folder}/vault.yml`, [`vault_${name}: (secret)`]), encrypted: true }, { ...ansibleAdded(`${folder}/vars.yml`, [`${name}: "{{ vault_${name} }}"`]), encrypted: false }];
};

/** A route of Ansible, as the service answers it; undefined for an address that is not of it. */
export function ansibleRoute(sample: AnsibleSample, method: string, path: string, query: URLSearchParams, body: any): AnsibleAnswer | undefined {
  const ok = (data: unknown, status = 200): AnsibleAnswer => ({ status, data });
  const asked = /^(?:\/api\/v1)?\/ansible\/runs\/([^/]+)$/.exec(path);
  if (asked) {
    const failure = sample.fails?.run ?? sample.fails?.all;
    if (failure) return ansibleRefused(failure);
    const run = sample.runs?.find((entry) => entry.id === decodeURIComponent(asked[1]!));
    return run ? ok({ run }) : ansibleRefused({ status: 404, code: "not_found", message: "No Ansible execution with this id." });
  }
  const match = ANSIBLE_ROUTE.exec(path);
  if (!match) return undefined;
  const [, rawName, resource = "project"] = match;
  if (method === "GET") {
    const failure = sample.fails?.[rawName === undefined ? "projects" : resource] ?? sample.fails?.all;
    if (failure) return ansibleRefused(failure);
  }
  if (rawName === undefined) return ok({ projects: sample.projects.map(({ detail }) => ({ ...detail, environments: detail.environments.map((env) => env.name) })) });
  const name = decodeURIComponent(rawName);
  const project = sample.projects.find((entry) => entry.detail.name === name);
  if (!project) return ansibleRefused({ status: 404, code: "not_found", message: `No Ansible project "${name}".` });
  if (resource === "project") return ok({ project: project.detail });
  if (!project.detail.exists && resource !== "doctor") return ansibleRefused({ status: 404, code: "not_found", message: `The folder of ${name} is gone.`, details: { reason: "folder-gone", path: project.detail.path } });
  if (method !== "GET") {
    const refusal = sample.refuse?.(method, path, body);
    if (refusal) return ansibleRefused(refusal);
    const [kind, rawTarget, action] = resource.split("/");
    const target = decodeURIComponent(rawTarget ?? "");
    if (kind === "secrets") {
      const files = ansibleSecretFiles(body.env, body, target);
      return ok({ ...(body.dry_run ? { dryRun: true } : { changed: true, warning: null }), project: name, environment: body.env, name: target, description: `Save ${target}`, digest: "digest-1", files, notes: [] });
    }
    const encryptedFiles = project.environments.find((env) => env.name === target)?.key.encryptedFiles ?? 0;
    if (action === "export") return ok({ ...(body.dry_run ? { dryRun: true } : { exportedAt: "2026-12-28T12:00:00.000Z" }), project: name, environment: target, path: body.path }, body.dry_run ? 200 : 201);
    return ok({ ...(body.dry_run ? { dryRun: true } : {}), project: name, environment: target, changed: true, encryptedFiles, ...(action === "import" ? { from: { project: name, environment: target }, notes: [] } : {}) });
  }
  if (resource === "secrets/scan") return ok({ project: name, findings: project.findings, warnings: [] });
  if (resource === "keys") return ok({ project: name, keys: project.environments.map((env) => env.key) });
  if (resource === "doctor") return ok({ project: name, checks: sample.installed ? project.checks : [{ id: "ansible", status: "fail", message: "Ansible is not installed.", solution: `Install it with: ${ANSIBLE_INSTALL}` }, ...project.checks.slice(1)] });
  if (resource === "templates") return ok({ templates: ansibleTemplates().map(({ variables: _variables, secrets: _secrets, tasks: _tasks, ...template }) => template) });
  if (resource === "template") {
    const template = ansibleTemplates().find((entry) => entry.id === query.get("template"));
    return template ? ok({ template }) : ansibleRefused({ status: 404, code: "not_found", message: "There is no template with this name." });
  }
  if (["galaxy", "modules", "module"].includes(resource)) {
    if (!sample.installed) return ansibleRefused(ANSIBLE_MISSING);
    if (resource === "galaxy") return ok({ project: name, roles: galaxyOf(sample).filter((item) => item.kind === "role"), collections: galaxyOf(sample).filter((item) => item.kind === "collection"), warnings: [] });
    const known = sample.modules ?? ansibleModules();
    if (resource === "modules") {
      const loading = (sample.modulesLoading ?? 0) > 0;
      if (loading) sample.modulesLoading! -= 1;
      const words = (query.get("search") ?? "").toLowerCase().split(/\s+/).filter(Boolean);
      const found = known.filter((entry) => (!loading || entry.collection === "ansible.builtin") && words.every((word) => `${entry.name} ${entry.summary}`.toLowerCase().includes(word)));
      const [page, perPage] = [Number(query.get("page") ?? 1), Number(query.get("limit") ?? 50)];
      return ok({ project: name, items: found.slice((page - 1) * perPage, page * perPage), total: found.length, page, perPage, loading, collections: { read: loading ? 1 : 4, total: 4 }, warnings: [] });
    }
    const wanted = query.get("module") ?? "";
    const entry = known.find((item) => item.name === wanted);
    if (entry) return ok(ansibleModule(entry, name));
    const collection = wanted.split(".").slice(0, 2).join(".");
    const missing = !known.some((item) => item.collection === collection);
    return ansibleRefused({ status: 404, code: "not_found", message: missing ? `The collection ${collection} is not installed.` : `The module ${wanted} was not found.`, details: { module: wanted, collection, requested: galaxyOf(sample).some((item) => item.name === collection), reason: missing ? "collection" : "module" } });
  }
  if (resource === "playbooks") return ok({ project: name, playbooks: (project.playbooks ?? []).map(({ file, plays, error }) => ({ file, plays, error })) });
  if (resource === "runs") {
    const wanted = (sample.runs ?? []).filter((run) => run.project === name && (!query.get("status") || run.status === query.get("status")));
    return ok({ runs: wanted.slice(0, Number(query.get("limit") ?? 50)).map(({ events: _events, ...run }) => run) });
  }
  const env = project.environments.find((entry) => entry.name === query.get("env")) ?? project.environments[0];
  if (!env) return ansibleRefused({ status: 404, code: "not_found" });
  const base = { project: name, environment: env.name, key: env.key.state };
  if (resource === "secrets") return ok({ ...base, secrets: env.secrets });
  if (!sample.installed) return ansibleRefused(ANSIBLE_MISSING);
  if (resource === "inventory") return ok({ ...base, complete: true, groups: env.groups, hosts: env.hosts.map(({ variables: _variables, ...host }) => host), secrets: env.secrets.map(({ name: secret, file, kind }) => ({ name: secret, file, kind })), sources: [{ path: `inventory/${env.name}/hosts.yml`, format: "yaml" }], warnings: env.warnings ?? [] });
  if (resource === "playbook") {
    const playbook = project.playbooks?.find((entry) => entry.file === query.get("file"));
    if (!playbook) return ansibleRefused({ status: 404, code: "not_found", message: `Playbook "${query.get("file")}" was not found in ${name}.` });
    if (playbook.error) return ansibleRefused({ status: 409, code: "config", message: `Could not list hosts for ${playbook.file}: ${playbook.error}` });
    const { file, tasks, warnings = [] } = playbook;
    return ok({ project: name, environment: env.name, file, tasks, warnings, hosts: ansibleReached(sample, { project: name, env: env.name }, playbook.hosts), tags: [...new Set(tasks.flatMap((task) => task.tags))].sort() });
  }
  if (resource === "host") {
    const host = env.hosts.find((entry) => entry.name === query.get("host"));
    return host ? ok({ ...base, host }) : ansibleRefused({ status: 404, code: "not_found" });
  }
  return undefined;
}

/** The data of the plan of an Ansible command, or that it has no preview. */
export function ansiblePlan(sample: AnsibleSample, command: string[], args: string[] = [], options: Record<string, string | true> = {}): { data?: Record<string, unknown>; preview: boolean } {
  const key = command.slice(1).join(" ");
  const env = String(options.env ?? "producao");
  const project = sample.projects.find((entry) => entry.detail.name === options.project);
  const keyRow = project?.environments.find((entry) => entry.name === env)?.key;
  const hosts = `inventory/${env}/hosts.yml`;
  const name = args[0] ?? "";
  const text = (value: unknown) => String(value ?? "");
  const edit = (files: AnsibleFileChange[], more: Record<string, unknown> = {}) => ({ preview: true, data: { dryRun: true, project: text(options.project), environment: env, description: `${key} ${name}`, digest: "digest-1", files, notes: [], ...more } });
  const steps = (data: Record<string, unknown>) => ({ preview: true, data: { dryRun: true, ...data } });
  const variable = `inventory/${env}/${ansibleScopeFolder(options)}.yml`;
  const notes = keyRow?.exportedAt ? [] : ["The encrypted files only open with this key, which was never exported."];
  if (ansibleStarts(command)) return { preview: true, data: { dryRun: true, plan: ansibleRunPlan(sample, key, args, options) } };
  switch (key) {
    case "project add": return steps({ project: { name: options.name ?? name.split("/").at(-1), path: name }, moved: sample.projects.find((entry) => entry.detail.name === options.name && !entry.detail.exists)?.detail.path ?? null, steps: [{ id: "ansible-project-add", description: "Register" }] });
    case "project init": return steps({ name: options.name ?? name.split("/").at(-1), path: name, environments: text(options.env).split("\n"), files: [{ path: "ansible.cfg", action: "create", content: "[defaults]\ninventory = inventory\n" }, ...text(options.env).split("\n").map((entry) => ({ path: `inventory/${entry}/hosts.yml`, action: "create", content: "all:\n  hosts: {}\n" }))] });
    case "project remove": return steps({ name, keysKept: (sample.projects.find((entry) => entry.detail.name === name)?.environments ?? []).filter((entry) => entry.key.stored).map((entry) => entry.name), steps: [] });
    case "host add": return edit([ansibleAdded(hosts, [`        ${name}:`, ...(options.address ? [`          ansible_host: ${options.address}`] : [])])]);
    case "host set": return edit([ansibleAdded(hosts, Object.entries({ ansible_host: options.address, ansible_user: options.user, ansible_port: options.port }).flatMap(([field, value]) => (value ? [`          ${field}: ${value}`] : [])))]);
    case "host remove": return edit([ansibleRemoved(hosts, [`        ${name}:`])], { notes: [`inventory/${env}/host_vars/${name}.yml stays: delete it if nothing else uses it.`] });
    case "group add": return edit([ansibleAdded(hosts, [`    ${name}:`])]);
    case "group remove": return edit([ansibleRemoved(hosts, [`    ${name}:`])]);
    case "var set": return edit([ansibleAdded(variable, [`${name}: ${args[1]}`])]);
    case "var remove": return edit([ansibleRemoved(variable, [`${name}: /srv/app`])]);
    case "secret generate": {
      const secret = options.as ? (options.as === "ssh" ? "ansible_password" : "ansible_become_password") : name;
      return edit(ansibleSecretFiles(env, options, secret), { name: secret, length: Number(options.length ?? 32) });
    }
    case "secret protect": return edit([{ ...ansibleAdded(`inventory/${env}/group_vars/all/vault.yml`, [`vault_${name}: (secret)`]), encrypted: true }, { path: text(options.file), action: "update", diff: `@@ -6,1 +6,1 @@\n-${name}: (secret)\n+${name}: "{{ vault_${name} }}"\n` }], { name });
    case "secret remove": return edit([ansibleRemoved(`inventory/${env}/${ansibleScopeFolder(options)}/vault.yml`, [`vault_${name}: (secret)`])], { name, usedIn: [] });
    case "key generate": return steps({ project: options.project, environment: env, steps: [{ id: "ansible-key-generate", description: `Create a random key for ${env}` }] });
    case "key rotate": return steps({ project: options.project, environment: env, files: [`inventory/${env}/group_vars/all/vault.yml`, `inventory/${env}/group_vars/web/vault.yml`], skipped: [], resumes: keyRow?.rotationPending ?? false, notes });
    case "key remove": return steps({ project: options.project, environment: env, encryptedFiles: keyRow?.encryptedFiles ?? 0, exportedAt: keyRow?.exportedAt ?? null, notes });
    case "galaxy install":
    case "galaxy upgrade": {
      const items = galaxyOf(sample).filter((item) => item.requested && (key === "galaxy upgrade" || item.missing)).map((item) => ({ kind: item.kind, name: item.name, version: item.requestedVersion, source: item.origin.kind, address: item.origin.address, folder: item.folder, file: "requirements.yml", action: item.missing ? "install" : "upgrade", installed: item.version, note: null }));
      return steps({ project: options.project, action: key.split(" ")[1], items, unchanged: items.length === 0, digest: "digest-1" });
    }
    case "galaxy remove": {
      const item = galaxyOf(sample).find((entry) => entry.name === name && entry.kind === options.kind)!;
      return steps({ project: options.project, kind: item.kind, name, version: item.version, folder: item.folder, paths: [item.path], digest: "digest-1" });
    }
    case "lint fix": {
      const left = ansibleLintLeft();
      const clean = (sample.lint ?? ansibleLint()).totals.fixable === 0;
      return steps({ project: options.project, profile: ansibleLint().profile, rules: options.rule ? ansibleItems(options.rule) : null, changes: clean ? [] : [{ path: "site.yml", action: "update", diff: "@@ -10,2 +10,2 @@\n   - name: Reiniciar\n-    become: yes\n+    become: true\n" }], unchanged: clean, digest: "digest-1", leftOut: [{ file: "inventory/producao/group_vars/web/vault.yml", reason: "encrypted" }], remaining: left, warnings: [] });
    }
    case "template apply": return steps(ansibleTemplatePlan(sample, name, options));
    default: return { preview: false };
  }
}

/** Result of the test of the connection: `db-01` did not answer and `web-02` refused the login. */
export const ansiblePing = (sample: AnsibleSample = ansibleSample(), options: Record<string, string | true> = {}) => {
  const env = sample.projects.find((entry) => entry.detail.name === (options.project ?? "infra"))?.environments.find((entry) => entry.name === (options.env ?? "producao"));
  const down: Record<string, Partial<AnsibleHostCheck>> = {
    "db-01": { status: "down", reason: "unreachable", message: "ssh: connect to host 10.0.0.21 port 22: Connection timed out", solution: "The machine did not answer: check that it is on, the address and the port." },
    "web-02": { status: "refused", reason: "access", message: "Permission denied (publickey).", solution: "The machine did not accept the login: check the user and the SSH key." },
  };
  const wanted = (env?.hosts ?? []).filter((host) => options.limit === undefined || host.name === options.limit || host.groups.includes(String(options.limit)));
  const hosts = wanted.map((host): AnsibleHostCheck => ({ host: host.name, status: "reached", reason: null, durationMs: 840, message: null, solution: null, ...down[host.name] }));
  const failed = hosts.filter((host) => host.status !== "reached").length;
  return { project: String(options.project ?? "infra"), environment: env?.name ?? "producao", limit: options.limit ?? null, reached: hosts.length - failed, failed, hosts, warnings: [] };
};
export const ansibleFacts = (host = "web-01"): AnsibleHostFacts => ({
  host, hostname: host, system: "Debian", version: "13", kernel: "6.12.74-amd64", architecture: "x86_64", processor: "AMD EPYC 7543", cores: 4, memoryBytes: 8_589_934_592, memoryFreeBytes: 3_221_225_472,
  disks: [{ mount: "/", device: "/dev/vda1", type: "ext4", sizeBytes: 107_374_182_400, freeBytes: 64_424_509_440 }], addresses: ["10.0.0.11"], python: "3.13.5",
});
/** How the run of an Ansible command ends. */
export function ansibleOutcome(sample: AnsibleSample, command: string[], args: string[] = [], options: Record<string, string | true> = {}): { status: "succeeded" | "failed"; exit_code: number; result: CliEnvelope } {
  const key = command.slice(1).join(" ");
  if (key === "ping") {
    const data = ansiblePing(sample, options);
    return { status: data.failed ? "failed" : "succeeded", exit_code: data.failed ? 5 : 0, result: { ok: !data.failed, data } };
  }
  if (key === "facts") return { status: "succeeded", exit_code: 0, result: { ok: true, data: { project: options.project, environment: options.env, facts: ansibleFacts(args[0]), warnings: [] } } };
  if (key === "lint run") {
    if (sample.lintInstalled === false) return { status: "failed", exit_code: 6, result: { ok: false, error: { code: 6, message: `ansible-lint is not installed. Install it with: ${LINT_INSTALL}`, details: { program: "ansible-lint", install: LINT_INSTALL } } } as CliEnvelope };
    return { status: "succeeded", exit_code: 0, result: { ok: true, data: (sample.lint ?? ansibleLint()) as unknown as CliEnvelope["data"] } };
  }
  if (key === "galaxy install" || key === "galaxy upgrade") {
    const { data = {} } = ansiblePlan(sample, command, args, options);
    const items = data.items as Array<{ kind: "role" | "collection"; name: string; version: string | null }>;
    if (sample.galaxyOffline) return { status: "failed", exit_code: 5, result: { ok: false, data: { ...data, ok: false, added: [], missing: items, failure: { reason: "offline", message: "Galaxy could not be reached: check the network of this machine." }, changed: false } } };
    sample.galaxy = galaxyOf(sample).map((item) => (items.some((entry) => entry.name === item.name) ? { ...item, version: item.version ?? item.requestedVersion, path: item.path ?? `${item.folder}/${item.name.replace(".", "/")}`, missing: false } : item));
    return { status: "succeeded", exit_code: 0, result: { ok: true, data: { ...data, ok: true, added: items, missing: [], failure: null, changed: true } } };
  }
  if (key === "template apply") {
    const plan = ansibleTemplatePlan(sample, args[0]!, options) as any;
    const tasks = ansibleTemplates().find((entry) => entry.id === args[0])!.tasks;
    sample.projects.find((entry) => entry.detail.name === options.project)?.playbooks?.push({ file: plan.file, plays: [{ name: tasks[0]!.play, hosts: plan.target.name }], error: null, hosts: plan.target.hosts, tasks: tasks.map((task) => ansibleTask(task.play, task.name)) });
  }
  if (key === "playbook syntax") {
    const broken = sample.projects.find((entry) => entry.detail.name === options.project)?.playbooks?.find((entry) => entry.file === args[0])?.error;
    const data = { project: options.project, file: args[0], valid: !broken, line: broken ? 4 : null, column: broken ? 9 : null, cause: broken ?? null };
    return { status: broken ? "failed" : "succeeded", exit_code: broken ? 3 : 0, result: { ok: !broken, data } };
  }
  if (ansibleStarts(command)) {
    const { id, status, hosts } = ansibleStart(sample, command, args, options);
    const done = status === "succeeded" || status === "running";
    return { status: done ? "succeeded" : "failed", exit_code: done ? 0 : 5, result: { ok: done, data: { id, status, hosts } } };
  }
  const { data = {} } = ansiblePlan(sample, command, args, options);
  if (key === "galaxy remove") sample.galaxy = galaxyOf(sample).filter((item) => !(item.name === args[0] && item.kind === options.kind));
  const { dryRun: _dryRun, ...rest } = data;
  return { status: "succeeded", exit_code: 0, result: { ok: true, data: { ...rest, changed: true, warning: null, ...(key === "key rotate" ? { rotated: true, backup: "~/.setupvibe/ansible/backups/infra-producao" } : {}) } } };
}
