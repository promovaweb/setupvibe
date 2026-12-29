/**
 * The Tailscale install script run by a real `sh -s` (spec 0118, AC-023):
 * the script arrives on the same stdin the programs of the machine inherit,
 * so a package script that reads stdin must not swallow the rest of it,
 * the entry key included. PATH has only fakes and harmless text tools: no
 * real apt-get, systemctl or tailscale can run.
 */
import { afterEach, beforeEach, expect, test } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildInstallScript, tailscaleRepository } from "../machines/tailscale.ts";

const KEY = "tskey-auth-kFAKE1CNTRL-abcdefFAKE";
let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "sv-install-script-"));
  mkdirSync(join(dir, "bin"));
  for (const tool of ["sh", "grep", "sed", "head", "cat", "sleep", "chmod"]) symlinkSync(Bun.which(tool)!, join(dir, "bin", tool));
  // Every fake drains its stdin, as a package script that asks a question does.
  const fake = (name: string, body: string) => {
    writeFileSync(join(dir, "bin", name), `#!/bin/sh\necho "${name} $*" >> "${dir}/calls"\n${body}\n`);
    chmodSync(join(dir, "bin", name), 0o755);
  };
  for (const name of ["apt-get", "systemctl", "curl", "gpg"]) fake(name, "cat > /dev/null");
  fake("apt-cache", "cat > /dev/null; echo 'tailscale | 1.92.0'");
  fake("tailscale", `case "$1 $2" in
"up --help") cat > /dev/null; echo 'file:' ;;
"up "*) cat > "${dir}/key"; : > "${dir}/up" ;;
*) cat > /dev/null; if [ -e "${dir}/up" ]; then echo '  "BackendState": "Running",'; else echo '  "BackendState": "NeedsLogin",'; fi ;;
esac`);
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

// SPECSFY: SPEC-0118 US-006 FR-011 NFR-001 NFR-002 AC-023
// bash reads a piped script line by line and dash by blocks, as the network delivers them: both leave the rest on stdin.
test.each([["dash", false], ["dash", true], ["bash", false], ["bash", true]] as const)("AC-023 programs that read stdin do not swallow the script nor the key (%s, client installed: %p)", async (shell, installed) => {
  const path = Bun.which(shell);
  if (!path) return;
  const script = buildInstallScript({ system: "debian", codename: "trixie", repo: tailscaleRepository(), key: KEY, upArgv: ["tailscale", "up", "--auth-key=file:/dev/stdin", "--advertise-tags=tag:setupvibe", "--timeout=30s"] });
  // Without the client, the first `command -v tailscale` misses; it answers from then on, as after apt-get.
  const shown = installed ? script : script.replace("if ! command -v tailscale", "if true || ! command -v tailscale");
  const proc = Bun.spawn([path, "-s"], { stdin: "pipe", stdout: "pipe", stderr: "pipe", env: { PATH: join(dir, "bin") } });
  // In pieces, as an SSH session on a slow network.
  for (const piece of shown.split(/(?<=\n)/)) {
    proc.stdin.write(piece);
    await proc.stdin.flush();
    await Bun.sleep(1);
  }
  await proc.stdin.end();
  const [out, err, code] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
  expect({ code, err }).toEqual({ code: 0, err: "" });
  expect(out).toContain("SV:up_rc=0\n");
  expect(out.trimEnd().endsWith("SV:END")).toBe(true);
  expect(readFileSync(join(dir, "key"), "utf8")).toBe(KEY);
  const calls = readFileSync(join(dir, "calls"), "utf8");
  expect(calls).not.toContain("tskey");
  expect(calls.includes("apt-get")).toBe(!installed);
});

// SPECSFY: SPEC-0118 US-006 FR-011 NFR-001 NFR-002 AC-023
test("AC-023 a session that drops while the script is being sent runs nothing", async () => {
  const script = buildInstallScript({ system: "debian", codename: "trixie", repo: tailscaleRepository(), key: KEY, upArgv: ["tailscale", "up", "--auth-key=file:/dev/stdin", "--advertise-tags=tag:setupvibe", "--timeout=30s"] });
  const proc = Bun.spawn([Bun.which("sh")!, "-s"], { stdin: new TextEncoder().encode(script.slice(0, script.indexOf("SV:up_rc"))), stdout: "pipe", stderr: "ignore", env: { PATH: join(dir, "bin") } });
  expect(await new Response(proc.stdout).text()).toBe("");
  expect(await proc.exited).not.toBe(0);
  expect(existsSync(join(dir, "calls"))).toBe(false);
});
