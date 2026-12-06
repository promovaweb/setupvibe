import "../../../linux/src/edition.ts";
/** Verifies diagnostic health, redaction and MCP parity. */
import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { collectDoctorChecks, doctorCommand } from "../../core/cli/commands/doctor.ts";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE, paths } from "../../core/config/paths.ts";
import { setCredential } from "../../core/config/credentials.ts";
import { privateAccess } from "../../system/private-access.ts";
import { expectPrivateFile, grantPublicRead, privateTempDir } from "./permissions.ts";
import { ExitCode } from "../../core/app/exit-codes.ts";
import type { Context } from "../../core/cli/registry.ts";

let dir: string;
let home: string | undefined;
let key: string | undefined;
beforeEach(() => {
  home = process.env[HOME_VARIABLE]; key = process.env[MASTER_KEY_VARIABLE];
  dir = privateTempDir("doctor-"); process.env[HOME_VARIABLE] = dir; delete process.env[MASTER_KEY_VARIABLE];
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  if (home === undefined) delete process.env[HOME_VARIABLE]; else process.env[HOME_VARIABLE] = home;
  if (key === undefined) delete process.env[MASTER_KEY_VARIABLE]; else process.env[MASTER_KEY_VARIABLE] = key;
});
test("fresh installation only warns; old Bun and loose permissions fail", () => {
  const data = collectDoctorChecks({ version: "1.4.4", stdin: false, stdout: false });
  expect(data.ok).toBe(true);
  expect(data.checks.find((c) => c.name === "master-key")?.detail).toBe("none");
  expect(collectDoctorChecks({ version: "1.4.3", stdin: true, stdout: true }).ok).toBe(false);
  grantPublicRead(dir);
  expect(collectDoctorChecks().checks.find((c) => c.name === "directory")?.status).toBe("fail");
});
test.skipIf(process.platform !== "win32")("read access granted to Everyone on the parent makes the child folder and file public", () => {
  grantPublicRead(dir);
  const child = join(dir, "child");
  const file = join(child, "file");
  mkdirSync(child);
  writeFileSync(file, "");
  const publicAcl = { ok: false, missing: false, detail: "ACL grants access to another identity" };
  expect(privateAccess(child, 0o700)).toEqual(publicAcl);
  expect(privateAccess(file, 0o600)).toEqual(publicAcl);
  expect(() => expectPrivateFile(file)).toThrow(/Unexpected access: S-1-1-0/);
});
test("private access reports the POSIX mode or a missing path without changing it", () => {
  expect(privateAccess(join(dir, "missing"), 0o700)).toEqual({ ok: false, missing: true, detail: "missing" });
  if (process.platform === "win32") return;
  const file = join(dir, "file");
  writeFileSync(file, "", { mode: 0o600 });
  expect(privateAccess(file, 0o600)).toEqual({ ok: true, missing: false, detail: "600" });
  expect(privateAccess(file, 0o700).ok).toBe(false);
});
// SPECSFY: SPEC-0001 AC-012 US-004 FR-004 NFR-001 NFR-002
test("corrupt settings and undecryptable vault fail without exposing content", async () => {
  setCredential("test.token", "private-token-value");
  const original = readFileSync(paths.credentials(), "utf8");
  expect(collectDoctorChecks().ok).toBe(true);
  writeFileSync(paths.settings(), "private-invalid-json");
  process.env[MASTER_KEY_VARIABLE] = "00".repeat(32);
  const data = collectDoctorChecks();
  expect(data.ok).toBe(false);
  expect(data.checks.find((c) => c.name === "credentials")?.status).toBe("fail");
  expect(JSON.stringify(data)).not.toContain("private");
  expect(readFileSync(paths.credentials(), "utf8")).toBe(original);
  const result = await doctorCommand.run!({} as Context);
  expect(result.code).toBe(ExitCode.CONFIG);
  expect(result.text).toContain("✗ settings");
});
test("CLI doctor reports TTY warnings and fails while init or settings are broken", () => {
  const run = () => Bun.spawnSync([process.execPath, "run", "linux/src/main.ts", "doctor", "--json"], {
    env: { ...process.env }, stdin: "ignore",
  });
  const pending = run();
  // SetupVibe adds its findings: without init the doctor fails with CONFIG.
  expect(pending.exitCode).toBe(ExitCode.CONFIG);
  const data = JSON.parse(pending.stdout.toString()).data;
  expect(data.findings.find((f: { id: string }) => f.id === "init").level).toBe("fail");
  for (const name of ["stdin", "stdout"]) expect(data.runtime.find((c: { name: string }) => c.name === name).status).toBe("warn");
  writeFileSync(paths.settings(), "invalid");
  const failure = run();
  expect(failure.exitCode).toBe(ExitCode.CONFIG);
  expect(JSON.parse(failure.stdout.toString()).data.ok).toBe(false);
});
