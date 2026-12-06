/**
 * Locates and queries the local Tailscale client without opening its
 * graphical interface.
 *
 * On macOS the App Store and standalone packages ship the client inside
 * /Applications/Tailscale.app, and the `tailscale` launcher in PATH can open
 * the app even for a version query. The bundled executable answers in CLI
 * mode with TAILSCALE_BE_CLI=1, and only after the app runs in the session;
 * `clientReady` checks that with lsappinfo first. A standalone CLI, such as
 * the Homebrew formula, is used as is. Other systems use `tailscale` from
 * PATH. Every query goes through a Runner, so tests replay recorded output.
 */
import { realpathSync } from "node:fs";
import { posix } from "node:path";
import { realRunner, type Cmd, type Runner } from "../exec/runner.ts";

const bundle = "/Applications/Tailscale.app";
const executable = "/Contents/MacOS/Tailscale";

/** Shown while the macOS app is not running in the user session. */
export const sessionPending = "Open Tailscale in the macOS session and approve the permissions it asks for.";

export type Which = (name: string) => string | null;
export const systemWhich: Which = name => Bun.which(name, { PATH: process.env.PATH });

/** Client to query; on macOS the bundled executable wins over the launcher, which can open the app. */
export function clientPath(which: Which, mac: boolean): string | null {
  if (!mac) return which("tailscale");
  const bundled = which(bundle + executable);
  if (bundled) return bundled;
  const path = which("tailscale");
  if (!path) return null;
  // /usr/local/bin/tailscale is the app launcher; a Homebrew CLI resolves to its Cellar.
  let target = path;
  try { target = realpathSync(path); } catch { /* The file may have been removed. */ }
  return target === "/usr/local/bin/tailscale" ? null : target;
}

/** The .app folder of a bundled executable, or undefined for a standalone CLI. */
export function appBundle(path: string): string | undefined {
  if (path.endsWith(".app" + executable)) return path.slice(0, -executable.length);
}

/** Runs a query; a spawn failure becomes a failed result instead of an exception. */
export async function clientOutput(runner: Runner, cmd: Cmd) {
  try {
    return await runner.exec(cmd);
  } catch (err) {
    return { code: 1, stdout: "", stderr: err instanceof Error ? err.message : String(err) };
  }
}

/** True for a standalone CLI, or when the macOS app already runs in the session. */
export async function clientReady(path: string, runner: Runner): Promise<boolean> {
  const app = appBundle(path);
  if (!app) return true;
  const r = await clientOutput(runner, { argv: ["/usr/bin/lsappinfo", "find", "bundlepath=" + app], timeoutMs: 2000 });
  return r.code === 0 && /ASN:0x[\da-f]+-0x[\da-f]+:/i.test(r.stdout);
}

/** Client version; the bundle is read from Info.plist, so the app is never launched. */
export function inspectClient(path: string, runner: Runner) {
  const app = appBundle(path);
  const argv = app
    ? ["/usr/bin/plutil", "-extract", "CFBundleShortVersionString", "raw", "-o", "-", posix.join(app, "Contents", "Info.plist")]
    : [path, "version"];
  return clientOutput(runner, { argv, timeoutMs: 5000 });
}

/** Runs `tailscale <args>`, in CLI mode for the bundled executable. */
export function queryClient(path: string, args: string[], timeoutMs: number, runner: Runner) {
  return clientOutput(runner, { argv: [path, ...args], timeoutMs, ...(appBundle(path) ? { env: { TAILSCALE_BE_CLI: "1" } } : {}) });
}

/** Client of this machine with a quiet runner. */
export function localClient(which: Which = systemWhich) {
  return { path: clientPath(which, process.platform === "darwin"), runner: realRunner({ verbose: false }) };
}
