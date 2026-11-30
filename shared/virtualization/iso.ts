/** Cache de netinst Debian amd64 com verificação da assinatura do manifesto e do SHA-256 da imagem. */
import { createHash } from "node:crypto";
import { createReadStream, existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { atomicFile, checked, directory, regular, type VirtualHost } from "./host.ts";

const origin = "https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/";
const cdKey = "DF9B9C49EAA9298432589D76DA87E80D6294BE9B";
export const isoPattern = /^debian-(?:12|13)(?:\.[0-9]+){1,2}-amd64-netinst$/;
const cache = (h: VirtualHost) => join(h.root, "qemu", "iso");

async function sha256(path: string) {
  regular(path);
  const hash = createHash("sha256");
  for await (const block of createReadStream(path)) hash.update(block);
  return hash.digest("hex");
}

export function listIso(h: VirtualHost) {
  const dir = cache(h);
  if (!existsSync(dir)) return [];
  directory(dir);
  return readdirSync(dir).filter(n => n.endsWith(".sha256") && isoPattern.test(n.slice(0, -7)))
    .map(n => n.slice(0, -7)).filter(n => existsSync(join(dir, n + ".iso")))
    .sort((a, b) => b.localeCompare(a, "en", { numeric: true }))
    .map(name => ({ name, bytes: regular(join(dir, name + ".iso")).size }));
}

export async function isoFile(h: VirtualHost, requested: string) {
  const name = requested === "debian" ? listIso(h)[0]?.name : requested;
  if (!name || !isoPattern.test(name)) throw error.usage("Escolha uma mídia com qemu iso list ou obtenha-a com qemu iso fetch debian.");
  const dir = directory(cache(h));
  const path = join(dir, name + ".iso"), sum = join(dir, name + ".sha256");
  if (!existsSync(path) || !existsSync(sum)) throw error.notFound("Mídia Debian ausente.", { name });
  regular(sum);
  if ((await sha256(path)) !== readFileSync(sum, "utf8").trim()) throw error.config("SHA-256 da ISO inválido. Repita qemu iso fetch debian.");
  return { name, path };
}

export async function fetchIso(h: VirtualHost) {
  const dir = directory(cache(h)), tmp = mkdtempSync(join(dir, ".fetch-"));
  const download = (url: string, dest: string) => checked(h, ["curl", "-q", "--fail", "--silent", "--show-error", "--location",
    "--proto", "=https", "--proto-redir", "=https", "--retry", "2", "--connect-timeout", "15", "-o", dest, url]);
  try {
    for (const name of ["SHA256SUMS", "SHA256SUMS.sign"]) await download(origin + name, join(tmp, name));
    const key = join(tmp, "key.asc");
    await download("https://www.debian.org/CD/key-DA87E80D6294BE9B.txt", key);
    const gpg = ["gpg", "--no-options", "--homedir", tmp, "--batch", "--no-auto-key-retrieve"];
    await checked(h, [...gpg, "--import", key]);
    const sums = join(tmp, "SHA256SUMS");
    const verification = await checked(h, [...gpg, "--status-fd", "1", "--verify", sums + ".sign", sums]);
    if (!verification.split("\n").some(l => l.startsWith("[GNUPG:] VALIDSIG ") && l.trim().split(" ").at(-1) === cdKey)) throw error.config("Assinatura da mídia fora da chave Debian CD conhecida.");
    const images = readFileSync(sums, "utf8").split(/\r?\n/).map(l => /^([a-f0-9]{64})\s+\*?(\S+)\.iso$/.exec(l))
      .filter(m => m !== null && isoPattern.test(m[2]!));
    if (images.length !== 1) throw error.config("O manifesto precisa identificar uma única netinst Debian estável.");
    const [, expected, name] = images[0]!;
    const file = name + ".iso", final = join(dir, file);
    const cached = existsSync(final) && (await sha256(final)) === expected;
    if (!cached) {
      if (h.capacity(dir).diskGiB < 1) throw new AppError(ExitCode.DISK_SPACE, "Reserve pelo menos 1 GiB para a mídia Debian.");
      const tmpIso = join(tmp, file);
      await download(origin + file, tmpIso);
      if ((await sha256(tmpIso)) !== expected) throw error.config("Download da ISO incompleto ou SHA-256 divergente.");
      renameSync(tmpIso, final);
    }
    atomicFile(join(dir, name + ".sha256"), expected! + "\n");
    return { name: name!, path: final, sha256: expected!, cached };
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
