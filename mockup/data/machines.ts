/**
 * Seeded mockup data for all 14 managed SSH machines routes (spec 0118, T058, T059).
 * Uses only fictitious staycloud / RFC 5737 addresses and zero network calls.
 */
import type {
  MachineImportPreviewData,
  MachineInstallPlanData,
  MachineInventoryPlanData,
  MachineRebootPlanData,
  MachineRemoteInitPlanData,
  MachineRunsData,
  MachineTrustPlanData,
  MachineUpdatePlanData,
  ManagedLocalKeysData,
  ManagedMachinesListData,
} from "../../web/src/lib/types.ts";
import {
  buildWorld,
  DEFAULT_SEED,
  normalizeVariant,
  type MockupDataContext,
  type MockupWorldData,
} from "../lib/world.ts";

function sampleMachines(): ManagedMachinesListData {
  return {
    machines: [
      {
        name: "web-1",
        address: "203.0.113.10",
        user: "deploy",
        port: 22,
        keyPath: "/home/ops/.ssh/id_ed25519",
        sshAlias: "web-1",
        tags: ["prod", "staycloud"],
        hostFingerprint: "SHA256:staycloudWeb1Fingerprint0123456789abcdef",
        previousAddress: null,
        lastState: {
          machine: "web-1",
          status: "up",
          reason: null,
          message: null,
          hint: null,
          checkedAt: "2026-12-29T10:00:00.000Z",
          system: { id: "debian", version: "12", name: "Debian GNU/Linux 12 (bookworm)", codename: "bookworm" },
          kernel: "6.1.0-28-amd64",
          uptimeSeconds: 172800,
          cpu: { cores: 4, load: [0.35, 0.42, 0.38] },
          memory: { totalKb: 8_388_608, availableKb: 5_242_880 },
          disk: { totalKb: 83_886_080, usedKb: 25_165_824, availableKb: 58_720_256 },
          updates: 3,
          docker: { installed: true, version: "Docker version 27.3.1" },
          swarm: "active",
          tailscale: {
            installed: true,
            state: "Running",
            nodeId: "node-web-1",
            version: "1.104.6",
            ips: ["100.64.0.10"],
            dnsName: "web-1.staycloud.ts.net",
            tailnet: "staycloud.ts.net",
          },
          missing: {},
        },
        lastCheckedAt: "2026-12-29T10:00:00.000Z",
        createdAt: "2026-12-28T08:00:00.000Z",
        updatedAt: "2026-12-29T10:00:00.000Z",
        origins: [
          { machine: "web-1", kind: "manual", ref: "manual", importedAt: "2026-12-28T08:00:00.000Z" },
          { machine: "web-1", kind: "swarm", ref: "node-sw-1", importedAt: "2026-12-28T09:00:00.000Z" },
          { machine: "web-1", kind: "ansible", ref: "infra/prod/web-1", importedAt: "2026-12-28T09:05:00.000Z" },
          { machine: "web-1", kind: "proxmox", ref: "staycloud/pve1/101", importedAt: "2026-12-28T09:10:00.000Z" },
          { machine: "web-1", kind: "tailscale", ref: "node-web-1", importedAt: "2026-12-28T09:15:00.000Z" },
        ],
        links: [
          { kind: "swarm", ref: "node-sw-1", nodeId: "node-sw-1", webPath: "/docker/nodes/node-sw-1" },
          { kind: "ansible", ref: "infra/prod/web-1", project: "infra", environment: "prod", host: "web-1", webPath: "/ansible/infra/prod/machines/web-1" },
          { kind: "proxmox", ref: "staycloud/pve1/101", connection: "staycloud", node: "pve1", vmid: 101, webPath: "/proxmox/staycloud/guests/101" },
          { kind: "tailscale", ref: "node-web-1", nodeId: "node-web-1", webPath: "/tailscale/network/devices/node-web-1" },
        ],
        warnings: [],
      },
      {
        name: "db-1",
        address: "198.51.100.20",
        user: "ops",
        port: 2222,
        keyPath: null,
        sshAlias: null,
        tags: ["prod"],
        hostFingerprint: null,
        previousAddress: null,
        lastState: {
          machine: "db-1",
          status: "down",
          reason: "unreachable",
          message: "Tempo esgotado após 15 s.",
          hint: "Confira endereço e porta SSH.",
          checkedAt: "2026-12-29T10:01:00.000Z",
          system: null,
          kernel: null,
          uptimeSeconds: null,
          cpu: null,
          memory: null,
          disk: null,
          updates: null,
          docker: null,
          swarm: null,
          tailscale: null,
          missing: {},
        },
        lastCheckedAt: "2026-12-29T10:01:00.000Z",
        createdAt: "2026-12-28T08:10:00.000Z",
        updatedAt: "2026-12-29T10:01:00.000Z",
        origins: [{ machine: "db-1", kind: "manual", ref: "manual", importedAt: "2026-12-28T08:10:00.000Z" }],
        links: [],
        warnings: [],
      },
    ],
  };
}

function sampleKeys(): ManagedLocalKeysData {
  return {
    keys: [
      {
        name: "id_ed25519",
        privatePath: "/home/ops/.ssh/id_ed25519",
        publicPath: "/home/ops/.ssh/id_ed25519.pub",
        type: "ed25519",
        fingerprint: "SHA256:staycloudDeployKey0123456789abcdef",
        comment: "ops@staycloud",
        hasPassphrase: false,
        inAgent: true,
        publicOnly: false,
        machines: ["web-1"],
      },
      {
        name: "readonly_pub",
        privatePath: null,
        publicPath: "/home/ops/.ssh/readonly_pub.pub",
        type: "rsa",
        fingerprint: "SHA256:staycloudReadOnlyPub0123456789abcdef",
        comment: "audit@staycloud",
        hasPassphrase: null,
        inAgent: false,
        publicOnly: true,
        machines: [],
      },
    ],
  };
}

function sampleImport(source = "ansible"): Record<string, MachineImportPreviewData> {
  return {
    [source]: {
      source: source as MachineImportPreviewData["source"],
      available: true,
      reason: null,
      warnings: [],
      candidates: [
        {
          name: "app-1",
          originalName: "app-1",
          address: "203.0.113.30",
          user: "deploy",
          port: 22,
          keyPath: null,
          sshAlias: null,
          originKind: source as MachineImportPreviewData["source"],
          originRef: "infra/prod/app-1",
          warnings: [],
          status: "new",
        },
        {
          name: "worker-1",
          originalName: "worker-1",
          address: null,
          user: "deploy",
          port: 22,
          keyPath: null,
          sshAlias: null,
          originKind: source as MachineImportPreviewData["source"],
          originRef: "infra/prod/worker-1",
          warnings: [],
          status: "no-address",
        },
      ],
    },
  };
}

function sampleTrustPlan(): MachineTrustPlanData {
  return {
    alreadyTrusted: false,
    fingerprint: "SHA256:staycloudDb1ScannedKey0123456789abcdef",
    keys: [
      {
        type: "ssh-ed25519",
        fingerprint: "SHA256:staycloudDb1ScannedKey0123456789abcdef",
        line: "198.51.100.20 ssh-ed25519 AAAA...",
      },
    ],
  };
}

function sampleInstallPlan(): MachineInstallPlanData {
  return {
    credential: { available: true, tailnet: "staycloud.ts.net", reason: null, next: null },
    machines: [
      {
        machine: "web-1",
        address: "203.0.113.10",
        action: "install",
        reason: null,
        message: "Instalar o Tailscale em web-1 e entrar na rede.",
        hint: null,
        system: { id: "debian", codename: "bookworm", name: "Debian 12" },
        method: "APT repository pkgs.tailscale.com",
        sudo: "nopasswd",
        tag: "tag:setupvibe",
        keyExpiry: "1 hour, single use",
        nodeId: null,
        steps: ["Add APT repository", "Install tailscale", "tailscale up"],
      },
    ],
    untouched: ["Nenhuma porta é fechada e nenhuma regra de firewall muda."],
  };
}

function sampleRuns(): MachineRunsData {
  return {
    runs: [
      {
        id: "run-9a8b7c6d-1111-4000-8000-000000000001",
        machine: "web-1",
        action: "update",
        origin: "web",
        startedAt: "2026-12-29T10:15:00.000Z",
        finishedAt: "2026-12-29T10:16:12.000Z",
        code: 0,
        state: "ok",
        summary: "4 pacotes atualizados; reinício pedido.",
      },
      {
        id: "run-1f2e3d4c-2222-4000-8000-000000000002",
        machine: "db-1",
        action: "reboot",
        origin: "cli",
        startedAt: "2026-12-29T09:40:00.000Z",
        finishedAt: "2026-12-29T09:40:05.000Z",
        code: 0,
        state: "ok",
        summary: "Reinício pedido em db-1.",
      },
      {
        id: "run-5a4b3c2d-3333-4000-8000-000000000003",
        machine: "db-1",
        action: "update",
        origin: "mcp",
        startedAt: "2026-12-29T08:10:00.000Z",
        finishedAt: "2026-12-29T08:10:14.000Z",
        code: 10,
        state: "failed",
        summary: "apt ocupado em db-1.",
      },
    ],
  };
}

function sampleUpdatePlan(): MachineUpdatePlanData {
  return {
    machines: [
      {
        machine: "web-1",
        address: "203.0.113.10",
        user: "deploy",
        system: { id: "debian", version: "12", name: "Debian 12" },
        pendingUpdates: 3,
        sudo: "nopasswd",
        action: "update",
        reason: null,
        message: "3 atualizações pendentes em Debian 12.",
        hint: null,
      },
      {
        machine: "db-1",
        address: "198.51.100.20",
        user: "ops",
        system: { id: "ubuntu", version: "24.04", name: "Ubuntu 24.04" },
        pendingUpdates: 2,
        sudo: "password",
        action: "refuse",
        reason: "sudo",
        message: "db-1 pede confirmação do sudo no terminal.",
        hint: "setupvibe server machines update db-1 --yes",
      },
    ],
  };
}

function sampleRebootPlan(): MachineRebootPlanData {
  return {
    swarmReadable: true,
    machines: [
      {
        machine: "web-1",
        address: "203.0.113.10",
        user: "deploy",
        sudo: "nopasswd",
        isSwarmManager: true,
        action: "reboot",
        reason: null,
        message: "Pronta para reiniciar com confirmação por nome.",
        hint: null,
      },
    ],
  };
}

function sampleRemoteInitPlan(): MachineRemoteInitPlanData {
  return {
    machine: "web-1",
    address: "203.0.113.10",
    sshUser: "deploy",
    user: "dev",
    sshKeyPath: "/home/ops/.ssh/id_ed25519.pub",
    publicKey: "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAITestKey ops@staycloud",
    nopasswd: true,
    passwordStdin: false,
    reinstall: false,
    system: { id: "debian", version: "12", name: "Debian 12" },
    sudo: "nopasswd",
    installedVersion: null,
    action: "install",
    reason: null,
    message: "Instalar o SetupVibe remote em web-1 para o usuário dev.",
    hint: null,
    steps: ["Baixar install.sh da branch v2", "Executar remote init com chave pública"],
  };
}

function sampleInventoryPlan(): MachineInventoryPlanData {
  return {
    project: "infra",
    environment: "prod",
    group: "web",
    groupMissing: false,
    createGroup: false,
    updateExisting: false,
    withKeyPath: false,
    entries: [
      {
        machine: "web-1",
        address: "203.0.113.10",
        user: "deploy",
        port: 22,
        keyPath: "/home/ops/.ssh/id_ed25519",
        status: "add",
        linkedHost: "web-1",
        message: "Adicionar web-1 ao grupo web.",
      },
    ],
    changes: [],
    diff: [
      "--- inventories/prod/hosts.ini",
      "+++ inventories/prod/hosts.ini",
      " [web]",
      "+web-1 ansible_host=203.0.113.10 ansible_user=deploy ansible_port=22",
    ].join("\n"),
    warnings: [],
  };
}

function baseWorld(screen: string, route: string, rawVariant: string, context: MockupDataContext, extra: Partial<MockupWorldData> = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  if (variant === "empty") {
    return {
      world: buildWorld(screen, route, variant, seed, {
        machines: { machines: [] },
        machinesKeys: { keys: [] },
        machinesRuns: { runs: [] },
        machinesImport: { ansible: { source: "ansible", available: true, reason: null, warnings: [], candidates: [] } },
        ...extra,
      }),
    };
  }
  if (variant === "error") {
    return {
      world: buildWorld(screen, route, variant, seed, {
        machines: null,
        machinesKeys: null,
        machinesRuns: null,
        machinesImport: null,
        errorEndpoints: ["/api/v1/machines", "/api/v1/machines/keys", "/api/v1/machines/runs", "/api/v1/machines/import/ansible"],
      }),
    };
  }
  return {
    world: buildWorld(screen, route, variant, seed, {
      machines: sampleMachines(),
      machinesKeys: sampleKeys(),
      machinesRuns: sampleRuns(),
      machinesImport: sampleImport(context.params?.source || "ansible"),
      machinesTrustPlan: sampleTrustPlan(),
      machinesInstallPlan: sampleInstallPlan(),
      machinesUpdatePlan: sampleUpdatePlan(),
      machinesRebootPlan: sampleRebootPlan(),
      machinesRemoteInitPlan: sampleRemoteInitPlan(),
      machinesInventoryPlan: sampleInventoryPlan(),
      ...extra,
    }),
  };
}

export const index = (v = "default", ctx: MockupDataContext = {}) => baseWorld("machines-index", "/machines", v, ctx);
export const keys = (v = "default", ctx: MockupDataContext = {}) => baseWorld("machines-keys", "/machines/keys", v, ctx);
export const keyNew = (v = "default", ctx: MockupDataContext = {}) => baseWorld("machines-key-new", "/machines/keys/new", v, ctx);
export const create = (v = "default", ctx: MockupDataContext = {}) => baseWorld("machines-new", "/machines/new", v, ctx);
export const importList = (v = "default", ctx: MockupDataContext = {}) => baseWorld("machines-import", "/machines/import", v, ctx);
export const importSource = (v = "default", ctx: MockupDataContext = {}) =>
  baseWorld("machines-import-source", `/machines/import/${ctx.params?.source || "ansible"}`, v, ctx);
export const tailscaleBatch = (v = "default", ctx: MockupDataContext = {}) =>
  baseWorld("machines-tailscale", "/machines/tailscale", v, ctx);
export const detail = (v = "default", ctx: MockupDataContext = {}) =>
  baseWorld("machines-detail", `/machines/${ctx.params?.name || "web-1"}`, v, ctx);
export const edit = (v = "default", ctx: MockupDataContext = {}) =>
  baseWorld("machines-edit", `/machines/${ctx.params?.name || "web-1"}/edit`, v, ctx);
export const remove = (v = "default", ctx: MockupDataContext = {}) =>
  baseWorld("machines-remove", `/machines/${ctx.params?.name || "web-1"}/remove`, v, ctx);
export const trust = (v = "default", ctx: MockupDataContext = {}) =>
  baseWorld("machines-trust", `/machines/${ctx.params?.name || "db-1"}/trust`, v, ctx);
export const keyInstall = (v = "default", ctx: MockupDataContext = {}) =>
  baseWorld("machines-key-install", `/machines/${ctx.params?.name || "web-1"}/keys/install`, v, ctx);
export const keyRemove = (v = "default", ctx: MockupDataContext = {}) =>
  baseWorld("machines-key-remove", `/machines/${ctx.params?.name || "web-1"}/keys/remove`, v, ctx);
export const tailscaleSingle = (v = "default", ctx: MockupDataContext = {}) =>
  baseWorld("machines-tailscale-single", `/machines/${ctx.params?.name || "web-1"}/tailscale`, v, ctx);
export const runs = (v = "default", ctx: MockupDataContext = {}) =>
  baseWorld("machines-runs", "/machines/runs", v, ctx);
export const updateBatch = (v = "default", ctx: MockupDataContext = {}) =>
  baseWorld("machines-update", "/machines/update", v, ctx);
export const rebootBatch = (v = "default", ctx: MockupDataContext = {}) =>
  baseWorld("machines-reboot", "/machines/reboot", v, ctx);
export const ansibleInventory = (v = "default", ctx: MockupDataContext = {}) =>
  baseWorld("machines-ansible-inventory", "/machines/ansible-inventory", v, ctx);
export const terminal = (v = "default", ctx: MockupDataContext = {}) =>
  baseWorld("machines-terminal", `/machines/${ctx.params?.name || "web-1"}/terminal`, v, ctx);
export const updateSingle = (v = "default", ctx: MockupDataContext = {}) =>
  baseWorld("machines-update-single", `/machines/${ctx.params?.name || "web-1"}/update`, v, ctx);
export const rebootSingle = (v = "default", ctx: MockupDataContext = {}) =>
  baseWorld("machines-reboot-single", `/machines/${ctx.params?.name || "web-1"}/reboot`, v, ctx);
export const remoteInit = (v = "default", ctx: MockupDataContext = {}) =>
  baseWorld("machines-remote-init", `/machines/${ctx.params?.name || "web-1"}/remote-init`, v, ctx);
export const runsSingle = (v = "default", ctx: MockupDataContext = {}) =>
  baseWorld("machines-runs-single", `/machines/${ctx.params?.name || "web-1"}/runs`, v, ctx);
