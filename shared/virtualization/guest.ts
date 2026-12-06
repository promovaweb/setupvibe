/**
 * Installs the Linux build of the host version and runs the Remote edition
 * inside the chosen Debian guest. WSL and QEMU share this code; each one
 * supplies the transport (`wsl.exe --exec` or SSH with a pinned host key).
 *
 * The guest never trusts a SHA256SUMS it downloads itself. The host downloads
 * SHA256SUMS, checks its Sigstore signature with cosign against the exact tag
 * (the same check as `upgrade`) and sends only the expected SHA-256 of the
 * asset. Without cosign on the host the signature is `skipped` and only the
 * SHA-256 applies, which the plan and the result both report.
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

/** State of the Sigstore check of SHA256SUMS on the host; `invalid` never reaches the guest. */
export type GuestSignature = "verified" | "skipped";

/** Expected SHA-256 of the guest asset, read from a SHA256SUMS checked on the host. */
export interface ReleaseDigest { sha256: string; signature: GuestSignature }

/** Resolves the expected digest of one release asset. Tests replace it. */
export type ResolveDigest = (asset: string, version: string) => Promise<ReleaseDigest>;

/** The single SHA-256 that SHA256SUMS lists for `asset`; NETWORK_OR_API (5) when it is missing or repeated. */
export function assetDigest(sums: string, asset: string) {
  const rows = sums.split(/\r?\n/).map(line => /^([a-f0-9]{64})\s+\*?(\S+)$/.exec(line.trim())).filter(row => row?.[2] === asset);
  if (rows.length !== 1) throw new AppError(ExitCode.NETWORK_OR_API, asset + " must be listed exactly once in SHA256SUMS.", { asset });
  return rows[0]![1]!;
}

/**
 * Downloads SHA256SUMS of `version` on the host and checks it with cosign
 * like `upgrade` does. An invalid signature refuses with NETWORK_OR_API (5);
 * without cosign (or for a tag older than the signing step) it is `skipped`.
 */
export async function releaseDigest(asset: string, version: string, cosign: string | null = Bun.which("cosign")): Promise<ReleaseDigest> {
  // Loaded on demand: maintenance pulls in most of the CLI and the plan does not need it.
  const [{ verifySignature }, { fetchWithRetries }] = await Promise.all([import("../commands/maintenance.ts"), import("../install/methods.ts")]);
  const base = RELEASES_BASE + "/v" + version;
  let sums: string;
  try {
    sums = await (await fetchWithRetries(base + "/SHA256SUMS", 30_000)).text();
  } catch (cause) {
    throw new AppError(ExitCode.NETWORK_OR_API, "Could not download SHA256SUMS of v" + version + " on the host.", { diagnostic: String(cause).slice(0, 300) });
  }
  const signature = await verifySignature(base, sums, version, cosign);
  if (signature === "invalid") {
    throw new AppError(ExitCode.NETWORK_OR_API, "The Sigstore signature of SHA256SUMS does not match the tag v" + version + " and the SetupVibe release workflow.", { signature });
  }
  return { sha256: assetDigest(sums, asset), signature };
}

/** Resolver used when the caller passes none. WSL and QEMU use it; tests swap it to stay offline. */
export const guestRelease: { resolve: ResolveDigest } = { resolve: (asset, version) => releaseDigest(asset, version) };

/** Plan step of the host check, worded by whether cosign is on the host PATH. */
function signatureStep(version: string, cosign: string | null): PlanStep {
  return cosign
    ? { id: "signature", description: "On the host, download SHA256SUMS of v" + version + " and verify its Sigstore signature with cosign against the release workflow at tag v" + version + "; an invalid signature stops here" }
    : { id: "signature", description: "On the host, download SHA256SUMS of v" + version + "; cosign is not installed, so the signature is skipped and only the SHA-256 is checked" };
}

/**
 * Steps of the guest preparation, shared by the dry run and `provisionGuest`.
 * The dry run never touches the guest, so the binary step says it runs only
 * when the installed binary does not match the expected SHA-256.
 */
export function guestPlan(user: string, extra: string[] = [], cosign: string | null = Bun.which("cosign")): PlanStep[] {
  validateRemoteName(user);
  const version = manifest.version;
  return [
    { id: "debian", description: "Check that the guest runs Debian 12 or 13 on x64 or arm64", argv: ["cat", "/etc/os-release"] },
    signatureStep(version, cosign),
    { id: "binary", description: "Keep " + GUEST_BIN + " only when it is version " + version + " and matches the SHA-256 of setupvibe-linux-<arch> from the host check; " +
      "otherwise download only that asset from " + RELEASES_BASE + "/v" + version + "/, compare it with the same SHA-256 and install it atomically" },
    { id: "remote", description: "Run the Remote edition for " + user, argv: remoteInitArgv(user, extra) },
  ];
}

/** SHA-256 of a guest file, or undefined when `sha256sum` fails. */
async function guestSha256(exec: GuestExec, path: string) {
  const r = await exec(["sha256sum", path]);
  return r.code ? undefined : r.stdout.trim().split(/\s/)[0];
}

/** The transport already picked the instance and runs as root. Every call receives a literal argv. */
export async function provisionGuest(exec: GuestExec, user: string, extra: string[] = [], resolve: ResolveDigest = guestRelease.resolve) {
  validateRemoteName(user);
  await requireDebian(exec);
  const arch = normalizeArch(await guestOutput(exec, ["uname", "-m"]));
  if (!["x64", "arm64"].includes(arch)) throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, "Unsupported Linux CPU.", { arch });
  const version = manifest.version;
  const asset = "setupvibe-linux-" + arch;
  const url = RELEASES_BASE + "/v" + version + "/";
  const digest = await resolve(asset, version);
  if (!/^[a-f0-9]{64}$/.test(digest.sha256)) throw new AppError(ExitCode.NETWORK_OR_API, "Invalid SHA-256 for " + asset + ".");
  const current = await exec([GUEST_BIN, "--version"]);
  // The right version alone is not enough: the installed bytes must match the checked digest.
  const kept = !current.code && current.stdout.trim().split(/\s+/).includes(version) && (await guestSha256(exec, GUEST_BIN)) === digest.sha256;
  const binary = kept ? "kept" as const : "installed" as const;
  if (!kept) {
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
      await guestOutput(exec, ["curl", "-q", "--fail", "--silent", "--show-error", "--location", "--proto", "=https", "--proto-redir", "=https", "--retry", "2", "-o", tmp + "/" + asset, url + asset]);
      if ((await guestSha256(exec, tmp + "/" + asset)) !== digest.sha256) throw error.config("The Linux binary SHA-256 does not match the release.", { signature: digest.signature });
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
  return { user, version, arch, sha256: digest.sha256, signature: digest.signature, binary, provisionedAt: new Date().toISOString() };
}
