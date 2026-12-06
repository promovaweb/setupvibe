/**
 * The sudo password inside the process of a command (spec 0036, FR-003,
 * FR-004 and FR-007): the service passes it on an inherited pipe (fd 3,
 * announced by SETUPVIBE_SUDO_FD), the process reads it once, closes the
 * descriptor, drops the variable and runs each sudo step with
 * `sudo -S -k -p ''`, the password line first on stdin. Without the variable
 * (the CLI and the TUI) nothing changes.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { join } from "node:path";
import { activeSudoSecret, clearSudoSecret, loadSudoSecret, sudoSecret, SUDO_FD_ENV } from "../exec/sudo-secret";
import { finalArgv, spawnPlan } from "../exec/runner";
import { ensureSudo } from "../commands/execute";
import { tailscaleLoginDeps } from "../commands/remote-tailscale";

const SECRET = "Senha-Do-Sudo-0036";
const ROOT = join(import.meta.dir, "..", "..");

afterEach(() => clearSudoSecret());

/** Runs a small script in a child with the secret on fd 3, as the service does. */
async function childWithFd3(script: string, secret = SECRET) {
  const proc = Bun.spawn([process.execPath, "-e", script], {
    cwd: ROOT,
    stdio: ["ignore", "pipe", "pipe", "pipe"],
    env: { ...process.env, [SUDO_FD_ENV]: "3" },
  });
  const fd = (proc as unknown as { stdio: unknown[] }).stdio[3] as number;
  const { writeSync, closeSync } = await import("node:fs");
  writeSync(fd, `${secret}\n`);
  closeSync(fd);
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  return { out, err, code };
}

describe("senha do sudo no processo do command", () => {
  // SPECSFY: SPEC-0036 AC-010 US-001 FR-003 FR-007 NFR-001
  test("AC-010 lê o fd 3, usa sudo -S -k -p '' com a senha antes do input e descarta a senha com sudo sem senha", async () => {
    const script = `
      const { loadSudoSecret, sudoSecret } = await import("./shared/exec/sudo-secret.ts");
      const { spawnPlan } = await import("./shared/exec/runner.ts");
      const { fstatSync } = await import("node:fs");
      const loaded = loadSudoSecret();
      let closed = false;
      try { fstatSync(3); } catch { closed = true; }
      const plan = spawnPlan({ argv: ["apt-get", "install", "-y", "git"], sudo: true, input: "data" }, false, sudoSecret());
      console.log(JSON.stringify({ loaded, closed, env: process.env.${SUDO_FD_ENV} ?? null, argv: plan.argv, input: plan.input }));
    `;
    const child = await childWithFd3(script);
    expect(child.code, child.err).toBe(0);
    const result = JSON.parse(child.out.trim());
    expect(result.loaded).toBe(true);
    expect(result.closed).toBe(true);
    expect(result.env).toBeNull();
    expect(result.argv.slice(0, 6)).toEqual(["sudo", "-S", "-k", "-p", "", "env"]);
    expect(result.argv.slice(-4)).toEqual(["apt-get", "install", "-y", "git"]);
    expect(result.argv.join(" ")).not.toContain(SECRET);
    expect(result.input).toBe(`${SECRET}\ndata`);

    // A sudo that does not ask for a password would leave the line on the stdin of the command: drop it.
    loadSudoSecret({ [SUDO_FD_ENV]: "9" }, () => `${SECRET}\n`);
    expect(sudoSecret()).toBe(SECRET);
    expect(activeSudoSecret(() => 0)).toBeUndefined();
    expect(sudoSecret()).toBeUndefined();
    expect(spawnPlan({ argv: ["true"], sudo: true }, false, activeSudoSecret(() => 0)).argv.slice(0, 2)).toEqual(["sudo", "-n"]);

    // executePlan checks the loaded password once with the same flags and never on argv.
    loadSudoSecret({ [SUDO_FD_ENV]: "9" }, () => `${SECRET}\n`);
    const probes: Array<{ argv: string[]; input?: string }> = [];
    const ok = ensureSudo(false, (argv, _inherit, input) => (probes.push({ argv, input }), argv.includes("-n") ? 1 : 0));
    expect(ok).toBeUndefined();
    expect(probes.map((p) => p.argv)).toEqual([["sudo", "-n", "true"], ["sudo", "-S", "-k", "-p", "", "true"]]);
    expect(probes[1]!.input).toBe(`${SECRET}\n`);
    const wrong = ensureSudo(false, (argv) => (argv.includes("-n") ? 1 : 1));
    expect(wrong).toContain("sudo");

    // The Tailscale login by URL elevates with the same flags and feeds the password on stdin.
    loadSudoSecret({ [SUDO_FD_ENV]: "9" }, () => `${SECRET}\n`);
    activeSudoSecret(() => 1); // as if sudo -n true failed: the tests never run the sudo of this machine
    const elevated = tailscaleLoginDeps.elevate(["tailscale", "up", "--json"]);
    if (process.getuid?.() !== 0) {
      expect(elevated.slice(0, 6)).toEqual(["sudo", "-S", "-k", "-p", "", "--"]);
      expect(tailscaleLoginDeps.input(elevated)).toBe(`${SECRET}\n`);
    }
  });

  // SPECSFY: SPEC-0036 AC-011 US-001 FR-003 NFR-001
  test("AC-011 o passo com input recebe a senha do sudo antes do input, e o stdin_secret segue no stdin do processo", async () => {
    const script = `
      const { loadSudoSecret, sudoSecret } = await import("./shared/exec/sudo-secret.ts");
      const { spawnPlan } = await import("./shared/exec/runner.ts");
      loadSudoSecret();
      const stdin = await Bun.stdin.text();
      const plan = spawnPlan({ argv: ["chpasswd"], sudo: true, input: "ana:" + stdin.trim() + "\\n" }, false, sudoSecret());
      console.log(JSON.stringify({ stdin, input: plan.input }));
    `;
    const proc = Bun.spawn([process.execPath, "-e", script], {
      cwd: ROOT,
      stdio: [new TextEncoder().encode("Senha-Da-Ana\n"), "pipe", "pipe", "pipe"],
      env: { ...process.env, [SUDO_FD_ENV]: "3" },
    });
    const fd = (proc as unknown as { stdio: unknown[] }).stdio[3] as number;
    const { writeSync, closeSync } = await import("node:fs");
    writeSync(fd, `${SECRET}\n`);
    closeSync(fd);
    const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
    expect(code, err).toBe(0);
    const result = JSON.parse(out.trim());
    expect(result.stdin).toBe("Senha-Da-Ana\n");
    expect(result.input).toBe(`${SECRET}\nana:Senha-Da-Ana\n`);
  });

  // SPECSFY: SPEC-0036 AC-017 US-002 FR-004 NFR-003
  test("AC-017 sem SETUPVIBE_SUDO_FD, ou com valor abaixo de 3, nada é lido e o argv continua sudo -n", () => {
    let reads = 0;
    const read = () => (reads++, `${SECRET}\n`);
    expect(loadSudoSecret({}, read)).toBe(false);
    for (const value of ["0", "1", "2", "-3", "abc", "3x"]) expect(loadSudoSecret({ [SUDO_FD_ENV]: value }, read)).toBe(false);
    expect(reads).toBe(0);
    expect(sudoSecret()).toBeUndefined();
    const cmd = { argv: ["apt-get", "update"], sudo: true, input: "x" };
    expect(finalArgv(cmd, false).slice(0, 2)).toEqual(["sudo", "-n"]);
    const plan = spawnPlan(cmd, false, undefined);
    expect(plan.argv.slice(0, 2)).toEqual(["sudo", "-n"]);
    expect(plan.input).toBe("x");
    expect(spawnPlan({ argv: ["id"], sudo: true }, true, SECRET)).toEqual({ argv: ["id"], input: undefined });
    expect(spawnPlan({ argv: ["id"] }, false, SECRET)).toEqual({ argv: ["id"], input: undefined });
    // The terminal path of ensureSudo is the one of today: sudo -n true, then sudo -v in a terminal.
    const probes: string[][] = [];
    ensureSudo(true, (argv) => (probes.push(argv), argv.includes("-n") ? 1 : 0));
    if (process.platform !== "win32" && process.getuid?.() !== 0) expect(probes).toEqual([["sudo", "-n", "true"], ["sudo", "-v", "-p", "[setupvibe] sudo password for %u: "]]);
    if (process.getuid?.() !== 0) expect(tailscaleLoginDeps.elevate(["tailscale", "up"]).slice(0, 3)).toEqual(["sudo", "-n", "--"]);
  });
});
