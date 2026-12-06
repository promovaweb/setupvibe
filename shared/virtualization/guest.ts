/**
 * Installs the Linux build of the host version and runs the Remote edition
 * inside the chosen Debian guest. WSL and QEMU share this code; each one
 * supplies the transport (`wsl.exe --exec` or SSH with a pinned host key).
 */
import { manifest } from "../core/app/manifest.ts";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode, exitCodeDescriptions } from "../core/app/exit-codes.ts";
import { RELEASES_BASE } from "../repo.ts";
import { validateRemoteName } from "../init/remote-account.ts";
import { parseOsRelease, normalizeArch } from "../system/detect.ts";
import type { CmdResult } from "../exec/runner.ts";
import type { PlanStep } from "./host.ts";

/** Runs one argv as root inside the guest. */
export type GuestExec = (argv: string[]) => Promise<CmdResult>;

const GUEST_BIN = "/usr/local/bin/setupvibe";

/** Runs a guest command and throws CONFIG (3) with the guest diagnostic on failure. */
export async function guestOutput(exec: GuestExec, argv: string[]) {
  const r = await exec(argv);
  if (r.code) throw error.config("Check " + argv[0] + " in the guest.", { exit: r.code, diagnostic: r.stderr.trim().slice(-1000) });
  return r.stdout.trim();
}

/** Accepts only Debian 12 or 13 and throws UNSUPPORTED_SYSTEM (11) otherwise. */
export async function requireDebian(exec: GuestExec) {
  const fields = parseOsRelease(await guestOutput(exec, ["cat", "/etc/os-release"]));
  if (fields.ID !== "debian" || !/^(12|13)(\.|$)/.test(fields.VERSION_ID ?? "")) {
    throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, "Pick a Debian 12 or 13 guest.", { system: fields.ID, version: fields.VERSION_ID });
  }
  return fields.VERSION_ID;
}

/** The Remote command run inside the guest. */
export function remoteInitArgv(user: string, extra: string[] = []) {
  return [GUEST_BIN, "remote", "init", "--user", user, "--non-interactive", "--yes", "--json", ...extra];
}

/**
 * Steps of the guest preparation, shared by the dry run and `provisionGuest`.
 * The dry run never touches the guest, so the binary step says it runs only
 * when the installed version differs.
 */
export function guestPlan(user: string, extra: string[] = []): PlanStep[] {
  validateRemoteName(user);
  const version = manifest.version;
  return [
    { id: "debian", description: "Check that the guest runs Debian 12 or 13 on x64 or arm64", argv: ["cat", "/etc/os-release"] },
    { id: "binary", description: "When " + GUEST_BIN + " is not version " + version + ", download setupvibe-linux-<arch> and SHA256SUMS from " +
      RELEASES_BASE + "/v" + version + "/, compare the SHA-256 and install it atomically" },
    { id: "remote", description: "Run the Remote edition for " + user, argv: remoteInitArgv(user, extra) },
  ];
}

/** The transport already picked the instance and runs as root. Every call receives a literal argv. */
export async function provisionGuest(exec: GuestExec, user: string, extra: string[] = []) {
  guestPlan(user, extra);
  await requireDebian(exec);
  const arch = normalizeArch(await guestOutput(exec, ["uname", "-m"]));
  if (!["x64", "arm64"].includes(arch)) throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, "Unsupported Linux CPU.", { arch });
  const version = manifest.version;
  const asset = "setupvibe-linux-" + arch;
  const url = RELEASES_BASE + "/v" + version + "/";
  const current = await exec([GUEST_BIN, "--version"]);
  if (current.code || !current.stdout.trim().split(/\s+/).includes(version)) {
    const curl = await exec(["curl", "--version"]);
    const trust = await exec(["test", "-s", "/etc/ssl/certs/ca-certificates.crt"]);
    if (curl.code || trust.code) {
      const apt = ["env", "DEBIAN_FRONTEND=noninteractive", "apt-get"];
      await guestOutput(exec, [...apt, "update"]);
      await guestOutput(exec, [...apt, "install", "-y", "--no-install-recommends", "ca-certificates", "curl"]);
    }
    const tmp = await guestOutput(exec, ["mktemp", "-d", "/tmp/setupvibe-XXXXXXXXXX"]);
    if (!/^\/tmp\/setupvibe-[a-zA-Z0-9]{10}$/.test(tmp)) throw error.config("Invalid temporary folder in the guest.");
    try {
      for (const name of ["SHA256SUMS", asset]) {
        await guestOutput(exec, ["curl", "-q", "--fail", "--silent", "--show-error", "--location", "--proto", "=https", "--proto-redir", "=https", "--retry", "2", "-o", tmp + "/" + name, url + name]);
      }
      const sums = await guestOutput(exec, ["cat", tmp + "/SHA256SUMS"]);
      const wanted = sums.split(/\r?\n/).map(line => /^([a-f0-9]{64})\s+\*?(\S+)$/.exec(line)).filter(line => line?.[2] === asset);
      const actual = await guestOutput(exec, ["sha256sum", tmp + "/" + asset]);
      if (wanted.length !== 1 || actual.split(/\s/)[0] !== wanted[0]![1]) throw error.config("The Linux binary SHA-256 does not match the release.");
      const staged = await guestOutput(exec, ["mktemp", "/usr/local/bin/.setupvibe-XXXXXXXXXX"]);
      if (!/^\/usr\/local\/bin\/\.setupvibe-[a-zA-Z0-9]{10}$/.test(staged)) throw error.config("Invalid temporary target.");
      try {
        await guestOutput(exec, ["install", "-m", "0755", tmp + "/" + asset, staged]);
        await guestOutput(exec, ["mv", "-fT", staged, GUEST_BIN]);
      } finally { await exec(["rm", "-f", staged]); }
    } finally { await exec(["rm", "-rf", tmp]); }
  }
  const result = await exec(remoteInitArgv(user, extra));
  if (result.code) {
    const code = exitCodeDescriptions.find(c => c.code === result.code)?.code ?? ExitCode.PARTIAL;
    let message = "Check the Remote diagnostic inside the guest.";
    try { const parsed = JSON.parse(result.stdout); if (typeof parsed.error?.message === "string") message = parsed.error.message; } catch {}
    throw new AppError(code, message, { user, version, guestExit: result.code });
  }
  return { user, version, arch, provisionedAt: new Date().toISOString() };
}
