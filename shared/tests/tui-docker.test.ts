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
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
    run: (args: string[], input?: string) => Promise<{ code: number; out: string }>;
    readSwarm: (collection: string) => Promise<{ available: boolean; state: string; managers: string[]; rows: unknown[] }>;
    openLogs: (
      kind: "container" | "service",
      ref: string,
      options?: unknown,
    ) => Promise<{ lines: AsyncGenerator<{ ts: string | null; stream: "stdout" | "stderr" | "tty"; line: string; task?: string; node?: string }>; close(): void }>;
    editFile: (filePath: string, renderer: unknown) => Promise<{ ok: boolean; exitCode: number; error?: string }>;
  };
};

const COLLECTIONS: Record<string, unknown[]> = {
  containers: [
    { id: "a1b2c3d4e5f6a7b8c9d0", short_id: "a1b2c3d4e5f6", name: "web-1", image: "nginx:1.27", state: "running", status: "Up 2 hours", ports: [{ ip: "0.0.0.0", private: 80, public: 8080, type: "tcp" }], cpu_percent: 1.5, mem_bytes: 52_428_800, created: "2026-12-01T10:00:00.000Z" },
    { id: "f6e5d4c3b2a1f6e5d4c3", short_id: "f6e5d4c3b2a1", name: "db-1", image: "postgres:17", state: "exited", status: "Exited (0) 3 days ago", ports: [], cpu_percent: null, mem_bytes: null, created: "2026-11-20T10:00:00.000Z" },
  ],
  services: [{ id: "svc1", name: "api", mode: "replicated", replicas: 3, image: "api:2" }],
  stacks: [
    { name: "n8n-v3", services: 4, runningReplicas: 4, desiredReplicas: 4, origin: "none", status: "running", updatedAt: null },
    { name: "portainer", services: 2, runningReplicas: 2, desiredReplicas: 2, origin: "portainer", status: "running", updatedAt: "2026-12-20T14:30:00.000Z" },
  ],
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
  const editedFiles: Array<{ path: string; before: string }> = [];
  let editorWrite: string | undefined;
  let failNextSave = false;
  let conflictNextSave = false;
  const logOpens: Array<{ kind: string; ref: string }> = [];
  let pushLogLine: ((line: { ts: string | null; stream: "stdout" | "stderr" | "tty"; line: string; task?: string; node?: string }) => void) | undefined;
  let endLogStream: (() => void) | undefined;
  let logClosed = 0;
  const deps = docker.dockerTuiDeps!;
  const saved = { ...deps };
  deps.access = () => access;
  deps.read = async (collection) => {
    reads.push(collection);
    return COLLECTIONS[collection] ?? [];
  };
  // The Swarm collections (spec 0114) have their own test; here this machine is outside a Swarm.
  deps.readSwarm = async () => ({ available: false, state: "inactive", managers: [], rows: [] });
  deps.editFile = async (filePath) => {
    editedFiles.push({ path: filePath, before: readFileSync(filePath, "utf8") });
    if (editorWrite !== undefined) {
      writeFileSync(filePath, editorWrite, "utf8");
    }
    return { ok: true, exitCode: 0 };
  };
  deps.run = async (args) => {
    calls.push(args);
    if (args[1] === "stack" && args[2] === "show") {
      const stackName = args[3];
      const managed = stackName === "portainer";
      return {
        code: 0,
        out: JSON.stringify({
          ok: true,
          data: {
            name: stackName,
            status: "running",
            origin: managed ? "portainer" : "none",
            source: managed
              ? {
                  path: "~/.setupvibe/portainer/stack.yml",
                  sha256: "abc123def456",
                  origin: "portainer",
                  missing: false,
                  adoptedAt: "2026-12-20T14:30:00.000Z",
                  updatedAt: "2026-12-20T14:30:00.000Z",
                  deployedAt: "2026-12-20T14:30:00.000Z",
                  deployedSha256: "abc123def456",
                  drift: false,
                }
              : null,
            services: [{ id: "svc_n8n_1", name: `${stackName}_web`, mode: "replicated", runningReplicas: 1, desiredReplicas: 1, replicas: "1/1", image: "nginx:alpine", ports: [] }],
            networks: [{ id: "net1", name: `${stackName}_net`, driver: "overlay", scope: "swarm" }],
            configs: [],
            secrets: [],
            file: managed ? { origin: "portainer", path: "~/.setupvibe/portainer/stack.yml", yaml: "services:\n  portainer:\n    image: portainer/portainer-ce:2.24.0\n", size: 60, sha256: "abc123def456", updatedAt: "2026-12-20T14:30:00.000Z", versions: [] } : null,
          },
        }),
      };
    }
    if (args[1] === "stack" && args[2] === "candidates") {
      return {
        code: 0,
        out: JSON.stringify({
          ok: true,
          data: {
            partial: false,
            scannedFiles: 5,
            searchPaths: ["~/stacks-internos"],
            stacks: [
              {
                name: "n8n-v3",
                managed: false,
                sourcePath: null,
                candidates: [
                  { path: "/home/luizeof/stacks-internos/n8n-v3/n8n.yaml", score: 410, common: ["editor"], missing: [], onlyInFile: [], imageMatches: 1, imageDiffs: [] },
                ],
              },
              {
                name: "portainer",
                managed: true,
                sourcePath: "~/.setupvibe/portainer/stack.yml",
                candidates: [],
              },
            ],
          },
        }),
      };
    }
    if (args[1] === "stack" && args[2] === "graph") {
      return {
        code: 0,
        out: JSON.stringify({
          ok: true,
          data: {
            stack: args[3],
            source: null,
            nodes: [
              { id: "service:editor", kind: "service", label: "editor", image: "n8nio/n8n:1.80.0", mode: "replicated", replicas: { running: 1, desired: 1 }, state: "running", status: "diferente", diff: { fileImage: "n8nio/n8n:1.81.0", swarmImage: "n8nio/n8n:1.80.0" } },
              { id: "network:network_swarm_public", kind: "network", label: "network_swarm_public", external: true },
              { id: "port:5678:5678/tcp", kind: "port", label: "5678:5678/tcp" },
            ],
            edges: [
              { from: "service:editor", to: "network:network_swarm_public", kind: "network" },
              { from: "service:editor", to: "port:5678:5678/tcp", kind: "port" },
            ],
            diff: [{ service: "editor", status: "diferente", fileImage: "n8nio/n8n:1.81.0", swarmImage: "n8nio/n8n:1.80.0" }],
          },
        }),
      };
    }
    if (args[1] === "stack" && args[2] === "save") {
      if (conflictNextSave) {
        conflictNextSave = false;
        return { code: 2, out: JSON.stringify({ ok: false, error: { code: 2, message: "conflict", details: { code: "conflict", currentSha256: "999988887777" } } }) };
      }
      if (failNextSave) {
        failNextSave = false;
        return { code: 2, out: JSON.stringify({ ok: false, error: { code: 2, message: "yaml: line 3: bad syntax" } }) };
      }
      return { code: 0, out: JSON.stringify({ ok: true, data: { name: args[3], saved: true } }) };
    }
    if (args.includes("--dry-run")) return { code: 0, out: JSON.stringify({ ok: true, data: { dryRun: true, steps: [{ id: "docker", description: `${args[1]} ${args[2]} ${args[3]}` }], plan: { warnings: args[3] === "portainer" ? ["Managed by portainer item"] : [] } } }) };
    return { code: 0, out: JSON.stringify({ ok: true, data: {} }) };
  };
  deps.openLogs = async (kind, ref) => {
    logOpens.push({ kind, ref });
    const queue: Array<{ ts: string | null; stream: "stdout" | "stderr" | "tty"; line: string; task?: string; node?: string }> = [];
    let notify: (() => void) | undefined;
    let done = false;
    pushLogLine = (entry) => {
      queue.push(entry);
      notify?.();
      notify = undefined;
    };
    endLogStream = () => {
      done = true;
      notify?.();
      notify = undefined;
    };
    async function* gen() {
      while (!done || queue.length > 0) {
        if (queue.length > 0) {
          yield queue.shift()!;
        } else {
          await new Promise<void>((resolve) => {
            notify = resolve;
          });
        }
      }
    }
    return {
      lines: gen(),
      close: () => {
        logClosed += 1;
        endLogStream?.();
      },
    };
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
  return {
    frame: () => ui.captureCharFrame(),
    key,
    type: async (text: string) => {
      for (const ch of text) {
        ui.mockInput.pressKey(ch);
      }
      await draw();
    },
    draw,
    reads,
    calls,
    editedFiles,
    setEditorWrite: (text: string | undefined) => {
      editorWrite = text;
    },
    setFailNextSave: (val: boolean) => {
      failNextSave = val;
    },
    setConflictNextSave: (val: boolean) => {
      conflictNextSave = val;
    },
    logOpens,
    pushLog: async (entry: { ts: string | null; stream: "stdout" | "stderr" | "tty"; line: string; task?: string; node?: string }) => {
      pushLogLine?.(entry);
      await draw();
    },
    endLogs: async () => {
      endLogStream?.();
      await draw();
    },
    logClosed: () => logClosed,
  };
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
    expect(h.frame()).toContain("n8n-v3");
    expect(h.frame()).toContain("portainer");
    await h.key("TAB");
    expect(h.frame()).toContain("bridge");
    await h.key("TAB");
    expect(h.frame()).toContain("pgdata");
    expect(h.frame()).toContain("measuring");
    await h.key("TAB");
    expect(h.frame()).toContain("181 MB");
    // Nodes, Secrets and Configs come after Images (spec 0114); outside a Swarm they explain why.
    for (const name of ["Nodes", "Secrets", "Configs"]) {
      await h.key("TAB");
      expect(h.frame()).toMatch(new RegExp(`\\[ \\S* ?${name} ?\\]`));
      expect(h.frame()).toContain("is not in a Swarm");
    }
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

  // SPECSFY: SPEC-0087 AC-001 AC-002 US-001 FR-001 FR-003 NFR-001
  test("AC-001/AC-002 l abre o painel de logs ao vivo de serviço, pausa com p, filtra com / e Esc volta preservando a seleção", async () => {
    const h = await fixture(true);
    // Switch to Services collection and open live logs on "api".
    await h.key("TAB");
    expect(h.frame()).toContain("api");
    await h.key("l");
    expect(h.logOpens).toEqual([{ kind: "service", ref: "svc1" }]);

    await h.pushLog({ ts: "2026-12-22T17:10:01.000Z", stream: "stdout", task: "api.1", node: "mgr-1", line: "ready on :8080" });
    await h.pushLog({ ts: "2026-12-22T17:10:02.000Z", stream: "stderr", task: "api.2", node: "wrk-2", line: "upstream timeout" });
    const liveFrame = h.frame();
    expect(liveFrame).toContain("Logs · api");
    expect(liveFrame).toContain("[api.1@mgr-1]");
    expect(liveFrame).toContain("ready on :8080");
    expect(liveFrame).toContain("[api.2@wrk-2]");
    expect(liveFrame).toContain("! upstream timeout");

    // Pause with p, push another line (buffered, not shown yet), then resume.
    await h.key("p");
    await h.pushLog({ ts: "2026-12-22T17:10:03.000Z", stream: "stdout", task: "api.1", node: "mgr-1", line: "buffered line" });
    expect(h.frame()).toContain("paused (1 new)");
    expect(h.frame()).not.toContain("buffered line");
    await h.key("p");
    expect(h.frame()).toContain("buffered line");

    // Filter with / and Enter.
    await h.key("/");
    await h.type("timeout");
    await h.key("RETURN");
    const filteredFrame = h.frame();
    expect(filteredFrame).toContain("upstream timeout");
    expect(filteredFrame).not.toContain("ready on :8080");

    // Esc closes logs and returns to Services with "api" still selected.
    await h.key("ESCAPE");
    expect(h.logClosed()).toBe(1);
    const backFrame = h.frame();
    expect(backFrame).toContain("Services");
    expect(backFrame).toContain("api");
  }, 30_000);

  // SPECSFY: SPEC-0087 AC-004 AC-005 US-002 FR-004 FR-005 FR-006 NFR-002
  test("AC-004/AC-005 na coleção de serviços s escala, r reinicia e x remove com plano e confirmação", async () => {
    const h = await fixture(true);
    await h.key("TAB");
    expect(h.frame()).toContain("api");

    // Scale: press s, replace 3 with 5, press Enter -> dry-run plan -> press s again -> runs.
    await h.key("s");
    expect(h.frame()).toContain("Replicas for api");
    await h.key("BACKSPACE");
    await h.type("5");
    await h.key("RETURN");
    expect(h.calls.at(-1)).toEqual(["docker", "service", "scale", "svc1", "5", "--dry-run", "--json"]);
    expect(h.frame()).toContain("Press s again to scale");
    await h.key("s");
    expect(h.calls.at(-1)).toEqual(["docker", "service", "scale", "svc1", "5", "--json"]);
    expect(h.frame()).toContain("✓");

    // Restart: press r -> dry-run plan -> press r again -> runs.
    await h.key("r");
    expect(h.calls.at(-1)).toEqual(["docker", "service", "restart", "svc1", "--dry-run", "--json"]);
    expect(h.frame()).toContain("Press r again to restart");
    await h.key("r");
    expect(h.calls.at(-1)).toEqual(["docker", "service", "restart", "svc1", "--json"]);
    expect(h.frame()).toContain("✓");

    // Remove: press x -> dry-run plan with --yes -> press x again -> runs.
    await h.key("x");
    expect(h.calls.at(-1)).toEqual(["docker", "service", "remove", "svc1", "--yes", "--dry-run", "--json"]);
    expect(h.frame()).toContain("Press x again to remove");
    await h.key("x");
    expect(h.calls.at(-1)).toEqual(["docker", "service", "remove", "svc1", "--yes", "--json"]);
    expect(h.frame()).toContain("✓");
  }, 30_000);

  // SPECSFY: SPEC-0088 SPEC-0089 AC-002 AC-003 AC-006 AC-007 AC-011 AC-012 US-001 US-002 US-003
  test("T024/T029 coleção Stacks na TUI: seleção (f), mapa (m), detalhe (Enter/l), nova stack (n), editar com base-sha256 e conflito (e), deploy (d+p) e remover (x)", async () => {
    const h = await fixture(true);
    // Tab twice: Containers -> Services -> Stacks.
    await h.key("TAB");
    await h.key("TAB");
    expect(h.frame()).toContain("Stacks");
    expect(h.frame()).toContain("n8n-v3");

    // f opens "Select server stacks", Space toggles n8n-v3, Enter shows candidates, s plans and confirms adopt.
    await h.key("f");
    expect(h.calls.at(-1)).toEqual(["docker", "stack", "candidates", "--json"]);
    expect(h.frame()).toContain("Select server stacks");
    await h.key(" ");
    await h.key("RETURN");
    expect(h.frame()).toContain("/home/luizeof/stacks-internos/n8n-v3/n8n.yaml");
    await h.key("RETURN");
    await h.key("s");
    expect(h.frame()).toContain("adopt n8n-v3");
    await h.key("s");
    expect(h.calls.some((c) => c[1] === "stack" && c[2] === "adopt" && c[3] === "n8n-v3" && c.includes("--yes"))).toBe(true);

    // Enter opens stack detail, m toggles Map panel with service box, external network and diff.
    await h.key("RETURN");
    expect(h.calls.at(-1)).toEqual(["docker", "stack", "show", "n8n-v3", "--json"]);
    expect(h.frame()).toContain("Stack · n8n-v3");
    expect(h.frame()).toContain("n8n-v3_web");
    await h.key("m");
    expect(h.calls.at(-1)).toEqual(["docker", "stack", "graph", "n8n-v3", "--json"]);
    const mapFrame = h.frame();
    expect(mapFrame).toContain("Map · n8n-v3");
    expect(mapFrame).toContain("network_swarm_public (external)");
    expect(mapFrame).toContain("Differences (file vs Swarm)");
    await h.key("m");
    await h.key("l");
    expect(h.logOpens.at(-1)).toEqual({ kind: "service", ref: "svc_n8n_1" });
    await h.key("ESCAPE");
    await h.key("ESCAPE");
    expect(h.frame()).toContain("Stacks");

    // Unmanaged stack (n8n-v3) refuses edit without export.
    await h.key("e");
    expect(h.frame()).toContain("No source file");
    expect(h.calls.some((c) => c[2] === "export")).toBe(false);

    // Managed stack (portainer): edit sends --base-sha256; 409 conflict offers reload on e.
    await h.key("j");
    h.setConflictNextSave(true);
    await h.key("e");
    expect(h.calls.at(-1)).toContain("--base-sha256");
    expect(h.calls.at(-1)).toContain("abc123def456");
    expect(h.frame()).toContain("File changed externally");
    await h.key("e");
    expect(h.frame()).toContain("✓");

    // New stack (n): type "demo", press Enter -> opens editor with template -> saves via docker stack save.
    await h.key("n");
    expect(h.frame()).toContain("New stack name");
    await h.type("demo");
    await h.key("RETURN");
    expect(h.editedFiles.at(-1)?.before).toContain("nginx:alpine");
    expect(h.calls.at(-1)?.slice(0, 5)).toEqual(["docker", "stack", "save", "demo", "--file"]);
    expect(h.frame()).toContain("✓");

    // Deploy (d): shows plan, p toggles --prune, d again runs deploy --prune --yes.
    await h.key("k");
    await h.key("d");
    expect(h.calls.at(-1)).toEqual(["docker", "stack", "deploy", "n8n-v3", "--dry-run", "--json"]);
    expect(h.frame()).toContain("p toggles --prune (off)");
    await h.key("p");
    expect(h.calls.at(-1)).toEqual(["docker", "stack", "deploy", "n8n-v3", "--prune", "--dry-run", "--json"]);
    expect(h.frame()).toContain("p toggles --prune (on)");
    await h.key("d");
    expect(h.calls.at(-1)).toEqual(["docker", "stack", "deploy", "n8n-v3", "--prune", "--yes", "--json"]);
    expect(h.frame()).toContain("✓");

    // Remove (x): shows plan, Tab toggles --delete-file, typing stack name + Enter runs remove --delete-file --yes.
    await h.key("x");
    expect(h.calls.at(-1)).toEqual(["docker", "stack", "remove", "n8n-v3", "--dry-run", "--json"]);
    await h.key("TAB");
    expect(h.calls.at(-1)).toEqual(["docker", "stack", "remove", "n8n-v3", "--delete-file", "--dry-run", "--json"]);
    await h.type("n8n-v3");
    await h.key("RETURN");
    expect(h.calls.at(-1)).toEqual(["docker", "stack", "remove", "n8n-v3", "--delete-file", "--yes", "--json"]);
    expect(h.frame()).toContain("✓");
  }, 30_000);
});
