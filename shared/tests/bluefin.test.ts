/**
 * SPEC-0079: Universal Blue images (Bluefin, Aurora, Bazzite) on the linux
 * edition (PR #14). The system is immutable (rpm-ostree), so SetupVibe never
 * layers packages: tools come from Homebrew, which the images ship, from mise
 * and from what the image already has.
 */
import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { linuxSystemFromOsRelease, linuxUnsupportedReason, parseOsRelease, type DetectedSystem } from "../system/detect";
import { editionRefusal, suggestedEdition } from "../commands/edition";
import { itemSteps, nativeRefreshCmd, usesApt, usesPacman } from "../install/methods";
import { initPlan } from "../init/plan";
import { removePlan } from "../ops/inventory-ops";
import { installKeysFor, profileItems, resolveInstall, type Inventory, type System } from "../inventory";
import { baseInventory, LINUX_SYSTEMS } from "../../platforms/base";
import development from "../../linux/inventory.json";
import server from "../../server/inventory.json";

const linuxSystems = development.systems as System[];
const serverSystems = server.systems as System[];
const plain = { wsl: false, omarchy: false };
const linux = baseInventory("linux", LINUX_SYSTEMS);
const item = (id: string) => linux.items.find((i) => i.id === id)!;
const argvs = (steps: { commands: { argv: string[] }[] }[]) => steps.flatMap((s) => s.commands.map((c) => c.argv.join(" ")));
const ctx = { arch: "x64", inventory: linux as Inventory, distro: { distro: "bluefin", codename: "" } };

const images: Record<string, string> = {
  Bluefin: 'NAME="Bluefin"\nPRETTY_NAME="Bluefin (Version: 42.20261210)"\nID=bluefin\nID_LIKE="fedora"\nVERSION_ID=42\nVARIANT_ID=bluefin-dx',
  Aurora: 'NAME="Aurora"\nPRETTY_NAME="Aurora (Version: 42.20261210)"\nID=aurora\nID_LIKE="fedora"\nVERSION_ID=42\nVARIANT_ID=aurora',
  Bazzite: 'NAME="Bazzite"\nPRETTY_NAME="Bazzite 42"\nID=bazzite\nID_LIKE="fedora"\nVERSION_ID=42\nVARIANT_ID=bazzite-gnome',
};

const detected = (fields: Record<string, string>, allowed: readonly System[], headless = false): DetectedSystem => {
  const system = linuxSystemFromOsRelease(fields, plain);
  return {
    system, id: fields.ID ?? "linux", name: fields.PRETTY_NAME ?? "Linux", version: fields.VERSION_ID ?? "", arch: "x64",
    wsl: false, headless, publicIp: false, variant: headless ? "remote-headless" : "local",
    unsupportedReason: linuxUnsupportedReason(fields, system, fields.VERSION_ID ?? "", "x64", allowed),
  };
};

describe("SPEC-0079 detection and editions", () => {
  // SPECSFY: SPEC-0079 AC-001 US-001 FR-001
  test("Bluefin, Aurora and Bazzite are the bluefin system", () => {
    for (const [name, text] of Object.entries(images)) expect(linuxSystemFromOsRelease(parseOsRelease(text), plain), name).toBe("bluefin");
  });

  // SPECSFY: SPEC-0079 AC-001 AC-007 US-001 FR-001 NFR-001
  test("plain Fedora and Silverblue stay unsupported, and Debian and Arch keep their systems", () => {
    expect(linuxSystemFromOsRelease(parseOsRelease('ID=fedora\nVERSION_ID=42\nVARIANT_ID=silverblue'), plain)).toBeUndefined();
    expect(linuxUnsupportedReason(parseOsRelease("ID=fedora\nVERSION_ID=42"), undefined, "42", "x64", linuxSystems)).toBe("This operating system is not supported.");
    expect(linuxSystemFromOsRelease(parseOsRelease("ID=debian\nVERSION_ID=13"), plain)).toBe("debian");
    expect(linuxSystemFromOsRelease(parseOsRelease("ID=cachyos\nID_LIKE=arch"), plain)).toBe("arch");
  });

  // SPECSFY: SPEC-0079 AC-001 AC-007 US-001 FR-001 FR-002
  test("the linux edition accepts the images on x64 with no minimum version", () => {
    for (const text of Object.values(images)) {
      const fields = parseOsRelease(text);
      expect(linuxUnsupportedReason(fields, "bluefin", fields.VERSION_ID ?? "", "x64", linuxSystems)).toBeUndefined();
      expect(editionRefusal("linux", detected(fields, linuxSystems), "linux")).toBeUndefined();
    }
    expect(linuxUnsupportedReason(parseOsRelease(images.Bluefin!), "bluefin", "42", "arm64", linuxSystems)).toContain("arm64");
  });

  // SPECSFY: SPEC-0079 AC-002 US-001 FR-002
  test("server, remote and omarchy refuse the images and name the linux edition", () => {
    const fields = parseOsRelease(images.Bluefin!);
    const onServer = detected(fields, serverSystems);
    expect(editionRefusal("server", onServer, "linux")).toBe("Bluefin, Aurora and Bazzite run only the Linux edition: use setupvibe linux.");
    expect(editionRefusal("remote", onServer, "linux")).toContain("setupvibe linux");
    expect(editionRefusal("omarchy", onServer, "linux")).toContain("setupvibe linux");
  });

  // SPECSFY: SPEC-0079 AC-002 US-001 FR-002
  test("the first launch suggests linux, graphical or not", () => {
    const fields = parseOsRelease(images.Aurora!);
    expect(suggestedEdition(detected(fields, linuxSystems), "linux")).toBe("linux");
    expect(suggestedEdition(detected(fields, linuxSystems, true), "linux")).toBe("linux");
  });
});

describe("SPEC-0079 installer", () => {
  const script = join(import.meta.dir, "../../install.sh");
  const runWith = (osRelease: string, edition: string) => {
    const dir = mkdtempSync(join(tmpdir(), "sv-bluefin-install-"));
    try {
      const file = join(dir, "os-release");
      writeFileSync(file, osRelease);
      const r = Bun.spawnSync(["sh", script, "--edition", edition], { env: { ...process.env, SETUPVIBE_OS_RELEASE: file, SETUPVIBE_INSTALL_DRY_RUN: "1", SETUPVIBE_VERSION: "2.0.0-dev.93" } });
      return { code: r.exitCode, err: r.stderr.toString() };
    } finally { rmSync(dir, { recursive: true, force: true }); }
  };

  // SPECSFY: SPEC-0079 AC-002 US-001 FR-002
  test.skipIf(process.platform !== "linux")("install.sh accepts the images for the linux edition", () => {
    for (const text of Object.values(images)) expect(runWith(text, "linux").code).toBe(0);
  });

  // SPECSFY: SPEC-0079 AC-002 US-001 FR-002 NFR-001
  test.skipIf(process.platform !== "linux")("install.sh refuses server, remote and omarchy on the images with a clear message", () => {
    for (const edition of ["server", "remote", "omarchy"]) {
      const r = runWith(images.Bazzite!, edition);
      expect(r.code, edition).toBe(11);
      expect(r.err, edition).toContain("Bluefin, Aurora and Bazzite run only the linux edition");
    }
  });
});

describe("SPEC-0079 Homebrew, no package layering", () => {
  // SPECSFY: SPEC-0079 AC-003 US-002 FR-003
  test("bluefin has no native package manager and no index refresh", () => {
    expect(usesApt("bluefin")).toBe(false);
    expect(usesPacman("bluefin")).toBe(false);
    expect(nativeRefreshCmd("bluefin")).toBeUndefined();
    expect(installKeysFor("bluefin")).toEqual(["bluefin", "linux", "unix", "all"]);
  });

  // SPECSFY: SPEC-0079 AC-003 US-002 FR-003 NFR-001
  test("init and the essencial profile never call apt, dnf, pacman or rpm-ostree", () => {
    const all = argvs(initPlan({ inventory: linux, system: "bluefin", arch: "x64", distro: { distro: "bluefin", codename: "" } }));
    for (const it of profileItems(linux as Inventory, "essencial").map(item)) all.push(...argvs(itemSteps(it, "bluefin", ctx)));
    expect(all.length).toBeGreaterThan(0);
    for (const tool of ["apt-get", "dpkg", "dnf", "pacman", "rpm-ostree"]) expect(all.some((a) => a.split(" ").includes(tool)), tool).toBe(false);
    expect(all.some((a) => a.startsWith("brew install"))).toBe(true);
  });

  // SPECSFY: SPEC-0079 AC-003 AC-006 US-002 FR-003
  test("Homebrew installs the formulas with no cask, and remove uses brew uninstall", () => {
    expect(argvs(itemSteps(item("tmux"), "bluefin", ctx))).toEqual(["brew install tmux"]);
    expect(argvs(itemSteps(item("media-tools"), "bluefin", ctx))).toEqual(["brew install ffmpeg"]);
    for (const it of linux.items) expect(resolveInstall(it, "bluefin")?.cask, it.id).toBeUndefined();
    expect(argvs(removePlan([item("tmux")], "bluefin", { includeNative: true }).steps).join(" ")).toContain("brew uninstall tmux");
  });
});

describe("SPEC-0079 inventory on the images", () => {
  // SPECSFY: SPEC-0079 AC-004 US-002 FR-004
  test("the linux inventory lists bluefin and every item resolves without a native entry", () => {
    expect(linuxSystems).toContain("bluefin");
    expect(LINUX_SYSTEMS).toContain("bluefin");
    for (const it of linux.items) {
      const entry = resolveInstall(it, "bluefin");
      expect(entry, it.id).toBeDefined();
      expect(entry!.method, it.id).not.toBe("native");
      expect(entry!.systemPackages, it.id).toBeUndefined();
    }
  });

  // SPECSFY: SPEC-0079 AC-004 AC-005 AC-006 US-002 FR-004 NFR-001
  test("items the image already has or does not need are preinstalled or unavailable, each with a reason", () => {
    for (const id of ["zsh", "docker", "tailscale", "openssh-server"]) {
      const entry = resolveInstall(item(id), "bluefin")!;
      expect(entry.method, id).toBe("preinstalled");
      expect(entry.note, id).toBeTruthy();
    }
    expect(resolveInstall(item("docker"), "bluefin")!.note).toContain("ujust devmode");
    for (const id of ["ufw", "fail2ban", "unattended-upgrades", "calibre"]) {
      const entry = resolveInstall(item(id), "bluefin")!;
      expect(entry.method, id).toBe("unsupported");
      expect(entry.reason, id).toBeTruthy();
    }
    expect(resolveInstall(item("calibre"), "bluefin")!.reason).toContain("Flathub");
  });

  // SPECSFY: SPEC-0079 AC-004 AC-005 US-002 FR-004 FR-003
  test("languages stay on mise and the build dependencies come from Homebrew", () => {
    expect(resolveInstall(item("node"), "bluefin")!.method).toBe("mise");
    expect(resolveInstall(item("dotnet"), "bluefin")).toMatchObject({ method: "mise", tool: "dotnet" });
    const build = resolveInstall(item("build-deps"), "bluefin")!;
    expect(build.method).toBe("brew");
    expect(build.formula).toContain("gcc");
    expect(resolveInstall(item("php-build-deps"), "bluefin")!.formula).not.toContain("libiconv");
    expect(argvs(itemSteps(item("pandoc"), "bluefin", ctx))).toEqual(["brew install pandoc"]);
  });
});
