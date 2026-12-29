/**
 * Fake data of the simple Proxmox screens (spec 0121), close to the real
 * server of the owner (one node, 12 cores, 31 GB, a 100 GB root disk, two
 * storages, seven VMs with one on) with invented names. Used by the stories
 * and by the mockup server; nothing here reaches the network.
 */
import type { SimpleGuest, SimpleNode, SimpleServer } from "./model.ts";

const GB = 1024 ** 3;

const node = (name: string, extra: Partial<SimpleNode> = {}): SimpleNode => ({
  name,
  online: true,
  cores: 12,
  cpu: 0.07,
  memUsedBytes: 6.4 * GB,
  memTotalBytes: 31 * GB,
  diskUsedBytes: 18.2 * GB,
  diskTotalBytes: 100 * GB,
  ...extra,
});

const vm = (server: string, nodeName: string, vmid: number, name: string, extra: Partial<SimpleGuest> = {}): SimpleGuest => ({
  vmid,
  name,
  kind: "vm",
  status: "stopped",
  node: nodeName,
  server,
  cores: 2,
  memTotalBytes: 4 * GB,
  diskTotalBytes: 32 * GB,
  addresses: [],
  ...extra,
});

/** The seven VMs of the one-node server: only the one where SetupVibe runs is on. */
export function oficinaGuests(): SimpleGuest[] {
  const at = (vmid: number, name: string, extra: Partial<SimpleGuest> = {}) => vm("pve-oficina", "oficina", vmid, name, extra);
  return [
    at(100, "srv-painel", {
      status: "running",
      thisMachine: true,
      mac: "BC:24:11:5A:3E:07",
      cores: 4,
      cpu: 0.12,
      memUsedBytes: 3.1 * GB,
      memTotalBytes: 8 * GB,
      diskUsedBytes: 21.4 * GB,
      diskTotalBytes: 64 * GB,
      addresses: ["192.168.10.40", "100.94.12.7"],
      uptimeSeconds: 3 * 86400 + 4 * 3600,
      os: "Ubuntu 24.04",
    }),
    at(101, "loja-web", { cores: 2, memTotalBytes: 4 * GB, diskTotalBytes: 40 * GB, os: "Debian 13" }),
    at(102, "banco-dados", { cores: 4, memTotalBytes: 8 * GB, diskTotalBytes: 80 * GB, os: "Debian 13" }),
    at(103, "testes-ubuntu", { os: "Ubuntu 24.04" }),
    at(104, "win-11-estudo", { cores: 4, memTotalBytes: 8 * GB, diskTotalBytes: 64 * GB, os: "Windows 11" }),
    at(105, "n8n-automacoes", { os: "Debian 13" }),
    at(106, "modelo-debian", { cores: 1, memTotalBytes: 2 * GB, diskTotalBytes: 16 * GB, os: "Debian 13" }),
  ];
}

const storage = [
  { name: "local", type: "dir", usedBytes: 18.2 * GB, totalBytes: 100 * GB, content: ["ISO", "backups", "modelos"] },
  { name: "local-lvm", type: "lvmthin", usedBytes: 142 * GB, totalBytes: 812 * GB, content: ["discos de VM", "containers"] },
];

const base = {
  version: "9.1.2",
  testedAt: "2026-12-29T13:42:00.000Z",
  canCreate: true,
  tls: { verify: false, validCertificate: true },
  storage,
};

/** The real case: one node, seven VMs, one on, certificate check off with a valid certificate. */
export function oficina(extra: Partial<SimpleServer> = {}): SimpleServer {
  return { ...base, name: "pve-oficina", url: "https://192.168.10.5:8006", state: "connected", nodes: [node("oficina")], guests: oficinaGuests(), ...extra };
}

/** Signs in, but the token has no permission: nothing is listed and nothing may be created. */
export function semPermissao(): SimpleServer {
  return oficina({
    state: "no-permission",
    canCreate: false,
    nodes: [],
    guests: [],
    storage: [],
    permission: { tokenId: "painel@pve!setupvibe", user: "painel@pve", userMissing: true },
  });
}

/** The token sees everything and the server is empty. */
export function semVms(): SimpleServer {
  return oficina({ guests: [], nodes: [node("oficina", { cpu: 0.01, memUsedBytes: 1.8 * GB, diskUsedBytes: 6.1 * GB })] });
}

/** The server does not answer. */
export function semResposta(name = "pve-oficina", url = "https://192.168.10.5:8006"): SimpleServer {
  return {
    ...base,
    name,
    url,
    state: "unreachable",
    testedAt: "2026-12-29T13:42:00.000Z",
    failure: { kind: "timeout", seconds: 10 },
    canCreate: false,
    nodes: [],
    guests: [],
    storage: [],
  };
}

/** A cluster of three nodes, with VMs and containers on. */
export function galpao(): SimpleServer {
  const server = "pve-galpao";
  return {
    ...base,
    name: server,
    url: "https://10.20.0.10:8006",
    state: "connected",
    tls: { verify: true, validCertificate: true },
    nodes: [
      node("galpao-1", { cpu: 0.34, memUsedBytes: 41 * GB, memTotalBytes: 64 * GB, diskUsedBytes: 120 * GB, diskTotalBytes: 240 * GB, cores: 16 }),
      node("galpao-2", { cpu: 0.18, memUsedBytes: 22 * GB, memTotalBytes: 64 * GB, diskUsedBytes: 98 * GB, diskTotalBytes: 240 * GB, cores: 16 }),
      node("galpao-3", { online: false, cpu: 0, memUsedBytes: 0, memTotalBytes: 64 * GB, diskUsedBytes: 0, diskTotalBytes: 240 * GB, cores: 16 }),
    ],
    guests: [
      vm(server, "galpao-1", 201, "loja-web", { status: "running", cores: 4, cpu: 0.21, memUsedBytes: 5.2 * GB, memTotalBytes: 8 * GB, diskUsedBytes: 22 * GB, diskTotalBytes: 40 * GB, addresses: ["10.20.0.41"], uptimeSeconds: 12 * 86400 + 6 * 3600, os: "Debian 13" }),
      vm(server, "galpao-1", 202, "erp-interno", { status: "running", cores: 4, cpu: 0.46, memUsedBytes: 11.3 * GB, memTotalBytes: 16 * GB, diskUsedBytes: 61 * GB, diskTotalBytes: 120 * GB, addresses: ["10.20.0.42"], uptimeSeconds: 40 * 86400 }),
      vm(server, "galpao-2", 203, "relatorios", { status: "paused", cores: 2 }),
      { ...vm(server, "galpao-2", 204, "dns-interno", { status: "running", cpu: 0.02, memUsedBytes: 0.2 * GB, memTotalBytes: 0.5 * GB, diskUsedBytes: 1.1 * GB, diskTotalBytes: 8 * GB, addresses: ["10.20.0.2"], uptimeSeconds: 40 * 86400 }), kind: "ct" as const },
      { ...vm(server, "galpao-2", 205, "proxy-reverso", { status: "running", cpu: 0.05, memUsedBytes: 0.4 * GB, memTotalBytes: 1 * GB, diskUsedBytes: 2.3 * GB, diskTotalBytes: 8 * GB, addresses: ["10.20.0.3"], uptimeSeconds: 40 * 86400 }), kind: "ct" as const },
      vm(server, "galpao-3", 206, "copias-noite", {}),
    ],
  };
}

/** Three servers: the one-node server, a cluster and one that does not answer. */
export function varios(): SimpleServer[] {
  return [oficina(), galpao(), semResposta("pve-antigo", "https://10.20.0.90:8006")];
}

/** Fake content of the groups of the server page. */
export const oficinaParts = {
  pools: [
    { name: "producao", members: 3 },
    { name: "estudos", members: 2 },
  ],
  disks: [
    { device: "/dev/nvme0n1", model: "NVMe 1 TB", size: 954 * GB, health: "ok" as const, use: "lvm" as const },
    { device: "/dev/sda", model: "SATA 2 TB", size: 1863 * GB, health: "ok" as const, use: "free" as const },
  ],
  images: [
    { name: "ubuntu-24.04.3-live-server-amd64.iso", size: 3.1 * GB },
    { name: "debian-13.2.0-amd64-netinst.iso", size: 0.75 * GB },
    { name: "Win11_25H2_PtBr_x64.iso", size: 7.4 * GB },
  ],
  backups: [
    { guest: "srv-painel", vmid: 100, at: "2026-12-29T03:00:00.000Z", size: 9.8 * GB },
    { guest: "banco-dados", vmid: 102, at: "2026-12-29T03:12:00.000Z", size: 14.2 * GB },
    { guest: "loja-web", vmid: 101, at: "2026-12-28T03:00:00.000Z", size: 6.1 * GB },
  ],
  jobs: [{ id: "backup-noite", time: "03:00", target: "local", all: true }],
  network: [
    { name: "vmbr0", kind: "bridge" as const, address: "192.168.10.5/24", active: true },
    { name: "enp3s0", kind: "card" as const, address: "", active: true },
    { name: "enp4s0", kind: "card" as const, address: "", active: false },
  ],
  firewall: { enabled: false, rules: 0 },
  access: { users: 2, tokens: 1 },
  cluster: null as null | { name: string; nodes: number },
  cloudinit: [{ name: "usuario-padrao.yaml" }, { name: "rede-fixa.yaml" }],
};
export type ServerParts = typeof oficinaParts;
