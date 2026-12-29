/**
 * ReviOS on the Windows edition (spec 0116): download, check and open.
 *
 * SetupVibe never applies the ReviOS Playbook. It reads the latest official
 * releases of the AME Wizard (`Ameliorated-LLC/trusted-uninstaller-cli`) and
 * of the Playbook (`meetrevision/playbook`), downloads the files that carry
 * an official SHA-256, checks both and only then opens the AME Wizard, with no
 * argument, for the person to review and apply the Playbook.
 *
 * | Rule | How |
 * | --- | --- |
 * | consent | `--confirm-revios REVIOS`, checked before any request |
 * | hash | read from the release at run time, never stored in the code |
 * | Playbook without asset | only `--playbook-file`, checked against the hash in the release text |
 * | download | `https` and the official hosts only, size and redirect limits, temporary name until the hash matches |
 * | state | `applied` only with the documented Registry signals; otherwise `downloaded` or `unknown` |
 *
 * Network, disk folder, Registry reader and launcher are injected, so the
 * tests never reach the internet, the Registry or a real executable.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { randomBytes } from "node:crypto";
import { baseDir } from "../core/config/paths.ts";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { ChecksumMismatch, verify } from "../state/checksum.ts";

export const REVIOS_ID = "revios";
/** The exact text the person types to confirm. */
export const REVIOS_CONFIRMATION = "REVIOS";

/** Official addresses shown whenever SetupVibe does not open the files. */
export const REVIOS_URLS = {
  revios: "https://revi.cc/revios/download",
  playbookReleases: "https://github.com/meetrevision/playbook/releases/latest",
  ameWizard: "https://ameliorated.io/",
  ameReleases: "https://github.com/Ameliorated-LLC/trusted-uninstaller-cli/releases/latest",
} as const;

/** Release APIs read on every run. */
export const REVIOS_APIS = {
  ame: "https://api.github.com/repos/Ameliorated-LLC/trusted-uninstaller-cli/releases/latest",
  playbook: "https://api.github.com/repos/meetrevision/playbook/releases/latest",
} as const;

/** Hosts a request or a redirect may reach. GitHub serves release assets from its asset hosts. */
export const REVIOS_HOSTS: readonly string[] = ["api.github.com", "github.com", "objects.githubusercontent.com", "release-assets.githubusercontent.com"];
const MAX_REDIRECTS = 5;
/** Largest release JSON read, and largest file downloaded. */
export const MAX_RELEASE_BYTES = 1024 * 1024;
export const MAX_FILE_BYTES = 400 * 1024 * 1024;
/** The release text is cut to this size before the hash is looked for. */
const MAX_BODY_CHARS = 64 * 1024;

/** Documented signals of the Playbook (`os-info/edition.yml`). */
export const REVIOS_REGISTRY = {
  key: "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion",
  values: { EditionSubVersion: "ReviOS", EditionSubManufacturer: "MeetRevision" },
} as const;

/** What the person reads before anything is downloaded. */
export const REVIOS_WARNING = [
  "ReviOS changes the whole Windows system and removes system components.",
  "SetupVibe cannot undo it: there is no automatic way back.",
  "Make a full backup of the computer before you apply it.",
  "ReviOS is a project of its own team (revi.cc): its support and its results are theirs, not SetupVibe's.",
  "SetupVibe only downloads, checks the SHA-256 and opens the AME Wizard; you review and apply the Playbook there.",
];

export type ReviosState = "applied" | "downloaded" | "unknown";

export interface ReviosStatus {
  state: ReviosState;
  signals: string[];
  files: { ameWizard?: string; playbook?: string };
  officialUrls: typeof REVIOS_URLS;
  detail: string;
}

export interface ReviosReleaseInfo {
  version: string;
  /** Direct download address, when the release has a verifiable file. */
  url?: string;
  name?: string;
  size?: number;
  /** Official SHA-256, lowercase, or undefined when the release publishes none that can be checked. */
  sha256?: string;
  published?: string;
}

export type Fetch = (url: string, init: { redirect: "manual"; headers: Record<string, string> }) => Promise<Response>;

export interface ReviosDeps {
  fetch: Fetch;
  /** Folder of the verified files; `~/.setupvibe/downloads/revios` by default. */
  folder: string;
  /** Reads one value of a Registry key; undefined when it is missing. */
  readRegistry: (key: string, value: string) => Promise<string | undefined>;
  /** Starts a program without a shell; the arguments go as a list. */
  launch: (argv: string[]) => Promise<void>;
}

/** Folder of the downloads, under the SetupVibe data folder. */
export function reviosFolder(): string {
  return join(baseDir(), "downloads", "revios");
}

/** Reads `reg.exe query` of one value, with the arguments as a list. */
async function registryValue(key: string, value: string): Promise<string | undefined> {
  const proc = Bun.spawn(["reg.exe", "query", key, "/v", value], { stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  const out = await new Response(proc.stdout).text();
  const code = await proc.exited;
  if (code === 1 && !out.trim()) return undefined;
  if (code) throw new Error(`reg.exe exited with ${code}.`);
  const line = out.split(/\r?\n/).find((l) => l.trim().startsWith(value + " "));
  return line?.match(/REG_\w+\s+(.*)$/)?.[1]?.trim();
}

/** Starts a program detached, with the arguments as a list and no shell. */
type Spawn = (argv: string[]) => void;
const spawnDetached: Spawn = (argv) => {
  const proc = Bun.spawn(argv, { stdin: "ignore", stdout: "ignore", stderr: "ignore", detached: true } as never);
  (proc as { unref?: () => void }).unref?.();
};

/**
 * Opens the AME Wizard with no argument from outside. Windows refuses to start
 * a program that asks for administrator rights from a plain process, so in
 * that case the Explorer opens the same checked file and shows the prompt.
 */
export async function launchDetached(argv: string[], spawn: Spawn = spawnDetached): Promise<void> {
  try {
    spawn(argv);
  } catch {
    spawn(["explorer.exe", argv[0]!]);
  }
}

export function defaultReviosDeps(): ReviosDeps {
  return { fetch: (url, init) => fetch(url, init), folder: reviosFolder(), readRegistry: registryValue, launch: (argv) => launchDetached(argv) };
}

/** A failure that lists the official addresses, so nothing is opened and the person knows where to go. */
export class ReviosBlocked extends AppError {
  constructor(code: ExitCode, message: string, extra: Record<string, unknown> = {}) {
    super(code, `${message} Official addresses: ${Object.values(REVIOS_URLS).join(" , ")}`, { officialUrls: REVIOS_URLS, opened: false, ...extra });
  }
}

function allowed(raw: string): URL {
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error(`Invalid address: ${raw.slice(0, 80)}`); }
  if (url.protocol !== "https:" || !REVIOS_HOSTS.includes(url.hostname) || url.username || url.password || url.port) {
    throw new Error(`Address outside the official hosts: ${url.protocol}//${url.hostname}`);
  }
  return url;
}

/** GET with https, the official hosts on every hop, a redirect limit and a size limit. */
export async function officialGet(fetchImpl: Fetch, raw: string, maxBytes: number, accept = "application/octet-stream"): Promise<Uint8Array> {
  let url = allowed(raw);
  for (let hop = 0; ; hop++) {
    const response = await fetchImpl(url.href, { redirect: "manual", headers: { accept, "user-agent": "setupvibe" } });
    if (response.status >= 300 && response.status < 400) {
      const next = response.headers.get("location");
      if (!next || hop >= MAX_REDIRECTS) throw new Error(`Too many redirects or a redirect without an address from ${url.hostname}.`);
      url = allowed(new URL(next, url).href);
      continue;
    }
    if (!response.ok) throw new Error(`${url.hostname} answered ${response.status}.`);
    const declared = Number(response.headers.get("content-length") ?? "0");
    if (declared > maxBytes) throw new Error(`The answer of ${url.hostname} is larger than ${maxBytes} bytes.`);
    const reader = response.body?.getReader();
    const parts: Uint8Array[] = [];
    let size = 0;
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new Error(`The answer of ${url.hostname} is larger than ${maxBytes} bytes.`);
      }
      parts.push(value);
    }
    const out = new Uint8Array(size);
    let at = 0;
    for (const part of parts) { out.set(part, at); at += part.byteLength; }
    return out;
  }
}

const HEX64 = /^[0-9a-f]{64}$/;
const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/;

/** `sha256:<64 hex>` of a GitHub asset, or undefined. */
export function assetDigest(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const m = value.trim().toLowerCase().match(/^sha256:([0-9a-f]{64})$/);
  return m?.[1];
}

/**
 * The Playbook hash of a release text: the one line that holds only
 * `SHA256: <64 hex>`. No line or more than one means no hash that can be
 * checked. Links in the text are never followed.
 */
export function bodyHash(body: unknown): string | undefined {
  if (typeof body !== "string") return undefined;
  const found = new Set<string>();
  for (const line of body.slice(0, MAX_BODY_CHARS).split(/\r?\n/)) {
    const m = line.match(/^[\s>*_-]*SHA-?256[\s*_]*:[\s*_`]*([0-9A-Fa-f]{64})[\s*_`]*$/i);
    if (m) found.add(m[1]!.toLowerCase());
  }
  return found.size === 1 ? [...found][0] : undefined;
}

interface Asset { name?: unknown; size?: unknown; digest?: unknown; browser_download_url?: unknown }

function release(bytes: Uint8Array, subject: string): { tag_name?: unknown; published_at?: unknown; body?: unknown; assets?: unknown } {
  try {
    const data = JSON.parse(new TextDecoder().decode(bytes));
    if (data && typeof data === "object" && !Array.isArray(data)) return data;
  } catch { /* falls through */ }
  throw new Error(`The release of ${subject} is not valid JSON.`);
}

function assetInfo(asset: Asset, repoPath: string, extension: string): Omit<ReviosReleaseInfo, "version"> | undefined {
  const name = typeof asset.name === "string" ? asset.name : "";
  if (!SAFE_NAME.test(name) || !name.toLowerCase().endsWith(extension)) return undefined;
  const link = typeof asset.browser_download_url === "string" ? asset.browser_download_url : "";
  let url: URL;
  try { url = allowed(link); } catch { return undefined; }
  if (url.hostname !== "github.com" || !url.pathname.startsWith(`/${repoPath}/releases/download/`)) return undefined;
  const size = typeof asset.size === "number" && asset.size > 0 ? asset.size : undefined;
  return { url: url.href, name, size, sha256: assetDigest(asset.digest) };
}

const tagOf = (value: unknown) => (typeof value === "string" && /^[A-Za-z0-9._-]{1,40}$/.test(value) ? value : "unknown");

/** Latest AME Wizard: the `.exe` asset and its GitHub digest. */
export async function ameRelease(fetchImpl: Fetch): Promise<ReviosReleaseInfo> {
  const data = release(await officialGet(fetchImpl, REVIOS_APIS.ame, MAX_RELEASE_BYTES, "application/vnd.github+json"), "AME Wizard");
  const assets = (Array.isArray(data.assets) ? data.assets : []) as Asset[];
  const found = assets.map((a) => assetInfo(a, "Ameliorated-LLC/trusted-uninstaller-cli", ".exe")).find(Boolean);
  return { version: tagOf(data.tag_name), published: typeof data.published_at === "string" ? data.published_at : undefined, ...found };
}

/** Latest Playbook: an `.apbx` asset with digest when there is one, otherwise the hash of the release text. */
export async function playbookRelease(fetchImpl: Fetch): Promise<ReviosReleaseInfo> {
  const data = release(await officialGet(fetchImpl, REVIOS_APIS.playbook, MAX_RELEASE_BYTES, "application/vnd.github+json"), "ReviOS Playbook");
  const assets = (Array.isArray(data.assets) ? data.assets : []) as Asset[];
  const found = assets.map((a) => assetInfo(a, "meetrevision/playbook", ".apbx")).find((a) => a?.sha256);
  const base = { version: tagOf(data.tag_name), published: typeof data.published_at === "string" ? data.published_at : undefined };
  return found ? { ...base, ...found } : { ...base, sha256: bodyHash(data.body) };
}

/** Writes under a temporary name, checks the hash and only then gives the final name; a mismatch is deleted. */
function keepVerified(folder: string, name: string, data: Uint8Array, sha256: string, subject: string): string {
  mkdirSync(folder, { recursive: true });
  const temp = join(folder, `.${name}.${randomBytes(6).toString("hex")}.part`);
  writeFileSync(temp, data, { mode: 0o600 });
  try {
    verify(readFileSync(temp), sha256, "sha256", subject);
  } catch (e) {
    rmSync(temp, { force: true });
    throw e;
  }
  const final = join(folder, name);
  renameSync(temp, final);
  return final;
}

async function download(deps: ReviosDeps, info: ReviosReleaseInfo, subject: string): Promise<string> {
  const limit = Math.min(info.size ?? MAX_FILE_BYTES, MAX_FILE_BYTES);
  const data = await officialGet(deps.fetch, info.url!, limit);
  if (info.size && data.byteLength !== info.size) throw new Error(`The size of ${subject} differs from the release: ${data.byteLength} instead of ${info.size} bytes.`);
  return keepVerified(deps.folder, info.name!, data, info.sha256!, subject);
}

/** Copies the person's `.apbx` into the folder first, so the file checked is the file opened. */
function copyVerified(deps: ReviosDeps, path: string, sha256: string): string {
  if (!existsSync(path) || !statSync(path).isFile()) throw new AppError(ExitCode.NOT_FOUND, `Playbook file not found: ${path}`);
  if (!path.toLowerCase().endsWith(".apbx")) throw new AppError(ExitCode.USAGE, "--playbook-file takes the .apbx file of the ReviOS Playbook.");
  if (statSync(path).size > MAX_FILE_BYTES) throw new AppError(ExitCode.USAGE, "The Playbook file is larger than the limit.");
  const raw = basename(path).replace(/[^A-Za-z0-9._-]/g, "_").replace(/^[._-]+/, "");
  const name = SAFE_NAME.test(raw) ? raw : "ReviOS-Playbook.apbx";
  mkdirSync(deps.folder, { recursive: true });
  const temp = join(deps.folder, `.${name}.${randomBytes(6).toString("hex")}.part`);
  copyFileSync(path, temp);
  try {
    verify(readFileSync(temp), sha256, "sha256", "ReviOS Playbook");
  } catch (e) {
    rmSync(temp, { force: true });
    throw e;
  }
  const final = join(deps.folder, name);
  renameSync(temp, final);
  return final;
}

const MANIFEST = "revios.json";

interface Manifest { ameWizard?: { file: string; sha256: string; version: string }; playbook?: { file: string; sha256: string; version: string } }

function readManifest(folder: string): Manifest {
  try { return JSON.parse(readFileSync(join(folder, MANIFEST), "utf8")) as Manifest; } catch { return {}; }
}

/** Verified files still in the folder; only names written by SetupVibe after the hash matched count. */
function verifiedFiles(folder: string): ReviosStatus["files"] {
  const m = readManifest(folder);
  const inside = (entry?: { file?: unknown }) => {
    if (!entry || typeof entry.file !== "string" || !SAFE_NAME.test(entry.file)) return undefined;
    const path = join(folder, entry.file);
    return existsSync(path) ? path : undefined;
  };
  return { ameWizard: inside(m.ameWizard), playbook: inside(m.playbook) };
}

/** State of ReviOS: the Registry signals first, then the verified files, otherwise "unknown". */
export async function reviosStatus(deps: ReviosDeps): Promise<ReviosStatus> {
  const signals: string[] = [];
  let registryProblem: string | undefined;
  try {
    for (const [value, expected] of Object.entries(REVIOS_REGISTRY.values)) {
      const found = await deps.readRegistry(REVIOS_REGISTRY.key, value);
      if (found === expected) signals.push(`${REVIOS_REGISTRY.key}\\${value}=${expected}`);
    }
  } catch (e) {
    registryProblem = `Could not read the Windows Registry: ${e instanceof Error ? e.message : String(e)}`;
    signals.length = 0;
  }
  const files = verifiedFiles(deps.folder);
  const base = { files, officialUrls: REVIOS_URLS };
  if (!registryProblem && signals.length === Object.keys(REVIOS_REGISTRY.values).length) {
    return { ...base, state: "applied", signals, detail: "The documented ReviOS signals are in the Windows Registry." };
  }
  const why = registryProblem ? `${registryProblem}. ` : "";
  if (files.ameWizard && files.playbook) {
    return { ...base, state: "downloaded", signals: [], detail: `${why}The AME Wizard and the Playbook were downloaded and checked; the ReviOS signals are not in the Registry.` };
  }
  return { ...base, state: "unknown", signals: [], detail: `${why}No documented ReviOS signal and no checked download: SetupVibe does not know.` };
}

export interface ReviosPlan {
  dryRun: true;
  item: typeof REVIOS_ID;
  warning: string[];
  confirmation: string;
  steps: { id: string; description: string }[];
  folder: string;
  officialUrls: typeof REVIOS_URLS;
}

/** The plan of `install revios --dry-run`: the warning and the steps, with no request. */
export function reviosPlan(folder: string, playbookFile?: string): ReviosPlan {
  return {
    dryRun: true, item: REVIOS_ID, warning: REVIOS_WARNING, confirmation: `--confirm-revios ${REVIOS_CONFIRMATION}`, folder, officialUrls: REVIOS_URLS,
    steps: [
      { id: "revios-releases", description: "Read the latest official releases of the AME Wizard and of the ReviOS Playbook." },
      { id: "revios-ame", description: `Download the AME Wizard to ${folder} and check its official SHA-256.` },
      { id: "revios-playbook", description: playbookFile ? `Copy ${playbookFile} to ${folder} and check it against the SHA-256 of the release.` : `Download the Playbook to ${folder} and check its official SHA-256 (or pass --playbook-file).` },
      { id: "revios-open", description: "Open the AME Wizard with no argument; you review and apply the Playbook yourself." },
    ],
  };
}

/** Refuses before any request when the typed text is not exactly REVIOS. */
export function checkConfirmation(value: unknown): void {
  if (value === REVIOS_CONFIRMATION) return;
  const typed = typeof value === "string" && value ? ` You typed "${value.slice(0, 20)}".` : "";
  throw new AppError(ExitCode.USAGE, `ReviOS changes the whole Windows system. Read the plan with --dry-run and confirm with --confirm-revios ${REVIOS_CONFIRMATION}, in capitals.${typed}`,
    { item: REVIOS_ID, confirmation: `--confirm-revios ${REVIOS_CONFIRMATION}`, warning: REVIOS_WARNING });
}

export interface ReviosResult {
  state: ReviosState;
  opened: true;
  ameWizard: string;
  playbook: string;
  versions: { ameWizard: string; playbook: string };
  officialUrls: typeof REVIOS_URLS;
  next: string;
}

/**
 * Downloads, checks and opens. Nothing is opened unless both files match the
 * SHA-256 of the official release read now.
 */
export async function reviosDownloadAndOpen(options: { confirm: unknown; playbookFile?: string }, deps: ReviosDeps): Promise<ReviosResult> {
  checkConfirmation(options.confirm);
  let ame: ReviosReleaseInfo;
  let playbook: ReviosReleaseInfo;
  try {
    [ame, playbook] = await Promise.all([ameRelease(deps.fetch), playbookRelease(deps.fetch)]);
  } catch (e) {
    throw new ReviosBlocked(ExitCode.NETWORK_OR_API, `Could not read the official releases: ${e instanceof Error ? e.message : String(e)}. Nothing was opened.`);
  }
  if (!ame.url || !ame.sha256) throw new ReviosBlocked(ExitCode.NOT_FOUND, `The AME Wizard release ${ame.version} has no file with a SHA-256 that can be checked. Nothing was opened.`);
  if (!playbook.sha256) throw new ReviosBlocked(ExitCode.NOT_FOUND, `The ReviOS Playbook release ${playbook.version} publishes no SHA-256 that can be checked. Nothing was opened.`);
  const direct = Boolean(playbook.url && playbook.name);
  if (!direct && !options.playbookFile) {
    throw new ReviosBlocked(ExitCode.NOT_FOUND, `The ReviOS Playbook release ${playbook.version} has no direct file on GitHub. Download the .apbx from the official page and pass --playbook-file <path>; it is checked against the official SHA-256 ${playbook.sha256}. Nothing was opened.`,
      { playbookSha256: playbook.sha256, playbookVersion: playbook.version });
  }
  let playbookPath: string;
  let amePath: string;
  try {
    playbookPath = direct && !options.playbookFile ? await download(deps, playbook, "ReviOS Playbook") : copyVerified(deps, options.playbookFile!, playbook.sha256);
    amePath = await download(deps, ame, "AME Wizard");
  } catch (e) {
    if (e instanceof AppError) throw e;
    const reason = e instanceof ChecksumMismatch ? `The SHA-256 of ${e.subject} differs from the official one (expected ${e.expected}, got ${e.actual}); the file was deleted.` : `Download failed: ${e instanceof Error ? e.message : String(e)}.`;
    throw new ReviosBlocked(e instanceof ChecksumMismatch ? ExitCode.GENERIC_ERROR : ExitCode.NETWORK_OR_API, `${reason} Nothing was opened.`);
  }
  const manifest: Manifest = {
    ameWizard: { file: basename(amePath), sha256: ame.sha256, version: ame.version },
    playbook: { file: basename(playbookPath), sha256: playbook.sha256, version: playbook.version },
  };
  writeFileSync(join(deps.folder, MANIFEST), JSON.stringify(manifest, null, 2) + "\n", { mode: 0o600 });
  try {
    await deps.launch([amePath]);
  } catch (e) {
    throw new AppError(ExitCode.GENERIC_ERROR, `Could not open the AME Wizard: ${e instanceof Error ? e.message : String(e)}. The checked files stay in ${deps.folder}.`,
      { ameWizard: amePath, playbook: playbookPath, opened: false });
  }
  return {
    state: "downloaded", opened: true, ameWizard: amePath, playbook: playbookPath,
    versions: { ameWizard: ame.version, playbook: playbook.version }, officialUrls: REVIOS_URLS,
    next: `In the AME Wizard, choose the checked Playbook ${playbookPath}, review every option and apply it yourself.`,
  };
}

/** Why `remove revios` is refused. */
export const REVIOS_REMOVE_REFUSAL = `ReviOS changes the operating system and SetupVibe cannot undo it. To clear only the downloaded files, delete the folder ${"~/.setupvibe/downloads/revios"}.`;
