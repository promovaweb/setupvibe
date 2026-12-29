/**
 * Mockup data for the Tailscale module screens (spec 0082, spec 0117).
 */
import { buildWorld, DEFAULT_SEED, normalizeVariant, type MockupDataContext, type MockupWorldData } from "../lib/world.ts";
import type {
  TailscaleCredentialData,
  TailscaleEnrollRecordData,
  TailscaleNetworkData,
  TailscaleNetworkKeyData,
  TailscaleNetworkPolicyData,
} from "../../web/src/lib/types.ts";

const TAILNET = "exemplo.ts.net";

function sampleCredential(): TailscaleCredentialData {
  return {
    configured: true,
    kind: "oauth",
    tailnet: TAILNET,
    scopes: [
      { name: "auth_keys", status: "granted", enables: "entrar com a credencial e gerar chave para servidor novo" },
      { name: "policy_file:read", status: "granted", enables: "ler e validar a política da rede" },
      { name: "policy_file", status: "granted", enables: "gravar a etiqueta tag:setupvibe na política" },
      { name: "devices:core:read", status: "granted", enables: "listar as máquinas da rede" },
      { name: "devices:core", status: "granted", enables: "aprovar, mudar vencimento da chave e remover máquinas" },
    ],
    savedAt: "2026-12-28T10:00:00.000Z",
    checkedAt: "2026-12-29T08:00:00.000Z",
  };
}

function sampleNetwork(): TailscaleNetworkData {
  return {
    available: true,
    tailnet: TAILNET,
    devices: [
      {
        id: "dev-self-01",
        name: "srv-painel",
        tags: ["tag:setupvibe"],
        user: "tagged-devices",
        lastSeen: null,
        connected: true,
        keyExpiry: null,
        keyExpiryDisabled: true,
        updateAvailable: false,
        authorized: true,
        addresses: ["100.64.0.10"],
        os: "linux",
        clientVersion: "1.104.6",
        self: true,
      },
      {
        id: "dev-web-02",
        name: "srv-web-02",
        tags: ["tag:setupvibe"],
        user: "tagged-devices",
        lastSeen: "2026-12-29T07:50:00.000Z",
        connected: false,
        keyExpiry: "2027-01-05T12:00:00.000Z",
        keyExpiryDisabled: false,
        updateAvailable: true,
        authorized: false,
        addresses: ["100.64.0.22"],
        os: "linux",
        clientVersion: "1.98.0",
        self: false,
      },
    ],
    summary: { total: 2, approved: 1, waiting: 1, expiringSoon: 1 },
  };
}

function samplePolicy(): TailscaleNetworkPolicyData {
  return {
    tailnet: TAILNET,
    tag: "tag:setupvibe",
    status: "missing",
    changed: true,
    diff: '  "tagOwners": {\n+   "tag:setupvibe": [],\n  }',
    snippet: '"tagOwners": {\n  "tag:setupvibe": []\n}',
    validation: { ok: true },
    written: false,
    dryRun: true,
  };
}

function sampleKey(): TailscaleNetworkKeyData {
  return {
    dryRun: true,
    key: { reusable: false, preauthorized: true, ephemeral: false, tags: ["tag:setupvibe"] },
    expirySeconds: 3600,
    command: "setupvibe server tailscale key create --reveal",
    steps: [{ id: "tailscale-key-create", description: "Create entry key", commands: [] }],
  };
}

function sampleEnrollRecord(): TailscaleEnrollRecordData {
  return {
    available: true,
    ok: true,
    at: "2026-12-29T08:15:00.000Z",
    keyId: "k-entry-01",
    state: "Running",
    keyDeleted: false,
    message: "Esta máquina entrou na rede exemplo.ts.net com a etiqueta tag:setupvibe.",
  };
}

export function index(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;

  if (variant === "empty") {
    return {
      world: buildWorld("tailscale", "/tailscale", variant, seed, {
        tailscale: {
          installed: true,
          state: "Stopped",
          version: "1.80.2",
          tailnet: undefined,
          self: undefined,
          health: [],
          peers: [],
          serve: [],
          services: [],
          funnel: { available: false, ports: [], listeners: [] },
        },
        tailscaleCredential: { configured: false },
      }),
    };
  }

  if (variant === "error") {
    return {
      world: buildWorld("tailscale", "/tailscale", variant, seed, {
        tailscale: null,
        errorEndpoints: ["/api/v1/tailscale", "/api/v1/tailscale/prefs", "/api/v1/tailscale/netcheck"],
      }),
    };
  }

  return {
    world: buildWorld("tailscale", "/tailscale", variant, seed, {
      tailscaleCredential: sampleCredential(),
      tailscaleNetwork: sampleNetwork(),
    }),
  };
}

export function credential(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  if (variant === "empty") {
    return { world: buildWorld("tailscale-credential", "/tailscale/credential", variant, seed, { tailscaleCredential: { configured: false } }) };
  }
  if (variant === "error") {
    return { world: buildWorld("tailscale-credential", "/tailscale/credential", variant, seed, { tailscaleCredential: null, errorEndpoints: ["/api/v1/tailscale/credential"] }) };
  }
  return { world: buildWorld("tailscale-credential", "/tailscale/credential", variant, seed, { tailscaleCredential: sampleCredential() }) };
}

export function credentialConnect(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  return {
    world: buildWorld("tailscale-credential-connect", "/tailscale/credential/connect", variant, seed, {
      tailscaleCredential: variant === "default" ? sampleCredential() : { configured: false },
    }),
  };
}

export function credentialRemove(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  if (variant === "empty") {
    return { world: buildWorld("tailscale-credential-remove", "/tailscale/credential/remove", variant, seed, { tailscaleCredential: { configured: false } }) };
  }
  if (variant === "error") {
    return { world: buildWorld("tailscale-credential-remove", "/tailscale/credential/remove", variant, seed, { tailscaleCredential: null, errorEndpoints: ["/api/v1/tailscale/credential"] }) };
  }
  return { world: buildWorld("tailscale-credential-remove", "/tailscale/credential/remove", variant, seed, { tailscaleCredential: sampleCredential() }) };
}

export function network(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  if (variant === "empty") {
    return {
      world: buildWorld("tailscale-network", "/tailscale/network", variant, seed, {
        tailscaleCredential: sampleCredential(),
        tailscaleNetwork: { available: true, tailnet: TAILNET, devices: [], summary: { total: 0, approved: 0, waiting: 0, expiringSoon: 0 } },
      }),
    };
  }
  if (variant === "error") {
    return {
      world: buildWorld("tailscale-network", "/tailscale/network", variant, seed, {
        tailscaleNetwork: null,
        errorEndpoints: ["/api/v1/tailscale/network"],
      }),
    };
  }
  return {
    world: buildWorld("tailscale-network", "/tailscale/network", variant, seed, {
      tailscaleCredential: sampleCredential(),
      tailscaleNetwork: sampleNetwork(),
    }),
  };
}

export function networkDevice(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  const id = context.params?.id || "dev-web-02";
  const route = `/tailscale/network/devices/${id}`;
  if (variant === "empty") {
    return {
      world: buildWorld("tailscale-network-device", route, variant, seed, {
        tailscaleNetwork: { available: true, tailnet: TAILNET, devices: [] },
      }),
    };
  }
  if (variant === "error") {
    return {
      world: buildWorld("tailscale-network-device", route, variant, seed, {
        tailscaleNetwork: null,
        errorEndpoints: ["/api/v1/tailscale/network/devices"],
      }),
    };
  }
  return { world: buildWorld("tailscale-network-device", route, variant, seed, { tailscaleNetwork: sampleNetwork() }) };
}

export function networkDeviceRemove(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  const id = context.params?.id || "dev-web-02";
  const route = `/tailscale/network/devices/${id}/remove`;
  if (variant === "empty") {
    return {
      world: buildWorld("tailscale-network-device-remove", route, variant, seed, {
        tailscaleNetwork: { available: true, tailnet: TAILNET, devices: [] },
      }),
    };
  }
  if (variant === "error") {
    return {
      world: buildWorld("tailscale-network-device-remove", route, variant, seed, {
        tailscaleNetwork: null,
        errorEndpoints: ["/api/v1/tailscale/network/devices"],
      }),
    };
  }
  return { world: buildWorld("tailscale-network-device-remove", route, variant, seed, { tailscaleNetwork: sampleNetwork() }) };
}

export function networkPrepare(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  if (variant === "empty") {
    return {
      world: buildWorld("tailscale-network-prepare", "/tailscale/network/prepare", variant, seed, {
        tailscaleNetworkPolicy: { ...samplePolicy(), status: "present", changed: false, diff: undefined },
      }),
    };
  }
  if (variant === "error") {
    return {
      world: buildWorld("tailscale-network-prepare", "/tailscale/network/prepare", variant, seed, {
        tailscaleNetworkPolicy: null,
        errorEndpoints: ["/api/v1/tailscale/network/policy"],
      }),
    };
  }
  return { world: buildWorld("tailscale-network-prepare", "/tailscale/network/prepare", variant, seed, { tailscaleNetworkPolicy: samplePolicy() }) };
}

export function networkKey(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  if (variant === "error") {
    return {
      world: buildWorld("tailscale-network-key", "/tailscale/network/key", variant, seed, {
        tailscaleNetworkKey: null,
        errorEndpoints: ["/api/v1/tailscale/network/key"],
      }),
    };
  }
  return { world: buildWorld("tailscale-network-key", "/tailscale/network/key", variant, seed, { tailscaleNetworkKey: sampleKey() }) };
}

export function enroll(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  if (variant === "empty") {
    return {
      world: buildWorld("tailscale-enroll", "/tailscale/enroll", variant, seed, {
        tailscaleCredential: { configured: false },
        tailscaleEnrollRecord: { available: false },
      }),
    };
  }
  if (variant === "error") {
    return {
      world: buildWorld("tailscale-enroll", "/tailscale/enroll", variant, seed, {
        tailscaleCredential: null,
        errorEndpoints: ["/api/v1/tailscale", "/api/v1/tailscale/credential"],
      }),
    };
  }
  return {
    world: buildWorld("tailscale-enroll", "/tailscale/enroll", variant, seed, {
      tailscaleCredential: sampleCredential(),
      tailscaleEnrollRecord: sampleEnrollRecord(),
    }),
  };
}
