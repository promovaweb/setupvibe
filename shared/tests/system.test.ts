/** System detection rules (spec sections 2 and 18). */
import { describe, expect, test } from "bun:test";
import {
  compareVersions,
  isArchOsRelease,
  isHeadless,
  isPublicAddress,
  isWsl,
  linuxSystemFromOsRelease,
  linuxUnsupportedReason,
  normalizeArch,
  parseOsRelease,
  unsupportedReason,
  variantOf,
  type DetectedSystem,
} from "../system/detect";
import { editionRefusal, suggestedEdition } from "../commands/edition";
import development from "../../linux/inventory.json";
import omarchyInventory from "../../omarchy/inventory.json";
import server from "../../server/inventory.json";
import type { System } from "../inventory";

const linuxSystems = development.systems as System[];
const omarchySystems = omarchyInventory.systems as System[];
const serverSystems = server.systems as System[];

const osRelease = (id: string, version = "", extra = "") => parseOsRelease(`NAME="X"\nID=${id}\nVERSION_ID="${version}"\n${extra}`);
const plain = { wsl: false, omarchy: false };

describe("os-release", () => {
  test("parses quoted and unquoted values", () => {
    const f = parseOsRelease('ID=ubuntu\nVERSION_ID="24.04"\nPRETTY_NAME="Ubuntu 24.04 LTS"\n# comment');
    expect(f).toEqual({ ID: "ubuntu", VERSION_ID: "24.04", PRETTY_NAME: "Ubuntu 24.04 LTS" });
  });

  // SPECSFY: SPEC-0001 AC-001 US-001 FR-001
  test("maps supported distributions", () => {
    expect(linuxSystemFromOsRelease(osRelease("ubuntu", "24.04"), plain)).toBe("ubuntu");
    expect(linuxSystemFromOsRelease(osRelease("debian", "12"), plain)).toBe("debian");
    expect(linuxSystemFromOsRelease(osRelease("linuxmint", "22"), plain)).toBe("mint");
    expect(linuxSystemFromOsRelease(osRelease("zorin", "18"), plain)).toBe("zorin");
    // Pure Arch became the arch system of the linux edition in spec 0075.
    expect(linuxSystemFromOsRelease(osRelease("arch"), plain)).toBe("arch");
  });

  // SPECSFY: SPEC-0001 AC-002 US-001 FR-001
  test("recognizes Omarchy and WSL", () => {
    expect(linuxSystemFromOsRelease(osRelease("arch"), { wsl: false, omarchy: true })).toBe("omarchy");
    expect(linuxSystemFromOsRelease(osRelease("ubuntu", "24.04"), { wsl: true, omarchy: false })).toBe("wsl");
    expect(linuxSystemFromOsRelease(osRelease("debian", "12"), { wsl: true, omarchy: false })).toBe("wsl");
  });

  // SPECSFY: SPEC-0001 AC-003 US-001 FR-001 NFR-001
  test("rejects other distributions", () => {
    expect(linuxSystemFromOsRelease(osRelease("pop", "24.04"), plain)).toBeUndefined();
    expect(linuxSystemFromOsRelease(osRelease("fedora", "41"), plain)).toBeUndefined();
  });
});

describe("WSL, headless and public IP", () => {
  // SPECSFY: SPEC-0001 AC-002 US-001 FR-001
  test("WSL from variables or the kernel", () => {
    expect(isWsl({ WSL_DISTRO_NAME: "Ubuntu" }, "")).toBe(true);
    expect(isWsl({}, "Linux version 6.6.36.6-microsoft-standard-WSL2")).toBe(true);
    expect(isWsl({}, "Linux version 6.12.74+deb13-amd64")).toBe(false);
  });

  // SPECSFY: SPEC-0001 AC-002 US-001 FR-001
  test("headless on Linux without a graphical session", () => {
    expect(isHeadless({}, "linux", true)).toBe(true);
    expect(isHeadless({ DISPLAY: ":0" }, "linux", true)).toBe(false);
    expect(isHeadless({ WAYLAND_DISPLAY: "wayland-0" }, "linux", false)).toBe(false);
    expect(isHeadless({ XDG_SESSION_TYPE: "wayland" }, "linux", true)).toBe(false);
  });

  // SPECSFY: SPEC-0001 AC-002 US-001 FR-001
  test("headless on macOS and Windows over SSH or without a terminal", () => {
    expect(isHeadless({}, "darwin", true)).toBe(false);
    expect(isHeadless({ SSH_CONNECTION: "1 2 3 4" }, "darwin", true)).toBe(true);
    expect(isHeadless({}, "win32", false)).toBe(true);
  });

  // SPECSFY: SPEC-0001 AC-002 US-001 FR-001
  test("public addresses", () => {
    for (const a of ["10.0.0.1", "172.16.5.1", "192.168.1.10", "127.0.0.1", "169.254.1.1", "100.100.1.1", "::1", "fe80::1", "fd00::1"]) {
      expect(isPublicAddress(a), a).toBe(false);
    }
    for (const a of ["8.8.8.8", "172.32.0.1", "2001:db8::1", "45.10.20.30"]) expect(isPublicAddress(a), a).toBe(true);
  });

  // SPECSFY: SPEC-0001 AC-002 US-001 FR-001
  test("variants", () => {
    expect(variantOf(false, true)).toBe("local");
    expect(variantOf(true, false)).toBe("remote-headless");
    expect(variantOf(true, true)).toBe("remote-exposed");
  });
});

describe("support rules", () => {
  test("architectures and versions", () => {
    expect(normalizeArch("x86_64")).toBe("x64");
    expect(normalizeArch("aarch64")).toBe("arm64");
    expect(compareVersions("24.04", "24.04")).toBe(0);
    expect(compareVersions("22.04", "24.04")).toBeLessThan(0);
    expect(compareVersions("13", "12")).toBeGreaterThan(0);
  });

  // SPECSFY: SPEC-0001 AC-001 US-001 FR-001
  test("the development base accepts its systems at the minimum versions", () => {
    expect(unsupportedReason("ubuntu", "24.04", "x64", linuxSystems)).toBeUndefined();
    expect(unsupportedReason("debian", "13", "arm64", linuxSystems)).toBeUndefined();
    expect(unsupportedReason("omarchy", "", "x64", linuxSystems)).toBe("omarchy is not supported by this edition.");
    expect(unsupportedReason("windows", "26100", "x64", linuxSystems)).toBeUndefined();
  });

  // SPECSFY: SPEC-0001 AC-003 US-001 FR-001 NFR-001
  test("the development base rejects old versions, unknown systems and unsupported architectures", () => {
    expect(unsupportedReason("ubuntu", "22.04", "x64", linuxSystems)).toContain("older than");
    expect(unsupportedReason(undefined, "", "x64", linuxSystems)).toContain("not supported");
    expect(unsupportedReason("windows", "26100", "arm64", linuxSystems)).toContain("arm64");
    expect(unsupportedReason("mint", "22", "arm64", linuxSystems)).toContain("arm64");
  });

  // SPECSFY: SPEC-0001 AC-003 US-001 FR-001 NFR-001
  test("server accepts only Ubuntu and Debian", () => {
    expect(unsupportedReason("ubuntu", "24.04", "arm64", serverSystems)).toBeUndefined();
    expect(unsupportedReason("macos", "15.1", "arm64", serverSystems)).toContain("not supported by this edition");
    expect(unsupportedReason("zorin", "18", "x64", serverSystems)).toContain("not supported by this edition");
  });
});

describe("Omarchy 4.6+ os-release detection (issue #77)", () => {
  const omarchy461 = parseOsRelease([
    'NAME="Omarchy"',
    'PRETTY_NAME="Omarchy"',
    "ID=omarchy",
    "ID_LIKE=arch",
    'BUILD_ID="4.6.1"',
  ].join("\n"));

  const omarchyLegacy = parseOsRelease([
    'NAME="Arch Linux"',
    'PRETTY_NAME="Arch Linux"',
    "ID=arch",
    "BUILD_ID=rolling",
  ].join("\n"));

  const pureArch = parseOsRelease([
    'NAME="Arch Linux"',
    'PRETTY_NAME="Arch Linux"',
    "ID=arch",
    "BUILD_ID=rolling",
  ].join("\n"));

  const archDerivative = parseOsRelease([
    'NAME="CachyOS"',
    'PRETTY_NAME="CachyOS Linux"',
    "ID=cachyos",
    'ID_LIKE="arch"',
  ].join("\n"));

  const detectedFrom = (fields: Record<string, string>, omarchy: boolean, allowed: readonly System[]): DetectedSystem => {
    const system = linuxSystemFromOsRelease(fields, { wsl: false, omarchy });
    const version = fields.VERSION_ID ?? "";
    return {
      system,
      id: fields.ID ?? "linux",
      name: fields.PRETTY_NAME ?? "Linux",
      version,
      arch: "x64",
      wsl: false,
      headless: false,
      publicIp: false,
      variant: "local",
      unsupportedReason: linuxUnsupportedReason(fields, system, version, "x64", allowed),
    };
  };

  // SPECSFY: SPEC-0070 AC-001 US-001 FR-001 FR-002 NFR-001
  test("recognizes Omarchy 4.6.1 with ID=omarchy and /usr/share/omarchy", () => {
    expect(isArchOsRelease(omarchy461)).toBe(true);
    expect(linuxSystemFromOsRelease(omarchy461, { wsl: false, omarchy: true })).toBe("omarchy");
    expect(linuxUnsupportedReason(omarchy461, "omarchy", "", "x64", omarchySystems)).toBeUndefined();

    const onOmarchy = detectedFrom(omarchy461, true, omarchySystems);
    expect(editionRefusal("omarchy", onOmarchy, "linux")).toBeUndefined();
    expect(suggestedEdition(onOmarchy, "linux")).toBe("omarchy");

    const onLinux = detectedFrom(omarchy461, true, linuxSystems);
    expect(editionRefusal("linux", onLinux, "linux")).toContain("setupvibe omarchy");
  });

  // SPECSFY: SPEC-0070 AC-002 US-001 FR-001 FR-002 NFR-001
  test("keeps older Omarchy (ID=arch), accepts ID_LIKE=arch derivatives, and isolates non-Arch distros", () => {
    expect(linuxSystemFromOsRelease(omarchyLegacy, { wsl: false, omarchy: true })).toBe("omarchy");
    expect(linuxSystemFromOsRelease(archDerivative, { wsl: false, omarchy: true })).toBe("omarchy");
    expect(linuxSystemFromOsRelease(parseOsRelease('ID=Omarchy\n'), { wsl: false, omarchy: true })).toBe("omarchy");
    expect(linuxSystemFromOsRelease(parseOsRelease('ID=custom\nID_LIKE="manjaro arch"'), { wsl: false, omarchy: true })).toBe("omarchy");

    const march = parseOsRelease('ID=custom\nID_LIKE="march"');
    expect(isArchOsRelease(march)).toBe(false);
    expect(linuxSystemFromOsRelease(march, { wsl: false, omarchy: true })).toBeUndefined();

    const ubuntu = osRelease("ubuntu", "24.04", "ID_LIKE=debian");
    expect(isArchOsRelease(ubuntu)).toBe(false);
    expect(linuxSystemFromOsRelease(ubuntu, { wsl: false, omarchy: true })).toBe("ubuntu");
  });

  // SPECSFY: SPEC-0070 AC-003 US-001 FR-001 FR-002 NFR-001
  // Since spec 0075 the Arch family without /usr/share/omarchy runs the linux
  // edition and every other edition refuses it, naming setupvibe linux.
  test("treats Arch/Omarchy os-release without /usr/share/omarchy as the Arch family of the linux edition", () => {
    for (const fields of [pureArch, omarchy461, archDerivative]) {
      expect(linuxSystemFromOsRelease(fields, plain)).toBe("arch");
      expect(linuxUnsupportedReason(fields, "arch", "", "x64", linuxSystems)).toBeUndefined();
      expect(linuxUnsupportedReason(fields, "arch", "", "x64", serverSystems)).toBe("Arch Linux and its derivatives run only the Linux edition: use setupvibe linux.");
      const detected = detectedFrom(fields, false, omarchySystems);
      expect(editionRefusal("omarchy", detected, "linux")).toBe("The Omarchy edition requires Omarchy (/usr/share/omarchy). On Arch Linux and its derivatives, use setupvibe linux.");
    }

    const fedora = osRelease("fedora", "41");
    expect(linuxUnsupportedReason(fedora, undefined, "41", "x64", linuxSystems)).toBe("This operating system is not supported.");
  });
});
