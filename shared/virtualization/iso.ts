/**
 * Cache of the Debian amd64 netinst image.
 *
 * `SHA256SUMS` comes from cdimage.debian.org and must carry a valid signature
 * from the pinned Debian CD signing key (primary fingerprint below). The
 * image is accepted only when its SHA-256 matches the signed manifest, and
 * the cached copy is hashed again before every boot.
 */
import { createHash } from "node:crypto";
import { createReadStream, existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { atomicFile, checked, directory, preview, regular, type PlanStep, type VirtualHost } from "./host.ts";

const origin = "https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/";
/** The key file is downloaded, but only a signature by this primary fingerprint is accepted. */
const keyUrl = "https://www.debian.org/CD/key-DA87E80D6294BE9B.txt";
export const DEBIAN_CD_KEY = "DF9B9C49EAA9298432589D76DA87E80D6294BE9B";
export const isoPattern = /^debian-(?:12|13)(?:\.[0-9]+){1,2}-amd64-netinst$/;
const cache = (h: VirtualHost) => join(h.root, "qemu", "iso");

async function sha256(path: string) {
  regular(path);
  const hash = createHash("sha256");
  for await (const block of createReadStream(path)) hash.update(block);
  return hash.digest("hex");
}

/** Cached images that have a recorded SHA-256, newest first. Read only. */
export function listIso(h: VirtualHost) {
  const dir = cache(h);
  if (!existsSync(dir)) return [];
  directory(dir);
  return readdirSync(dir).filter(n => n.endsWith(".sha256") && isoPattern.test(n.slice(0, -7)))
    .map(n => n.slice(0, -7)).filter(n => existsSync(join(dir, n + ".iso")))
    .sort((a, b) => b.localeCompare(a, "en", { numeric: true }))
    .map(name => ({ name, bytes: regular(join(dir, name + ".iso")).size }));
}

/** Resolves `debian` to the newest cached image and checks its bytes against the recorded SHA-256. */
export async function isoFile(h: VirtualHost, requested: string) {
  const name = requested === "debian" ? listIso(h)[0]?.name : requested;
  if (!name || !isoPattern.test(name)) throw error.usage("Pick a medium with qemu iso list, or get one with qemu iso fetch debian.");
  const dir = cache(h);
  const path = join(dir, name + ".iso"), sum = join(dir, name + ".sha256");
  if (!existsSync(path) || !existsSync(sum)) throw error.notFound("Debian medium not found.", { name });
  directory(dir);
  regular(sum);
  if ((await sha256(path)) !== readFileSync(sum, "utf8").trim()) throw error.config("The ISO SHA-256 does not match. Run qemu iso fetch debian again.");
  return { name, path };
}

/** Steps of `qemu iso fetch debian`, shared by the dry run and the execution. */
export function fetchPlan(): PlanStep[] {
  return [
    { id: "manifest", description: "Download SHA256SUMS and SHA256SUMS.sign from " + origin },
    { id: "key", description: "Download the Debian CD key and import it into a temporary keyring" },
    { id: "verify", description: "Verify SHA256SUMS against the pinned key " + DEBIAN_CD_KEY, argv: ["gpg", "--verify", "SHA256SUMS.sign", "SHA256SUMS"] },
    { id: "image", description: "Download the netinst image when the cache does not hold the same SHA-256" },
    { id: "checksum", description: "Compare the image SHA-256 with the signed manifest and store it in the cache" },
  ];
}

/** Dry run of `qemu iso fetch debian`: no download and no write. */
export function fetchPreview(h: VirtualHost) {
  return preview("qemu", "iso fetch", "debian", fetchPlan(), { cached: listIso(h), origin });
}

/** Status keywords of `gpg --status-fd` that refuse a signature, with the reason each one reports. */
const refusals: ReadonlyArray<[keyword: string, reason: SignatureRefusal]> = [
  ["EXPKEYSIG", "expired-key"], ["REVKEYSIG", "revoked-key"], ["EXPSIG", "expired-signature"],
  ["BADSIG", "bad-signature"], ["ERRSIG", "unverifiable"], ["NO_PUBKEY", "unverifiable"],
];
/** Why a manifest signature was refused. */
export type SignatureRefusal = "expired-key" | "revoked-key" | "expired-signature" | "bad-signature" | "unverifiable" | "other-key";
/** Message shown for each refusal; every one exits with CONFIG (3), the verification failure code. */
const refusalMessages: Record<SignatureRefusal, string> = {
  "expired-key": "The Debian CD signing key has expired. SetupVibe refuses a manifest signed by an expired key; update SetupVibe to get the current key.",
  "revoked-key": "The Debian CD signing key was revoked. SetupVibe refuses a manifest signed by a revoked key.",
  "expired-signature": "The SHA256SUMS signature has expired.",
  "bad-signature": "The SHA256SUMS signature is invalid: the manifest was changed or damaged.",
  "unverifiable": "The SHA256SUMS signature could not be checked with the Debian CD key.",
  "other-key": "The medium signature does not come from the known Debian CD key.",
};

/**
 * Reads the `gpg --status-fd` output. Valid only with a VALIDSIG by the pinned
 * primary key and no refusal line: gpg still prints VALIDSIG for an expired or
 * revoked key and may exit with 0, so the status lines decide, not the exit code.
 */
export function signatureVerdict(status: string): { valid: true } | { valid: false; reason: SignatureRefusal; message: string } {
  const lines = status.split("\n").map(l => l.trim());
  for (const [keyword, reason] of refusals) {
    if (lines.some(l => l.startsWith("[GNUPG:] " + keyword + " "))) return { valid: false, reason, message: refusalMessages[reason] };
  }
  // VALIDSIG ends with the primary key fingerprint, so a subkey signature still names the pinned key.
  if (lines.some(l => l.startsWith("[GNUPG:] VALIDSIG ") && l.split(" ").at(-1) === DEBIAN_CD_KEY)) return { valid: true };
  return { valid: false, reason: "other-key", message: refusalMessages["other-key"] };
}

/** True when the status output holds a valid signature by the pinned primary key and no refusal. */
export function signedByDebianCd(status: string) {
  return signatureVerdict(status).valid;
}

/** Downloads, verifies and caches the current Debian netinst image. */
export async function fetchIso(h: VirtualHost) {
  const dir = directory(cache(h)), tmp = mkdtempSync(join(dir, ".fetch-"));
  // A failed download is a network failure (NETWORK_OR_API, 5), with the curl diagnostic in the details.
  const download = async (url: string, dest: string) => {
    if (!h.which("curl")) throw error.notFound("Missing executable: curl");
    const r = await h.run(["curl", "-q", "--fail", "--silent", "--show-error", "--location",
    "--proto", "=https", "--proto-redir", "=https", "--retry", "2", "--connect-timeout", "15", "-o", dest, url]);
    if (r.code) throw error.network("Could not download " + url + ". Check the connection and try again.",
      { exit: r.code, diagnostic: (r.stderr || r.stdout).trim().slice(-2000) });
  };
  try {
    for (const name of ["SHA256SUMS", "SHA256SUMS.sign"]) await download(origin + name, join(tmp, name));
    const key = join(tmp, "key.asc");
    await download(keyUrl, key);
    const gpg = ["gpg", "--no-options", "--homedir", tmp, "--batch", "--no-auto-key-retrieve"];
    await checked(h, [...gpg, "--import", key]);
    const sums = join(tmp, "SHA256SUMS");
    // gpg exits non-zero for a bad or unverifiable signature; the status lines name the reason in every case.
    const verification = await h.run([...gpg, "--status-fd", "1", "--verify", sums + ".sign", sums]);
    const verdict = signatureVerdict(verification.stdout);
    if (!verdict.valid) throw error.config(verdict.message, { reason: verdict.reason, key: DEBIAN_CD_KEY });
    if (verification.code) throw error.config("gpg could not verify SHA256SUMS.", { exit: verification.code, diagnostic: verification.stderr.trim().slice(-2000) });
    const images = readFileSync(sums, "utf8").split(/\r?\n/).map(l => /^([a-f0-9]{64})\s+\*?(\S+)\.iso$/.exec(l))
      .filter(m => m !== null && isoPattern.test(m[2]!));
    if (images.length !== 1) throw error.config("The manifest must name exactly one stable Debian netinst image.");
    const [, expected, name] = images[0]!;
    const file = name + ".iso", final = join(dir, file);
    const cached = existsSync(final) && (await sha256(final)) === expected;
    if (!cached) {
      if (h.capacity(dir).diskGiB < 1) throw new AppError(ExitCode.DISK_SPACE, "Keep at least 1 GiB free for the Debian medium.");
      const tmpIso = join(tmp, file);
      await download(origin + file, tmpIso);
      if ((await sha256(tmpIso)) !== expected) throw error.config("The ISO download is incomplete or its SHA-256 does not match.");
      renameSync(tmpIso, final);
    }
    atomicFile(join(dir, name + ".sha256"), expected! + "\n");
    return { name: name!, path: final, sha256: expected!, cached };
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
