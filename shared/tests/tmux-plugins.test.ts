/** SPEC-0076: the tmux plugin omerxx/tmux-sessionx left GitHub, so SetupVibe 2 no longer clones or declares it. */
import "../../main.ts";
import { describe, expect, test } from "bun:test";
import { edition, type EditionId } from "../core/app/edition.ts";
import type { Inventory, Item } from "../inventory.ts";
import { itemSteps } from "../install/methods.ts";
import { tmuxSettings } from "../shell/config.ts";

const GONE = "omerxx/tmux-sessionx";
const tpmOf = (id: EditionId) => (edition(id).inventory as Inventory).items.find((i) => i.id === "tpm") as Item | undefined;
const declared = (conf: string) => [...conf.matchAll(/^set -g @plugin '([^']+)'/gm)].map((m) => m[1]!).filter((p) => p !== "tmux-plugins/tpm");

describe("SPEC-0076 inventory", () => {
  // SPECSFY: SPEC-0076 AC-001 US-001 FR-001
  test("no edition pins tmux-sessionx among the tpm plugins", () => {
    for (const id of ["linux", "server", "remote", "macos"] as const) {
      const tpm = tpmOf(id);
      if (tpm) expect(Object.keys(tpm.plugins ?? {}), id).not.toContain(GONE);
    }
  });

  // SPECSFY: SPEC-0076 AC-001 US-001 FR-001 NFR-001
  test("the install plan has no clone step for tmux-sessionx", () => {
    for (const id of ["linux", "server"] as const) {
      const steps = itemSteps(tpmOf(id)!, "debian", { arch: "x64", inventory: edition(id).inventory as Inventory, home: "/home/ana", distro: { distro: "debian", codename: "trixie" } });
      expect(steps.map((s) => s.id).join(" "), id).not.toContain("tmux-sessionx");
      expect(steps.flatMap((s) => s.commands).map((c) => c.argv.join(" ")).join("\n"), id).not.toContain("tmux-sessionx");
    }
  });

  // SPECSFY: SPEC-0076 AC-001 US-001 FR-001 NFR-001
  test("the other plugins keep their pinned commits", () => {
    const plugins = tpmOf("linux")!.plugins ?? {};
    expect(plugins["tmux-plugins/tmux-resurrect"]).toBe("cff343cf9e81983d3da0c8562b01616f12e8d548");
    expect(plugins["sainnhe/tmux-fzf"]).toBe("2839d6bd0e13b7c5e385e131e4c217917fa73555");
    expect(Object.keys(tpmOf("server")!.plugins ?? {}).length).toBeGreaterThan(10);
  });
});

describe("SPEC-0076 managed tmux settings", () => {
  // SPECSFY: SPEC-0076 AC-002 US-001 FR-002
  test("neither managed tmux.conf declares tmux-sessionx or its binding", () => {
    for (const id of ["linux", "server"] as const) {
      const conf = tmuxSettings(id);
      expect(conf, id).not.toContain(GONE);
      expect(conf, id).not.toContain("@sessionx-bind");
    }
  });

  // SPECSFY: SPEC-0076 AC-002 US-001 FR-002 NFR-001
  test("every plugin the managed tmux.conf declares has a pinned commit, so TPM never fetches an unpinned one", () => {
    for (const id of ["linux", "server"] as const) {
      const pinned = Object.keys(tpmOf(id)!.plugins ?? {});
      for (const plugin of declared(tmuxSettings(id))) expect(pinned, `${id}: ${plugin}`).toContain(plugin);
    }
  });

  // SPECSFY: SPEC-0076 AC-002 US-001 FR-002
  test("session management keeps tmux-resurrect and tmux-continuum", () => {
    for (const id of ["linux", "server"] as const) {
      expect(declared(tmuxSettings(id)), id).toEqual(expect.arrayContaining(["tmux-plugins/tmux-resurrect", "tmux-plugins/tmux-continuum"]));
    }
  });
});

describe("SPEC-0076 SetupVibe 1 detection", () => {
  // The v1 files still carry the plugin: the conversion compares against them.
  // SPECSFY: SPEC-0076 AC-003 US-001 FR-003
  test("the SetupVibe 1 copies used to detect an old tmux.conf stay untouched", async () => {
    const v1 = await Bun.file(new URL("../legacy/v1/tmux-desktop.conf", import.meta.url)).text();
    expect(v1).toContain(GONE);
  });

  // SPECSFY: SPEC-0076 AC-003 US-001 FR-003 NFR-001
  test("the server copy of SetupVibe 1 also stays untouched", async () => {
    const v1 = await Bun.file(new URL("../legacy/v1/tmux-server.conf", import.meta.url)).text();
    expect(v1).toContain("@sessionx-bind");
  });

  // SPECSFY: SPEC-0076 AC-003 US-001 FR-003
  test("the managed file of SetupVibe 2 differs from the SetupVibe 1 copy only by the removed plugin lines", async () => {
    const v1 = await Bun.file(new URL("../legacy/v1/tmux-desktop.conf", import.meta.url)).text();
    const stripped = v1.split("\n").filter((l) => !l.includes("sessionx")).join("\n");
    expect(tmuxSettings("linux")).toBe(stripped);
  });
});
