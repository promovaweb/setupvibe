/**
 * Consistency tests for linux/inventory.json and server/inventory.json.
 *
 * They check what the JSON Schema cannot express: references between items,
 * profiles and repositories, an install entry for every supported system,
 * pinned versions with matching verification, and well-formed checksums.
 *
 * Run with: bun test shared/tests
 */
import { describe, expect, test } from "bun:test";
import schema from "../inventory.schema.json";
import development from "../../linux/inventory.json";
import omarchy from "../../omarchy/inventory.json";
import server from "../../server/inventory.json";
import { ENV_NAME, envProblems, flagsFor, installKeysFor, MISE_OPTION_NAME, miseOptionsProblems, profileItems, resolveInstall, type InstallEntry, type Inventory, type Item } from "../inventory";

const inventories: [string, Inventory][] = [
  ["linux", development as Inventory],
  ["server", server as Inventory],
  ["omarchy", omarchy as Inventory],
];

const itemKeys = new Set(Object.keys(schema.$defs.item.properties));
const installKeys = new Set(schema.$defs.installKey.enum);
const installFields = new Set(Object.keys(schema.$defs.install.properties));
const methods = new Set(schema.$defs.install.properties.method.enum);
const policies = new Set(schema.$defs.item.properties.versionPolicy.enum);

describe("installKeysFor", () => {
  // SPECSFY: SPEC-0002 AC-003 US-001 FR-001 NFR-001
  test("orders keys from specific to general", () => {
    expect(installKeysFor("wsl")).toEqual(["wsl", "debian-family", "linux", "unix", "all"]);
    expect(installKeysFor("omarchy")).toEqual(["omarchy", "arch-family", "linux", "unix", "all"]);
    expect(installKeysFor("macos")).toEqual(["macos", "unix", "all"]);
    expect(installKeysFor("windows")).toEqual(["windows", "all"]);
  });
});

for (const [name, inv] of inventories) {
  describe(`${name} inventory`, () => {
    const ids = inv.items.map((i) => i.id);
    const byId = new Map(inv.items.map((i) => [i.id, i]));
    const categories = new Set(inv.categories.map((c) => c.id));

    // SPECSFY: SPEC-0002 AC-001 US-001 FR-001
    test("header matches the edition", () => {
      expect(inv.schemaVersion).toBe(1);
      expect(inv.edition).toBe(name as Inventory["edition"]);
      expect(inv.$schema).toBe("../shared/inventory.schema.json");
      expect(inv.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    // SPECSFY: SPEC-0002 AC-001 US-001 FR-001
    test("item ids are unique", () => {
      expect(new Set(ids).size).toBe(ids.length);
    });

    // SPECSFY: SPEC-0002 AC-001 US-001 FR-001
    test("items only use known fields, methods and policies", () => {
      for (const item of inv.items) {
        for (const key of Object.keys(item)) expect(itemKeys.has(key), `${item.id}.${key}`).toBe(true);
        expect(policies.has(item.versionPolicy), `${item.id} policy`).toBe(true);
        for (const [key, entry] of Object.entries(item.install)) {
          expect(installKeys.has(key), `${item.id} install key ${key}`).toBe(true);
          expect(methods.has(entry!.method), `${item.id} method ${entry!.method}`).toBe(true);
          for (const field of Object.keys(entry!)) expect(installFields.has(field), `${item.id}.${key}.${field}`).toBe(true);
        }
      }
    });

    // SPECSFY: SPEC-0002 AC-001 US-001 FR-001
    test("categories, requirements and repositories exist", () => {
      for (const item of inv.items) {
        expect(categories.has(item.category), `${item.id} category`).toBe(true);
        for (const req of item.requires ?? []) expect(byId.has(req), `${item.id} requires ${req}`).toBe(true);
        for (const entry of Object.values(item.install)) {
          if (entry!.repository) expect(inv.repositories[entry!.repository], `${item.id} repository`).toBeDefined();
        }
      }
    });

    // SPECSFY: SPEC-0002 AC-001 US-001 FR-001
    test("requirements have no cycles", () => {
      const visit = (id: string, path: string[]) => {
        expect(path.includes(id), `cycle ${[...path, id].join(" -> ")}`).toBe(false);
        for (const req of byId.get(id)?.requires ?? []) visit(req, [...path, id]);
      };
      for (const id of ids) visit(id, []);
    });

    // SPECSFY: SPEC-0002 AC-003 US-001 FR-001 NFR-001
    test("every item resolves an install entry on every supported system", () => {
      for (const item of inv.items) {
        for (const system of inv.systems) {
          expect(resolveInstall(item, system), `${item.id} on ${system}`).toBeDefined();
        }
      }
    });

    // SPECSFY: SPEC-0002 AC-003 US-001 FR-001 NFR-001
    // SPECSFY: SPEC-0015 AC-003 US-001 FR-001
    test("unsupported entries explain why, and items are installable somewhere", () => {
      for (const item of inv.items) {
        for (const entry of Object.values(item.install)) {
          if (entry!.method === "unsupported") expect(entry!.reason, `${item.id} reason`).toBeTruthy();
        }
        const somewhere = inv.systems.some((s) => resolveInstall(item, s)?.method !== "unsupported");
        expect(somewhere, `${item.id} installable somewhere`).toBe(true);
      }
    });

    // SPECSFY: SPEC-0002 AC-002 US-001 FR-001 NFR-001
    test("pinned versions are verifiable", () => {
      for (const item of inv.items) {
        if (item.versionPolicy === "exact") {
          expect(item.version, `${item.id} version`).toMatch(/^\d+(\.\d+)+$/);
        }
        if (item.versionPolicy === "commit") {
          expect(item.version, `${item.id} commit`).toMatch(/^[0-9a-f]{40}$/);
        }
        if (item.versionPolicy === "minimum") {
          expect(item.verify.expect, `${item.id} minimum`).toBe(`>=${item.version}`);
        }
        if (item.versionPolicy === "series") {
          expect(item.verify.expect, `${item.id} series`).toBeTruthy();
        }
      }
    });

    // SPECSFY: SPEC-0002 AC-002 US-001 FR-001 NFR-001
    test("mise entries name a tool", () => {
      for (const item of inv.items) {
        for (const entry of Object.values(item.install)) {
          if (entry!.method === "mise") expect(entry!.tool, `${item.id} tool`).toBeTruthy();
        }
      }
    });

    // SPECSFY: SPEC-0002 AC-002 US-001 FR-001 NFR-001
    test("checksums and fingerprints are well formed", () => {
      for (const repo of Object.values(inv.repositories)) {
        for (const fpr of repo.fingerprints) expect(fpr).toMatch(/^[0-9A-F]{40}$/);
      }
      for (const item of inv.items) {
        for (const entry of Object.values(item.install)) {
          for (const file of entry!.files ?? []) expect(file.sha256, `${item.id} sha256`).toMatch(/^[0-9a-f]{64}$/);
          if (entry!.method === "installer") expect(entry!.checksum, `${item.id} checksum policy`).toBeTruthy();
        }
        for (const commit of Object.values(item.plugins ?? {})) expect(commit).toMatch(/^[0-9a-f]{40}$/);
      }
    });

    // SPECSFY: SPEC-0002 AC-007 US-003 FR-003
    test("profiles reference existing items and resolve", () => {
      expect(inv.profiles.essencial).toBeDefined();
      for (const profile of Object.keys(inv.profiles)) {
        for (const id of profileItems(inv, profile)) expect(byId.has(id), `${profile} -> ${id}`).toBe(true);
      }
    });

    // SPECSFY: SPEC-0002 AC-007 US-003 FR-003
    test("the essencial profile matches the default selection", () => {
      const defaults = inv.items.filter((i) => i.default).map((i) => i.id).sort();
      expect([...inv.profiles.essencial!.items].sort()).toEqual(defaults);
    });

    // SPECSFY: SPEC-0002 AC-009 US-003 FR-003 NFR-001
    test("requirements of default items are installed by init or selected by default", () => {
      for (const item of inv.items.filter((i) => i.default)) {
        for (const req of item.requires ?? []) {
          const dep = byId.get(req) as Item;
          expect(dep.default || dep.initOnly, `${item.id} needs ${req} by default`).toBe(true);
        }
      }
    });

    // SPECSFY: SPEC-0002 AC-009 US-003 FR-003 NFR-001
    test("items that open ports are flagged as services", () => {
      for (const item of inv.items) {
        const flags = item.flags ?? [];
        if (flags.includes("port")) expect(flags.includes("service"), `${item.id} port without service`).toBe(true);
      }
    });
  });
}

describe("edition rules", () => {
  const d = development as Inventory;
  const s = server as Inventory;

  // SPECSFY: SPEC-0002 AC-008 US-003 FR-003
  test("server runs only on Debian and Ubuntu", () => {
    expect([...s.systems].sort()).toEqual(["debian", "ubuntu"]);
  });

  // SPECSFY: SPEC-0002 AC-008 US-003 FR-003
  test("server has no GUI items", () => {
    for (const item of s.items) {
      for (const system of s.systems) expect(flagsFor(item, system).includes("gui"), item.id).toBe(false);
    }
  });

  // SPECSFY: SPEC-0002 AC-008 US-003 FR-003
  test("server applies the security module by default", () => {
    for (const item of s.items.filter((i) => i.securityModule)) expect(item.default, item.id).toBe(true);
  });

  // SPECSFY: SPEC-0002 AC-008 US-003 FR-003
  test("the development base has the remoto profile built on essencial", () => {
    expect(d.profiles.remoto!.extends).toBe("essencial");
    const remoto = profileItems(d, "remoto");
    for (const id of ["linger", "ufw", "fail2ban", "openssh-server"]) expect(remoto).toContain(id);
  });

  // SPECSFY: SPEC-0002 AC-008 US-003 FR-003
  test("the development base defaults include Node, Go, Python, Docker and Tailscale without PHP", () => {
    const defaults = d.items.filter((i) => i.default).map((i) => i.id);
    for (const id of ["node", "go", "python", "uv", "docker", "tailscale"]) expect(defaults).toContain(id);
    for (const id of ["php-build-deps", "php", "composer", "ruby", "rust", "bun"]) expect(defaults).not.toContain(id);
  });

  // SPECSFY: SPEC-0002 AC-002 US-001 FR-001 NFR-001
  test("items shared by both editions pin the same version", () => {
    const baseById = new Map(d.items.map((i) => [i.id, i]));
    for (const item of s.items) {
      const twin = baseById.get(item.id);
      if (twin) expect(item.version, item.id).toBe(twin.version);
    }
  });
});

describe("inventory topic", () => {
  const { inventoryMarkdown } = require("../inventory") as typeof import("../inventory");
  // SPECSFY: SPEC-0002 AC-006 US-002 FR-002
  test("every item appears once, in both languages", () => {
    for (const lang of ["pt-BR", "en"] as const) {
      const md = inventoryMarkdown(development as unknown as import("../inventory").Inventory, lang);
      for (const i of development.items) expect(md).toContain(`| \`${i.id}\``);
      expect(md).toContain(lang === "pt-BR" ? "## Perfis" : "## Profiles");
    }
  });
});

describe("install entry env", () => {
  // SPECSFY: SPEC-0022 AC-002 US-001 FR-001
  test("the schema and the code accept the same variable names", () => {
    expect(schema.$defs.install.properties.env.propertyNames.pattern).toBe(ENV_NAME.source);
    expect(schema.$defs.install.properties.env.additionalProperties).toEqual({ type: "string" });
  });

  // SPECSFY: SPEC-0022 AC-002 US-001 FR-001
  test("every inventory entry has a well-formed env", () => {
    for (const [name, inv] of inventories) {
      for (const item of inv.items) {
        for (const [key, entry] of Object.entries(item.install)) expect(envProblems(entry!), `${name} ${item.id}.${key}`).toEqual([]);
      }
    }
  });

  // SPECSFY: SPEC-0002 AC-003 US-001 FR-001 NFR-001
  // SPECSFY: SPEC-0022 AC-003 US-001 FR-001
  test("accepts upper-case names with string values and refuses the rest", () => {
    expect(envProblems({ method: "mise", env: { PHP_EXTRA_CONFIGURE_OPTIONS: "--with-jpeg", _X1: "" } })).toEqual([]);
    expect(envProblems({ method: "mise" })).toEqual([]);
    expect(envProblems({ method: "mise", env: { "php-options": "x" } })).toHaveLength(1);
    expect(envProblems({ method: "mise", env: { "1ABC": "x" } })).toHaveLength(1);
    expect(envProblems({ method: "mise", env: { "A B": "x" } })).toHaveLength(1);
    expect(envProblems({ method: "mise", env: { OK: 1 } } as unknown as InstallEntry)).toEqual(["env OK must be a string"]);
    expect(envProblems({ method: "mise", env: ["A=1"] } as unknown as InstallEntry)).toEqual(["env must be an object"]);
  });
});

describe("install entry miseOptions", () => {
  // SPECSFY: SPEC-0069 AC-003 US-001 FR-001 NFR-001
  test("the schema and the code accept the same option names", () => {
    expect(schema.$defs.install.properties.miseOptions.propertyNames.pattern).toBe(MISE_OPTION_NAME.source);
    expect(schema.$defs.install.properties.miseOptions.additionalProperties).toEqual({
      oneOf: [{ type: "string" }, { type: "boolean" }],
    });
  });

  // SPECSFY: SPEC-0069 AC-003 US-001 FR-001 NFR-001
  test("every inventory entry has well-formed miseOptions", () => {
    for (const [name, inv] of inventories) {
      for (const item of inv.items) {
        for (const [key, entry] of Object.entries(item.install)) expect(miseOptionsProblems(entry!), `${name} ${item.id}.${key}`).toEqual([]);
      }
    }
  });
});
