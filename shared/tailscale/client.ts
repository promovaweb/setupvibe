import { realpathSync } from "node:fs";
import { posix } from "node:path";
import { realRunner, type Cmd, type Runner } from "../exec/runner.ts";

const bundle = "/Applications/Tailscale.app";
const executable = "/Contents/MacOS/Tailscale";
export const sessionPending = "Abra o Tailscale na sessão do macOS e aprove as permissões solicitadas.";

export type Which = (name: string) => string | null;
export const systemWhich: Which = name => Bun.which(name, { PATH: process.env.PATH });

/** O launcher do pacote pode abrir a interface mesmo numa consulta de versão. */
export function clientPath(which: Which, mac: boolean): string | null {
  if (!mac) return which("tailscale");
  const bundled = which(bundle + executable);
  if (bundled) return bundled;
  const path = which("tailscale");
  if (!path) return null;
  // A fórmula CLI do Homebrew também pode ter um link em /usr/local/bin.
  let target = path;
  try { target = realpathSync(path); } catch { /* O arquivo pode ter sido removido. */ }
  return target === "/usr/local/bin/tailscale" ? null : target;
}

export function appBundle(path: string): string | undefined {
  if (path.endsWith(".app" + executable)) return path.slice(0, -executable.length);
}

export async function clientOutput(runner: Runner, cmd: Cmd) {
  try {
    return await runner.exec(cmd);
  } catch (err) {
    return { code: 1, stdout: "", stderr: err instanceof Error ? err.message : String(err) };
  }
}

export async function clientReady(path: string, runner: Runner): Promise<boolean> {
  const app = appBundle(path);
  if (!app) return true;
  const r = await clientOutput(runner, { argv: ["/usr/bin/lsappinfo", "find", "bundlepath=" + app], timeoutMs: 2000 });
  return r.code === 0 && /ASN:0x[\da-f]+-0x[\da-f]+:/i.test(r.stdout);
}

export function inspectClient(path: string, runner: Runner) {
  const app = appBundle(path);
  const argv = app
    ? ["/usr/bin/plutil", "-extract", "CFBundleShortVersionString", "raw", "-o", "-", posix.join(app, "Contents", "Info.plist")]
    : [path, "version"];
  return clientOutput(runner, { argv, timeoutMs: 5000 });
}

export function queryClient(path: string, args: string[], timeoutMs: number, runner: Runner) {
  return clientOutput(runner, { argv: [path, ...args], timeoutMs, ...(appBundle(path) ? { env: { TAILSCALE_BE_CLI: "1" } } : {}) });
}

export function localClient(which: Which = systemWhich) {
  return { path: clientPath(which, process.platform === "darwin"), runner: realRunner({ verbose: false }) };
}
