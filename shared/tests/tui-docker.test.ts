/**
 * Docker module of the TUI (spec 0034, FR-014, AC-025): the five
 * collections with the columns of the web, switched with Tab; `s` stops,
 * `S` starts, `R` restarts and `x` removes the selected item, always with a
 * plan from `--dry-run` first and the run on the second press; with the
 * access off the module shows the warning of the web and reads nothing.
 *
 * The reads and the CLI are replaced through `dockerTuiDeps`: no test opens
 * the Docker socket or runs a command.
 */
import "../../linux/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import "../../server/src/edition.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer } from "@opentui/core/testing";
import { withEdition, type EditionId } from "../core/app/edition";
import { HOME_VARIABLE } from "../core/config/paths";
import { mountTui } from "../core/tui/index";
import { availableScreens } from "../core/tui/screens/index";
import { resetTuiLanguage } from "../tui/i18n";

// Loaded at run time so a missing module fails an assertion, not the import.
const docker = (await import("../tui/docker.ts").catch(() => ({}))) as {
  dockerTuiDeps?: {
    access: () => boolean;
    read: (collection: string) => Promise<unknown[]>;
    run: (args: string[]) => Promise<{ code: number; out: string }>;
  };
};

const COLLECTIONS: Record<string, unknown[]> = {
  containers: [
    { id: "a1b2c3d4e5f6a7b8c9d0", short_id: "a1b2c3d4e5f6", name: "web-1", image: "nginx:1.27", state: "running", status: "Up 2 hours", ports: [{ ip: "0.0.0.0", private: 80, public: 8080, type: "tcp" }], cpu_percent: 1.5, mem_bytes: 52_428_800, created: "2026-12-01T10:00:00.000Z" },
    { id: "f6e5d4c3b2a1f6e5d4c3", short_id: "f6e5d4c3b2a1", name: "db-1", image: "postgres:17", state: "exited", status: "Exited (0) 3 days ago", ports: [], cpu_percent: null, mem_bytes: null, created: "2026-11-20T10:00:00.000Z" },
  ],
  services: [{ id: "svc1", name: "api", mode: "replicated", replicas: 3, image: "api:2" }],
  networks: [{ id: "net0000000000aa", name: "bridge", driver: "bridge", scope: "local", containers: 1 }],
  volumes: [{ name: "pgdata", driver: "local", mountpoint: "/var/lib/docker/volumes/pgdata/_data", size_bytes: null, size_measured_at: null }],
  images: [{ id: "sha256:img1", tags: ["nginx:1.27"], size_bytes: 190_000_000, created: "2026-10-01T10:00:00.000Z", in_use: 1 }],
};

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => {
  while (cleanup.length) await cleanup.pop()!();
});

async function fixture(access: boolean, width = 160, height = 48) {
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-docker-"));
  const before = [process.env[HOME_VARIABLE], process.env.SETUPVIBE_LANG];
  process.env[HOME_VARIABLE] = dir;
  process.env.SETUPVIBE_LANG = "en";
  resetTuiLanguage();
  const reads: string[] = [];
  const calls: string[][] = [];
  const deps = docker.dockerTuiDeps!;
  const saved = { ...deps };
  deps.access = () => access;
  deps.read = async (collection) => {
    reads.push(collection);
    return COLLECTIONS[collection] ?? [];
  };
  deps.run = async (args) => {
    calls.push(args);
    if (args.includes("--dry-run")) return { code: 0, out: JSON.stringify({ ok: true, data: { dryRun: true, steps: [{ id: "docker", description: `${args[1]} ${args[2]} ${args[3]}` }] } }) };
    return { code: 0, out: JSON.stringify({ ok: true, data: {} }) };
  };
  const ui = await createTestRenderer({ width, height });
  const closed = mountTui(ui.renderer, { initialTab: "docker" });
  cleanup.push(async () => {
    ui.renderer.destroy();
    await closed.catch(() => undefined);
    Object.assign(deps, saved);
    [HOME_VARIABLE, "SETUPVIBE_LANG"].forEach((key, i) => {
      if (before[i] === undefined) delete process.env[key];
      else process.env[key] = before[i];
    });
    resetTuiLanguage();
    rmSync(dir, { recursive: true, force: true });
  });
  const draw = async () => {
    for (let i = 0; i < 4; i++) {
      await Bun.sleep(5);
      await ui.renderOnce();
    }
  };
  const key = async (name: string) => {
    ui.mockInput.pressKey(name);
    await draw();
  };
  await draw();
  return { frame: () => ui.captureCharFrame(), key, draw, reads, calls };
}

describe("Docker module of the TUI", () => {
  // SPECSFY: SPEC-0034 AC-025 US-009 FR-014 FR-015 FR-016 NFR-005
  test("AC-025 o módulo Docker existe nas quatro edições, depois de Sobre e de QEMU, e mostra as cinco coleções trocadas com Tab", async () => {
    for (const id of ["remote", "server", "linux", "omarchy"] as EditionId[]) {
      const ids = withEdition(id, () => availableScreens().map((s) => s.id));
      expect(ids, id).toContain("docker");
      expect(ids.indexOf("docker"), id).toBeGreaterThan(ids.indexOf(id === "omarchy" ? "qemu" : "about"));
    }
    for (const id of ["macos", "windows", "wsl"] as EditionId[]) expect(withEdition(id, () => availableScreens().map((s) => s.id))).not.toContain("docker");
    expect(docker.dockerTuiDeps).toBeDefined();

    const h = await fixture(true);
    const containers = h.frame();
    expect(containers).toContain("Containers");
    expect(containers).toContain("a1b2c3d4e5f6");
    expect(containers).toContain("web-1");
    expect(containers).toContain("nginx:1.27");
    expect(containers).toContain("● running");
    expect(containers).toContain("8080→80/tcp");
    await h.key("TAB");
    expect(h.frame()).toContain("api");
    expect(h.frame()).toMatch(/replicated\s+3/);
    await h.key("TAB");
    expect(h.frame()).toContain("bridge");
    await h.key("TAB");
    expect(h.frame()).toContain("pgdata");
    expect(h.frame()).toContain("measuring");
    await h.key("TAB");
    expect(h.frame()).toContain("181 MB");
    await h.key("TAB");
    expect(h.frame()).toContain("web-1");
  }, 30_000);

  // SPECSFY: SPEC-0034 AC-025 US-009 FR-014 NFR-005
  test("AC-025 s, S, R e x mostram o plano no primeiro toque e executam no segundo", async () => {
    expect(docker.dockerTuiDeps).toBeDefined();
    const h = await fixture(true);
    await h.key("s");
    expect(h.calls.at(-1)).toEqual(["docker", "container", "stop", "a1b2c3d4e5f6a7b8c9d0", "--dry-run", "--json"]);
    expect(h.frame()).toContain("Press s again to stop");
    await h.key("s");
    await h.draw();
    expect(h.calls.at(-1)).toEqual(["docker", "container", "stop", "a1b2c3d4e5f6a7b8c9d0", "--json"]);
    expect(h.frame()).toContain("✓");

    await h.key("S");
    expect(h.calls.at(-1)).toEqual(["docker", "container", "start", "a1b2c3d4e5f6a7b8c9d0", "--dry-run", "--json"]);
    // k on the first row only cancels the plan (Escape would go back to the Home).
    await h.key("k");
    await h.key("R");
    expect(h.calls.at(-1)).toEqual(["docker", "container", "restart", "a1b2c3d4e5f6a7b8c9d0", "--dry-run", "--json"]);
    // Any other key cancels the plan; nothing runs.
    await h.key("j");
    const runs = h.calls.filter((c) => !c.includes("--dry-run")).length;
    await h.key("x");
    expect(h.calls.at(-1)).toEqual(["docker", "container", "remove", "f6e5d4c3b2a1f6e5d4c3", "--yes", "--dry-run", "--json"]);
    expect(h.frame()).toContain("Press x again to remove");
    await h.key("x");
    await h.draw();
    expect(h.calls.at(-1)).toEqual(["docker", "container", "remove", "f6e5d4c3b2a1f6e5d4c3", "--yes", "--json"]);
    expect(h.calls.filter((c) => !c.includes("--dry-run")).length).toBe(runs + 1);
  }, 30_000);

  // Reference frames of the module at the two reference sizes; SETUPVIBE_UPDATE_DOCKER_FRAMES=1 writes them again.
  for (const [width, height] of [[100, 30], [80, 24]] as const) {
    // SPECSFY: SPEC-0034 AC-025 US-009 FR-014 NFR-005
    test(`AC-025 quadro de referência do módulo Docker em ${width}x${height}`, async () => {
      expect(docker.dockerTuiDeps).toBeDefined();
      const h = await fixture(true, width, height);
      // Header and status carry the clock and the real system; the frame pins the panels.
      const panels = h.frame().split("\n").slice(5, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
      const file = Bun.file(new URL(`./tui-frames/docker-${width}x${height}.txt`, import.meta.url));
      if (process.env.SETUPVIBE_UPDATE_DOCKER_FRAMES === "1") await Bun.write(file, panels);
      expect(panels).toBe(await file.text());
    }, 30_000);
  }

  // SPECSFY: SPEC-0034 AC-025 US-009 FR-014 FR-016 NFR-005
  test("AC-025 com o acesso desligado a tela mostra o aviso da web e não lê o Docker", async () => {
    expect(docker.dockerTuiDeps).toBeDefined();
    const h = await fixture(false);
    expect(h.frame()).toContain("Docker access is off.");
    await h.key("s");
    expect(h.reads).toEqual([]);
    expect(h.calls).toEqual([]);
  }, 30_000);
});
