/**
 * `tailscale login --url-only` of the Remote edition (spec 0034, FR-007,
 * AC-015): the pairing starts without `--qr` and without waiting for the
 * approval, the envelope carries `auth_url`, and the command does not exist
 * on Server, Linux and Omarchy, the same as the login key of the TUI.
 *
 * A fake `tailscale` on PATH answers `status --json` with NeedsLogin and
 * `up --json` with the login URL, then keeps running like the real client
 * waiting for the approval; it writes each argv to a file.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { tmpdir } from "node:os";
import { AppError } from "../core/app/errors";
import { ExitCode } from "../core/app/exit-codes";
import { withEdition, type EditionId } from "../core/app/edition";
import { root } from "../core/cli/commands";
import type { Command, Context, Result } from "../core/cli/registry";
import * as remoteTailscale from "../commands/remote-tailscale";

// Read through the module so a missing export fails the assertion, not the import.
const tailscaleLoginDeps = (remoteTailscale as { tailscaleLoginDeps?: { elevate: (argv: string[]) => string[] } }).tailscaleLoginDeps;

let dir: string;
const saved = { path: process.env.PATH, deps: { ...(tailscaleLoginDeps ?? {}) } };

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "sv-ts-login-"));
  const log = join(dir, "argv.log");
  const script = `#!/bin/sh
echo "$@" >> "${log}"
case "$1" in
  status) echo '{"BackendState":"NeedsLogin","AuthURL":"","Self":null,"Peer":{}}'; exit 0 ;;
  serve) echo '{}'; exit 0 ;;
  up) echo '{"BackendState":"NeedsLogin","AuthURL":"https://login.tailscale.com/a/abc123","QR":"data:image/png;base64,AAAA"}'; sleep 30; exit 0 ;;
esac
exit 0
`;
  writeFileSync(join(dir, "tailscale"), script);
  chmodSync(join(dir, "tailscale"), 0o755);
  process.env.PATH = `${dir}${delimiter}${saved.path}`;
  // No sudo in the test: the fake client runs as the current user.
  if (tailscaleLoginDeps) tailscaleLoginDeps.elevate = (argv: string[]) => argv;
});
afterEach(() => {
  if (tailscaleLoginDeps) Object.assign(tailscaleLoginDeps, saved.deps);
  process.env.PATH = saved.path;
  rmSync(dir, { recursive: true, force: true });
});

function find(id: EditionId, path: string[]): Command | undefined {
  return withEdition(id, () => {
    let c: Command | undefined = root;
    for (const name of path) c = c?.subcommands?.find((s) => s.name === name);
    return c;
  });
}

describe("tailscale login --url-only", () => {
  // SPECSFY: SPEC-0034 AC-015 US-005 FR-007
  test("AC-015 na remote devolve auth_url sem QR e sem esperar; nas outras edições o login não existe", async () => {
    const login = find("remote", ["tailscale", "login"]);
    expect(login?.options?.some((o) => o.name === "--url-only")).toBe(true);
    // Spec 0049 (DEC-001): the login exists in the four editions with the service and in none of the others.
    for (const id of ["server", "linux", "omarchy"] as const) expect(find(id, ["tailscale", "login"]), id).toBeDefined();
    for (const id of ["macos", "windows", "wsl"] as const) expect(find(id, ["tailscale", "login"]), id).toBeUndefined();

    const ctx: Context = { args: [], options: { "url-only": true }, json: true, path: ["tailscale", "login"], stdout: () => {}, stderr: () => {}, interactive: false };
    const started = Date.now();
    let result: Result | undefined;
    try {
      result = (await withEdition("remote", () => login!.run!(ctx))) as Result;
    } catch (error) {
      if (error instanceof AppError) throw new Error(`exit ${error.code}: ${error.message}`);
      throw error;
    }
    expect(Date.now() - started).toBeLessThan(10_000);
    expect(result.code ?? ExitCode.SUCCESS).toBe(ExitCode.SUCCESS);
    expect(result.data).toEqual({ auth_url: "https://login.tailscale.com/a/abc123" });
    const calls = existsSync(join(dir, "argv.log")) ? readFileSync(join(dir, "argv.log"), "utf8") : "";
    const up = calls.split("\n").find((line) => line.startsWith("up"));
    expect(up).toBeDefined();
    expect(up).not.toContain("--qr");
  }, 20_000);
});
