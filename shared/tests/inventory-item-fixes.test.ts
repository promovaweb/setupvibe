import { afterEach, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import development from "../../linux/inventory.json";
import server from "../../server/inventory.json";
import omarchy from "../../omarchy/inventory.json";
import type { Inventory, Item, System } from "../inventory.ts";
import { resolveInstall } from "../inventory.ts";
import type { Cmd, Runner } from "../exec/runner.ts";
import { itemSteps, resolveInstallerUrl } from "../install/methods.ts";
import { agentlyticsNativeStep, ansibleEnvStep, rustscanExtractStep } from "../install/items.ts";

const temps: string[] = [];
const makeTemp = () => {
  const dir = mkdtempSync(join(tmpdir(), "setupvibe-fixes-"));
  temps.push(dir);
  return dir;
};

afterEach(() => {
  while (temps.length) rmSync(temps.pop()!, { recursive: true, force: true });
});

function fakeRunner(handler: (cmd: Cmd) => { code: number; stdout?: string; stderr?: string }): { runner: Runner; calls: Cmd[] } {
  const calls: Cmd[] = [];
  const runner: Runner = {
    dryRun: false,
    exec: async (cmd) => {
      calls.push(cmd);
      const res = handler(cmd);
      return { code: res.code, stdout: res.stdout ?? "", stderr: res.stderr ?? "", durationMs: 1 };
    },
  };
  return { runner, calls };
}

describe("SPEC-0062 inventory item fixes (#69, #70, #71, #72)", () => {
  // SPECSFY: SPEC-0062 AC-001 US-001 FR-001 NFR-001
  test("ansible post-step links ansible-core executables into ~/.local/bin and injects docker[ssh] and requests", async () => {
    const home = makeTemp();
    const venvDir = join(home, ".local", "share", "mise", "installs", "pipx-ansible", "14.6.0~uv~abc123", "ansible");
    const venvBin = join(venvDir, "bin");
    mkdirSync(venvBin, { recursive: true });
    for (const exe of ["python", "ansible", "ansible-playbook", "ansible-galaxy", "ansible-vault", "ansible-community"]) {
      const p = join(venvBin, exe);
      writeFileSync(p, "#!/bin/sh\necho ok\n");
      chmodSync(p, 0o755);
    }

    const { runner, calls } = fakeRunner((cmd) => {
      if (cmd.argv[1] === "where" && cmd.argv[2]?.startsWith("pipx:ansible@")) {
        return { code: 0, stdout: `${join(home, ".local", "share", "mise", "installs", "pipx-ansible", "14.6.0~uv~abc123")}\n` };
      }
      return { code: 0, stdout: "ok\n" };
    });

    const step = ansibleEnvStep(home, "debian", "14.6.0");
    expect(step.id).toBe("ansible:env");
    await step.action!(runner);

    const uvCall = calls.find((c) => c.argv.includes("pip") && c.argv.includes("install") && c.argv.includes("docker[ssh]") && c.argv.includes("requests"));
    expect(uvCall).toBeDefined();
    expect(uvCall!.argv).toContain(join(venvBin, "python"));

    for (const exe of ["ansible", "ansible-playbook", "ansible-galaxy", "ansible-vault"]) {
      const link = join(home, ".local", "bin", exe);
      expect(lstatSync(link).isSymbolicLink()).toBe(true);
      expect(readlinkSync(link)).toBe(join(venvBin, exe));
    }

    const dev = development as Inventory;
    const ansibleItem = dev.items.find((i) => i.id === "ansible")!;
    const steps = itemSteps(ansibleItem, "debian", { arch: "x64", inventory: dev, home });
    expect(steps.map((s) => s.id)).toEqual(["ansible", "ansible:env"]);
  });

  // SPECSFY: SPEC-0062 AC-002 US-001 FR-001 NFR-001
  test("ansible post-step replaces existing symlinks idempotently and applies to server inventory", async () => {
    const home = makeTemp();
    const installDir = join(home, ".local", "share", "mise", "installs", "pipx-ansible", "14.6.0");
    const venvBin = join(installDir, "bin");
    mkdirSync(venvBin, { recursive: true });
    for (const exe of ["python", "ansible", "ansible-playbook"]) {
      writeFileSync(join(venvBin, exe), "#!/bin/sh\necho ok\n");
      chmodSync(join(venvBin, exe), 0o755);
    }

    const { runner } = fakeRunner((cmd) => {
      if (cmd.argv[1] === "where") return { code: 0, stdout: `${installDir}\n` };
      return { code: 0, stdout: "ok\n" };
    });

    const step = ansibleEnvStep(home, "debian", "14.6.0");
    await step.action!(runner);
    await step.action!(runner);
    expect(readlinkSync(join(home, ".local", "bin", "ansible"))).toBe(join(venvBin, "ansible"));

    const srv = server as Inventory;
    const srvAnsible = srv.items.find((i) => i.id === "ansible")!;
    const steps = itemSteps(srvAnsible, "debian", { arch: "x64", inventory: srv, home });
    expect(steps.map((s) => s.id)).toEqual(["ansible", "ansible:env"]);
  });

  // SPECSFY: SPEC-0062 AC-003 US-001 FR-001 NFR-001
  test("ansible post-step fails clearly when venv bin is missing or uv pip install fails", async () => {
    const home = makeTemp();
    const step = ansibleEnvStep(home, "debian", "14.6.0");
    const { runner: missingRunner } = fakeRunner(() => ({ code: 1, stderr: "not found" }));
    await expect(step.action!(missingRunner)).rejects.toThrow(/venv bin directory not found/i);

    const installDir = join(home, ".local", "share", "mise", "installs", "pipx-ansible", "14.6.0");
    const venvBin = join(installDir, "bin");
    mkdirSync(venvBin, { recursive: true });
    writeFileSync(join(venvBin, "python"), "#!/bin/sh\n");
    const { runner: failingUvRunner } = fakeRunner((cmd) => {
      if (cmd.argv[1] === "where") return { code: 0, stdout: `${installDir}\n` };
      return { code: 1, stderr: "network error" };
    });
    await expect(step.action!(failingUvRunner)).rejects.toThrow(/Failed to install ansible extras/i);
  });

  test("ansible post-step rebuilds an installed ansible that does not start, with the Python of the item", async () => {
    const home = makeTemp();
    const installDir = join(home, ".local", "share", "mise", "installs", "pipx-ansible", "14.6.0");
    mkdirSync(join(installDir, "bin"), { recursive: true });
    for (const exe of ["python", "ansible"]) writeFileSync(join(installDir, "bin", exe), "#!/bin/sh\n");
    const run = async (heals: boolean) => {
      let starts = false;
      const { runner, calls } = fakeRunner((cmd) => {
        if (cmd.argv[1] === "where") return { code: 0, stdout: `${installDir}\n` };
        if (cmd.argv.includes("--force")) starts = heals;
        if (cmd.argv[1] === "--version") return { code: starts ? 0 : 1, stderr: starts ? "" : "Traceback\nAttributeError: _is_type" };
        return { code: 0 };
      });
      const steps = itemSteps((development as Inventory).items.find((i) => i.id === "ansible")!, "debian", { arch: "x64", inventory: development as Inventory, home });
      return { done: steps.find((s) => s.id === "ansible:env")!.action!(runner), calls };
    };

    const healed = await run(true);
    await healed.done;
    const rebuild = healed.calls.find((c) => c.argv.includes("--force"))!;
    expect(rebuild.argv.slice(1)).toEqual(["install", "--force", "--yes", "pipx:ansible@14.6.0"]);
    expect(rebuild.env?.UV_PYTHON).toBe("3.14");

    await expect((await run(false)).done).rejects.toThrow(/does not start.*_is_type/is);
  });

  // SPECSFY: SPEC-0062 AC-004 US-001 FR-002 NFR-001
  test("rustscan post-step extracts nested .tar.gz and links binary to ~/.local/bin/rustscan", async () => {
    const home = makeTemp();
    const installDir = join(home, ".local", "share", "mise", "installs", "github-bee-san-rust-scan", "2.4.1");
    mkdirSync(installDir, { recursive: true });

    // Create a real .tar.gz containing a fake rustscan binary and name it `x86_64` like mise does
    const srcDir = makeTemp();
    const fakeBin = join(srcDir, "rustscan");
    writeFileSync(fakeBin, "#!/bin/sh\necho 'rustscan 2.4.1'\n");
    chmodSync(fakeBin, 0o755);
    const tarRes = Bun.spawnSync(["tar", "-czf", join(installDir, "x86_64"), "-C", srcDir, "rustscan"]);
    expect(tarRes.exitCode).toBe(0);

    const { runner } = fakeRunner((cmd) => {
      if (cmd.argv[1] === "where" && cmd.argv[2]?.startsWith("github:bee-san/RustScan@")) {
        return { code: 0, stdout: `${installDir}\n` };
      }
      const real = Bun.spawnSync(cmd.argv, { stdout: "pipe", stderr: "pipe" });
      return { code: real.exitCode, stdout: real.stdout.toString(), stderr: real.stderr.toString() };
    });

    const step = rustscanExtractStep(home, "debian", "2.4.1");
    expect(step.id).toBe("rustscan:extract");
    await step.action!(runner);

    const extracted = join(installDir, "rustscan");
    expect(existsSync(extracted)).toBe(true);
    expect(readFileSync(extracted, "utf8")).toContain("rustscan 2.4.1");
    const link = join(home, ".local", "bin", "rustscan");
    expect(lstatSync(link).isSymbolicLink()).toBe(true);
    expect(readlinkSync(link)).toBe(extracted);

    const dev = development as Inventory;
    const rustscanItem = dev.items.find((i) => i.id === "rustscan")!;
    const steps = itemSteps(rustscanItem, "debian", { arch: "x64", inventory: dev, home });
    expect(steps.map((s) => s.id)).toEqual(["rustscan", "rustscan:extract"]);
  });

  // SPECSFY: SPEC-0062 AC-005 US-001 FR-002 NFR-001
  test("rustscan post-step is idempotent when binary is already extracted (non-gzip)", async () => {
    const home = makeTemp();
    const installDir = join(home, ".local", "share", "mise", "installs", "github-bee-san-rust-scan", "2.4.1");
    mkdirSync(installDir, { recursive: true });
    const binPath = join(installDir, "rustscan");
    writeFileSync(binPath, "#!/bin/sh\necho 'rustscan 2.4.1'\n");
    chmodSync(binPath, 0o755);

    const { runner, calls } = fakeRunner((cmd) => {
      if (cmd.argv[1] === "where") return { code: 0, stdout: `${installDir}\n` };
      return { code: 0 };
    });

    const step = rustscanExtractStep(home, "debian", "2.4.1");
    await step.action!(runner);
    expect(calls.some((c) => c.argv[0] === "tar")).toBe(false);
    expect(readlinkSync(join(home, ".local", "bin", "rustscan"))).toBe(binPath);
  });

  // SPECSFY: SPEC-0062 AC-006 US-001 FR-002 NFR-001
  test("rustscan post-step fails clearly when install directory or binary/archive is missing", async () => {
    const home = makeTemp();
    const step = rustscanExtractStep(home, "debian", "2.4.1");
    const { runner: missingDir } = fakeRunner(() => ({ code: 1 }));
    await expect(step.action!(missingDir)).rejects.toThrow(/install directory not found/i);

    const emptyDir = join(home, ".local", "share", "mise", "installs", "github-bee-san-rust-scan", "2.4.1");
    mkdirSync(emptyDir, { recursive: true });
    const { runner: emptyRunner } = fakeRunner(() => ({ code: 0, stdout: `${emptyDir}\n` }));
    await expect(step.action!(emptyRunner)).rejects.toThrow(/binary or gzip archive not found/i);
  });

  // SPECSFY: SPEC-0062 AC-007 US-001 FR-003 NFR-001
  test("agentlytics post-step runs prebuild-install when better_sqlite3.node is missing", async () => {
    const home = makeTemp();
    const installDir = join(home, ".local", "share", "mise", "installs", "npm-agentlytics", "0.2.13~aube~deadbeef");
    const sqliteDir = join(installDir, "node_modules", ".mise", "better-sqlite3@12.11.1", "node_modules", "better-sqlite3");
    const prebuildDir = join(installDir, "node_modules", ".mise", "prebuild-install@7.1.3", "node_modules", "prebuild-install");
    mkdirSync(sqliteDir, { recursive: true });
    mkdirSync(prebuildDir, { recursive: true });
    writeFileSync(join(prebuildDir, "bin.js"), "// prebuild\n");

    const { runner, calls } = fakeRunner((cmd) => {
      if (cmd.argv[1] === "where" && cmd.argv[2]?.startsWith("npm:agentlytics@")) {
        return { code: 0, stdout: `${installDir}\n` };
      }
      return { code: 0, stdout: "ok\n" };
    });

    const step = agentlyticsNativeStep(home, "debian", "0.2.13");
    expect(step.id).toBe("agentlytics:native");
    await step.action!(runner);

    const prebuildCall = calls.find((c) => c.argv.includes(join(prebuildDir, "bin.js")));
    expect(prebuildCall).toBeDefined();
    expect(prebuildCall!.argv).toContain(sqliteDir);

    const dev = development as Inventory;
    const item = dev.items.find((i) => i.id === "agentlytics")!;
    const steps = itemSteps(item, "debian", { arch: "x64", inventory: dev, home });
    expect(steps.map((s) => s.id)).toEqual(["agentlytics", "agentlytics:native"]);
  });

  // SPECSFY: SPEC-0062 AC-008 US-001 FR-003 NFR-001
  test("agentlytics post-step skips when better_sqlite3.node exists and falls back to npm rebuild otherwise", async () => {
    const home = makeTemp();
    const installDir = join(home, ".local", "share", "mise", "installs", "npm-agentlytics", "0.2.13");
    const sqliteDir = join(installDir, "node_modules", "better-sqlite3");
    mkdirSync(sqliteDir, { recursive: true });

    const { runner, calls } = fakeRunner((cmd) => {
      if (cmd.argv[1] === "where") return { code: 0, stdout: `${installDir}\n` };
      return { code: 0, stdout: "rebuilt\n" };
    });

    const step = agentlyticsNativeStep(home, "debian", "0.2.13");
    await step.action!(runner);
    expect(calls.some((c) => c.argv.includes("npm") && c.argv.includes("rebuild"))).toBe(true);

    mkdirSync(join(sqliteDir, "build", "Release"), { recursive: true });
    writeFileSync(join(sqliteDir, "build", "Release", "better_sqlite3.node"), "binary");
    const before = calls.length;
    await step.action!(runner);
    expect(calls.slice(before).some((c) => c.argv.includes("npm") || c.argv.includes("node"))).toBe(false);
  });

  // SPECSFY: SPEC-0062 AC-009 US-001 FR-003 NFR-001
  test("agentlytics verify command reads installed package.json without launching interactive program", () => {
    const dev = development as Inventory;
    const item = dev.items.find((i) => i.id === "agentlytics")!;
    expect(item.verify.command).not.toContain("agentlytics --version");
    expect(item.verify.command).not.toMatch(/\bagentlytics\s*$/);
    expect(item.verify.command).toContain("package.json");
    expect(item.verify.command).toContain("node -e");
  });

  // SPECSFY: SPEC-0062 AC-010 US-002 FR-004 NFR-001
  test("resolveInstallerUrl substitutes {os} and {arch}, and no inventory installer URL leaves unresolved braces", () => {
    const dev = development as Inventory;
    const agy = dev.items.find((i) => i.id === "antigravity")!;
    const entry = resolveInstall(agy, "debian")!;
    expect(resolveInstallerUrl(entry.url!, agy, "debian", "x64")).toEndWith("/manifests/linux_amd64.json");
    expect(resolveInstallerUrl(entry.url!, agy, "debian", "arm64")).toEndWith("/manifests/linux_arm64.json");
    expect(resolveInstallerUrl(entry.url!, agy, "macos", "arm64")).toEndWith("/manifests/darwin_arm64.json");
    expect(resolveInstallerUrl(entry.url!, agy, "macos", "x64")).toEndWith("/manifests/darwin_amd64.json");

    for (const inv of [development, server, omarchy] as Inventory[]) {
      for (const item of inv.items) {
        for (const system of inv.systems) {
          const e = resolveInstall(item, system);
          if (e?.method !== "installer" || !e.url) continue;
          for (const arch of ["x64", "arm64"]) {
            const resolved = resolveInstallerUrl(e.url, item, system as System, arch);
            expect(resolved, `${inv.edition}:${item.id}:${system}:${arch}`).not.toContain("{");
            expect(resolved, `${inv.edition}:${item.id}:${system}:${arch}`).not.toContain("}");
          }
        }
      }
    }
  });

  // SPECSFY: SPEC-0062 AC-011 US-002 FR-004 NFR-001
  test("antigravity manifest-sha512 downloads manifest, verifies sha512, extracts agy and runs agy install", async () => {
    const home = makeTemp();
    const srcDir = makeTemp();
    const fakeAgy = join(srcDir, "antigravity");
    writeFileSync(fakeAgy, "#!/bin/sh\necho 'agy 1.5.27'\n");
    chmodSync(fakeAgy, 0o755);
    const tarPath = join(srcDir, "cli_linux_x64.tar.gz");
    expect(Bun.spawnSync(["tar", "-czf", tarPath, "-C", srcDir, "antigravity"]).exitCode).toBe(0);
    const tarBytes = readFileSync(tarPath);
    const sha512 = createHash("sha512").update(tarBytes).digest("hex");

    const srv = Bun.serve({
      port: 0,
      fetch(req) {
        const u = new URL(req.url);
        if (u.pathname === "/manifests/linux_amd64.json") {
          return Response.json({ version: "1.5.27", url: `${u.origin}/cli_linux_x64.tar.gz`, sha512 });
        }
        if (u.pathname === "/cli_linux_x64.tar.gz") {
          return new Response(tarBytes, { headers: { "content-type": "application/gzip" } });
        }
        return new Response("not found", { status: 404 });
      },
    });

    try {
      const dev = development as Inventory;
      const agy = structuredClone(dev.items.find((i) => i.id === "antigravity")!) as Item;
      agy.install.unix!.url = `${srv.url.origin}/manifests/{os}_{arch}.json`;
      const steps = itemSteps(agy, "debian", { arch: "x64", inventory: dev, home });
      expect(steps).toHaveLength(1);
      expect(steps[0]!.description).toContain("/manifests/linux_amd64.json");
      expect(steps[0]!.description).not.toContain("{os}");

      const { runner, calls } = fakeRunner((cmd) => {
        if (cmd.argv[0] === "tar") {
          const real = Bun.spawnSync(cmd.argv, { stdout: "pipe", stderr: "pipe" });
          return { code: real.exitCode, stdout: real.stdout.toString(), stderr: real.stderr.toString() };
        }
        return { code: 0, stdout: "installed\n" };
      });

      await steps[0]!.action!(runner);
      const installed = join(home, ".local", "bin", "agy");
      expect(existsSync(installed)).toBe(true);
      expect(readFileSync(installed, "utf8")).toContain("agy 1.5.27");
      const agyInstallCall = calls.find((c) => c.argv[0] === installed && c.argv[1] === "install");
      expect(agyInstallCall?.argv).toEqual([installed, "install", "--skip-aliases", "--skip-path"]);
    } finally {
      srv.stop(true);
    }
  });

  // SPECSFY: SPEC-0062 AC-012 US-002 FR-004 NFR-001
  test("antigravity manifest-sha512 rejects wrong sha512 or non-HTTPS payload URL before installing agy", async () => {
    const home = makeTemp();
    const payload = new Uint8Array([1, 2, 3, 4]);
    const wrongSha512 = "0".repeat(128);
    let mode: "wrong-hash" | "insecure-url" = "wrong-hash";

    const srv = Bun.serve({
      port: 0,
      fetch(req) {
        const u = new URL(req.url);
        if (u.pathname === "/manifests/linux_amd64.json") {
          if (mode === "insecure-url") {
            return Response.json({ version: "1.5.27", url: "http://evil.example.com/cli.tar.gz", sha512: wrongSha512 });
          }
          return Response.json({ version: "1.5.27", url: `${u.origin}/cli_linux_x64.tar.gz`, sha512: wrongSha512 });
        }
        return new Response(payload);
      },
    });

    try {
      const dev = development as Inventory;
      const agy = structuredClone(dev.items.find((i) => i.id === "antigravity")!) as Item;
      agy.install.unix!.url = `${srv.url.origin}/manifests/{os}_{arch}.json`;
      const steps = itemSteps(agy, "debian", { arch: "x64", inventory: dev, home });
      const { runner } = fakeRunner(() => ({ code: 0 }));

      await expect(steps[0]!.action!(runner)).rejects.toThrow(/checksum|sha512/i);
      expect(existsSync(join(home, ".local", "bin", "agy"))).toBe(false);

      mode = "insecure-url";
      await expect(steps[0]!.action!(runner)).rejects.toThrow(/invalid payload URL/i);
      expect(existsSync(join(home, ".local", "bin", "agy"))).toBe(false);
    } finally {
      srv.stop(true);
    }
  });
});
