/**
 * System detection.
 *
 * Works out which supported system SetupVibe is running on, its version and
 * architecture, whether it is WSL, whether the machine is headless and
 * whether it has a public IP address. The pure functions take their inputs as
 * arguments so they can be tested with fixtures; `detectSystem()` gathers the
 * real inputs from the running machine.
 *
 * Spec sections 2 (supported systems) and 18 (desktop on a server).
 */
import { readFileSync, statSync } from "node:fs";
import { arch as osArch, networkInterfaces, platform as osPlatform, release as osRelease } from "node:os";
import type { System } from "../inventory.ts";

export type Arch = "x64" | "arm64";

/** Machine variant used to decide GUI items and the security module. */
export type Variant = "local" | "remote-headless" | "remote-exposed";

export interface DetectedSystem {
  /** Supported system id, or undefined when the system is not supported. */
  system?: System;
  /** Raw identifier (os-release ID, "darwin" or "windows"). */
  id: string;
  /** Human-readable name. */
  name: string;
  /** Version string (VERSION_ID, macOS product version or Windows build). */
  version: string;
  /** Normalized architecture, or the raw value when unsupported. */
  arch: Arch | string;
  /** Windows ProductType from the registry: WinNT marks a client system, ServerNT and LanmanNT a server. */
  windowsProduct?: string;
  wsl: boolean;
  headless: boolean;
  publicIp: boolean;
  variant: Variant;
  /** Why the system is not supported, when it is not. */
  unsupportedReason?: string;
  /** Distribution, codename and Ubuntu base codename for APT repositories. */
  distro?: { distro: string; codename: string; ubuntuCodename?: string };
}

/** Minimum versions per system (spec section 2). */
export const MINIMUM_VERSIONS: Partial<Record<System, string>> = {
  ubuntu: "24.04",
  debian: "12",
  mint: "22",
  zorin: "18",
  macos: "12",
  windows: "22621",
};

/** Architectures supported per system. */
export const SUPPORTED_ARCHES: Record<System, Arch[]> = {
  ubuntu: ["x64", "arm64"],
  debian: ["x64", "arm64"],
  mint: ["x64"],
  zorin: ["x64"],
  arch: ["x64"],
  omarchy: ["x64"],
  bluefin: ["x64"],
  macos: ["x64", "arm64"],
  windows: ["x64"],
  wsl: ["x64", "arm64"],
};

/** Parses the KEY=value lines of /etc/os-release. */
export function parseOsRelease(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!match) continue;
    out[match[1]!] = match[2]!.replace(/^["']|["']$/g, "");
  }
  return out;
}

/** Normalizes Node/uname architecture names. */
export function normalizeArch(raw: string): Arch | string {
  if (["x64", "x86_64", "amd64"].includes(raw)) return "x64";
  if (["arm64", "aarch64"].includes(raw)) return "arm64";
  return raw;
}

/**
 * Compares dotted numeric versions.
 *
 * @returns negative when a < b, zero when equal, positive when a > b.
 */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(/[.-]/).map((x) => Number.parseInt(x, 10) || 0);
  const pb = b.split(/[.-]/).map((x) => Number.parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * True when /etc/os-release identifies Omarchy, Arch Linux or an Arch-based
 * distribution (ID=omarchy, ID=arch, or ID_LIKE containing the token "arch").
 */
export function isArchOsRelease(fields: Record<string, string>): boolean {
  const id = (fields.ID ?? "").toLowerCase();
  if (id === "omarchy" || id === "arch") return true;
  const like = (fields.ID_LIKE ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  return like.includes("arch");
}

/** Debian release number of each Debian codename an LMDE release is built on. */
const DEBIAN_RELEASES: Record<string, string> = { buster: "10", bullseye: "11", bookworm: "12", trixie: "13", forky: "14" };

/**
 * True when /etc/os-release is LMDE (Linux Mint Debian Edition): ID=linuxmint
 * without UBUNTU_CODENAME, and ID_LIKE with the token debian or a NAME or
 * PRETTY_NAME that says LMDE (spec 0065).
 */
export function isLmdeOsRelease(fields: Record<string, string>): boolean {
  if ((fields.ID ?? "").toLowerCase() !== "linuxmint" || fields.UBUNTU_CODENAME) return false;
  const like = (fields.ID_LIKE ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  return like.includes("debian") || /\bLMDE\b/i.test(`${fields.NAME ?? ""} ${fields.PRETTY_NAME ?? ""}`);
}

/** Debian codename of an LMDE os-release: DEBIAN_CODENAME, else VERSION_CODENAME. */
function lmdeCodename(fields: Record<string, string>): string {
  return fields.DEBIAN_CODENAME || fields.VERSION_CODENAME || "";
}

/**
 * Version checked against the minimums. LMDE answers with the Debian release
 * of its base codename (LMDE 6 bookworm is 12, LMDE 7 trixie is 13), or its
 * own number plus 6 for a codename not in the table; every other system
 * answers VERSION_ID.
 */
export function linuxVersionFromOsRelease(fields: Record<string, string>): string {
  if (!isLmdeOsRelease(fields)) return fields.VERSION_ID ?? "";
  const known = DEBIAN_RELEASES[lmdeCodename(fields).toLowerCase()];
  if (known) return known;
  const own = Number.parseInt(fields.VERSION_ID ?? "", 10);
  return Number.isNaN(own) ? "" : String(own + 6);
}

/** Name shown by the TUI, the web and doctor: "LMDE 7 (Debian trixie)" on LMDE, PRETTY_NAME elsewhere. */
export function linuxNameFromOsRelease(fields: Record<string, string>): string {
  if (isLmdeOsRelease(fields)) return `LMDE ${fields.VERSION_ID ?? ""} (Debian ${lmdeCodename(fields)})`.replace("LMDE  (", "LMDE (");
  return fields.PRETTY_NAME ?? "Linux";
}

/**
 * Maps os-release fields to a supported Linux system.
 *
 * Omarchy is recognized by its own marker (`omarchy` flag) on Arch-based
 * os-release files (ID=omarchy on 4.6+, ID=arch on earlier versions, or
 * ID_LIKE containing arch) and takes precedence over the Arch family. Without
 * the marker, Arch Linux and its derivatives (CachyOS, EndeavourOS, Manjaro,
 * BigLinux, Garuda) are the `arch` system (spec 0075). LMDE is Debian
 * (spec 0065). Universal Blue images (Bluefin, Aurora, Bazzite) are the
 * immutable `bluefin` system (spec 0079); plain Fedora stays unsupported.
 */
export function linuxSystemFromOsRelease(fields: Record<string, string>, flags: { wsl: boolean; omarchy: boolean }): System | undefined {
  const id = (fields.ID ?? "").toLowerCase();
  if (flags.wsl && (id === "ubuntu" || id === "debian")) return "wsl";
  if (flags.omarchy && isArchOsRelease(fields)) return "omarchy";
  if (isArchOsRelease(fields)) return "arch";
  if (isUniversalBlueOsRelease(fields)) return "bluefin";
  if (isLmdeOsRelease(fields)) return "debian";
  if (id === "linuxmint") return "mint";
  if (["ubuntu", "debian", "zorin"].includes(id)) return id as System;
  return undefined;
}

/** Universal Blue image ids: Fedora atomic images that ship Homebrew (spec 0079). */
export const UNIVERSAL_BLUE_IDS = ["bluefin", "aurora", "bazzite"] as const;

/** True when /etc/os-release names a Universal Blue image (Bluefin, Aurora or Bazzite). */
export function isUniversalBlueOsRelease(fields: Record<string, string>): boolean {
  return (UNIVERSAL_BLUE_IDS as readonly string[]).includes((fields.ID ?? "").toLowerCase());
}

/** True when a running Linux kernel belongs to WSL. */
export function isWsl(env: Record<string, string | undefined>, procVersion: string): boolean {
  return Boolean(env.WSL_DISTRO_NAME || env.WSL_INTEROP) || /microsoft/i.test(procVersion);
}

/**
 * True when the machine has no graphical session: no display variables, an
 * SSH session, or no terminal at all.
 */
export function isHeadless(env: Record<string, string | undefined>, platform: string, tty: boolean): boolean {
  if (platform === "darwin" || platform === "win32") {
    return Boolean(env.SSH_CONNECTION || env.SSH_TTY) || !tty;
  }
  if (env.DISPLAY || env.WAYLAND_DISPLAY) return false;
  if (env.XDG_SESSION_TYPE === "x11" || env.XDG_SESSION_TYPE === "wayland") return false;
  return true;
}

/** Detect local graphical logins even in a sudo or SSH environment without display variables. */
export function hasGraphicalSession(): boolean {
  if (!isHeadless(process.env, "linux", false)) return true;
  const loginctl = Bun.which("loginctl");
  if (!loginctl) return false;
  const run = (args: string[]) => Bun.spawnSync([loginctl, ...args], { stdout: "pipe", stderr: "ignore", timeout: 1500 });
  const sessions = run(["list-sessions", "--no-legend"]);
  if (sessions.exitCode !== 0) return false;
  return sessions.stdout.toString().trim().split("\n").filter(Boolean).some((line) => {
    const id = line.trim().split(/\s+/, 1)[0]!;
    const session = run(["show-session", "--property=Type", "--value", "--", id]);
    return ["x11", "wayland"].includes(session.stdout.toString().trim());
  });
}

/** True when an IPv4 or IPv6 address is publicly routable. */
export function isPublicAddress(address: string): boolean {
  if (address.includes(":")) {
    const a = address.toLowerCase();
    if (a === "::1" || a.startsWith("fe80") || a.startsWith("fc") || a.startsWith("fd")) return false;
    return /^[23]/.test(a);
  }
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => Number.isNaN(p))) return false;
  const [a, b] = parts as [number, number, number, number];
  if (a === 10 || a === 127 || a === 0) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;
  if (a === 169 && b === 254) return false;
  if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT and Tailscale
  if (a >= 224) return false;
  return true;
}

/**
 * Distribution info for APT repositories. Mint and Zorin use the Ubuntu
 * repositories of their base release; LMDE uses the Debian repositories of
 * its base codename (spec 0065).
 */
export function distroInfoFromOsRelease(fields: Record<string, string>): { distro: string; codename: string; ubuntuCodename?: string } {
  if (isLmdeOsRelease(fields)) return { distro: "debian", codename: lmdeCodename(fields) };
  const id = (fields.ID ?? "").toLowerCase();
  const ubuntuCodename = fields.UBUNTU_CODENAME;
  const ubuntuBased = id === "linuxmint" || id === "zorin";
  return {
    distro: ubuntuBased ? "ubuntu" : id,
    codename: ubuntuBased && ubuntuCodename ? ubuntuCodename : (fields.VERSION_CODENAME ?? ""),
    ...(ubuntuCodename ? { ubuntuCodename } : {}),
  };
}

/** Variant from headless and public IP flags. */
export function variantOf(headless: boolean, publicIp: boolean): Variant {
  if (!headless) return "local";
  return publicIp ? "remote-exposed" : "remote-headless";
}

/** Reason a detected system is not supported, or undefined when it is. */
export function unsupportedReason(system: System | undefined, version: string, arch: string, allowed: readonly System[]): string | undefined {
  if (!system) return "This operating system is not supported.";
  if (!allowed.includes(system)) return `${system} is not supported by this edition.`;
  if (!SUPPORTED_ARCHES[system].includes(arch as Arch)) return `${arch} is not supported on ${system}.`;
  const min = MINIMUM_VERSIONS[system];
  if (min && compareVersions(version, min) < 0) return `${system} ${version} is older than the minimum ${min}.`;
  return undefined;
}

/** Refusal of the Arch family outside the linux edition (spec 0075). */
export const ARCH_ONLY_LINUX = "Arch Linux and its derivatives run only the Linux edition: use setupvibe linux.";

/** Refusal of the Universal Blue images outside the linux edition (spec 0079). */
export const BLUEFIN_ONLY_LINUX = "Bluefin, Aurora and Bazzite run only the Linux edition: use setupvibe linux.";

/**
 * Reason a detected Linux system is not supported, including the Arch family
 * outside the linux edition and WSL distro minimums.
 */
export function linuxUnsupportedReason(
  fields: Record<string, string>,
  system: System | undefined,
  version: string,
  arch: string,
  allowed: readonly System[],
): string | undefined {
  if (system === "arch" && !allowed.includes("arch")) return ARCH_ONLY_LINUX;
  if (system === "bluefin" && !allowed.includes("bluefin")) return BLUEFIN_ONLY_LINUX;
  const id = (fields.ID ?? "").toLowerCase();
  return unsupportedReason(system, version, arch, allowed)
    ?? (system === "wsl" ? unsupportedReason(id as System, version, arch, ["debian", "ubuntu"]) : undefined);
}

/** Reads ProductType from the Windows registry; undefined when reg.exe is missing or silent. */
function windowsProductType(): string | undefined {
  const reg = Bun.which("reg.exe");
  if (!reg) return undefined;
  const result = Bun.spawnSync([reg, "query", "HKLM\\SYSTEM\\CurrentControlSet\\Control\\ProductOptions", "/v", "ProductType"], { timeout: 3000 });
  return result.stdout?.toString().match(/ProductType\s+REG_SZ\s+(\S+)/i)?.[1];
}

function readText(path: string): string {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return "";
  }
}

function hasPublicIp(): boolean {
  for (const list of Object.values(networkInterfaces())) {
    for (const info of list ?? []) {
      if (!info.internal && isPublicAddress(info.address)) return true;
    }
  }
  return false;
}

function macosVersion(): string {
  const proc = Bun.spawnSync(["sw_vers", "-productVersion"], { stdout: "pipe", stderr: "ignore" });
  return proc.stdout.toString().trim();
}

/**
 * Detects the running system.
 *
 * @param allowed systems supported by the running edition
 */
export function detectSystem(allowed: readonly System[]): DetectedSystem {
  const env = process.env;
  const platform = osPlatform();
  // A 32-bit process on 64-bit Windows reports the host architecture in PROCESSOR_ARCHITEW6432.
  const arch = normalizeArch((platform === "win32" ? env.PROCESSOR_ARCHITEW6432 ?? env.PROCESSOR_ARCHITECTURE : undefined)?.toLowerCase() ?? osArch());
  const tty = Boolean(process.stdin.isTTY && process.stdout.isTTY);
  const headless = isHeadless(env, platform, tty);
  const publicIp = hasPublicIp();

  let system: System | undefined;
  let id = platform as string;
  let name = platform as string;
  let version = "";
  let wsl = false;
  let windowsProduct: string | undefined;
  let distro: DetectedSystem["distro"];
  let linuxFields: Record<string, string> | undefined;

  if (platform === "linux") {
    const fields = parseOsRelease(readText("/etc/os-release"));
    linuxFields = fields;
    wsl = isWsl(env, readText("/proc/version"));
    const omarchy = statSync("/usr/share/omarchy", { throwIfNoEntry: false })?.isDirectory() ?? false;
    system = linuxSystemFromOsRelease(fields, { wsl, omarchy });
    id = fields.ID ?? "linux";
    name = linuxNameFromOsRelease(fields);
    version = linuxVersionFromOsRelease(fields);
    distro = distroInfoFromOsRelease(fields);
  } else if (platform === "darwin") {
    system = "macos";
    id = "darwin";
    version = macosVersion();
    name = `macOS ${version}`;
  } else if (platform === "win32") {
    system = "windows";
    id = "windows";
    version = osRelease().split(".")[2] ?? "";
    name = `Windows build ${version}`;
    windowsProduct = windowsProductType();
  }

  return {
    system,
    id,
    name,
    version,
    arch,
    wsl,
    headless,
    publicIp,
    ...(windowsProduct ? { windowsProduct } : {}),
    variant: variantOf(headless, publicIp),
    unsupportedReason: linuxFields
      ? linuxUnsupportedReason(linuxFields, system, version, arch, allowed)
      : unsupportedReason(system, version, arch, allowed),
    ...(distro ? { distro } : {}),
  };
}
