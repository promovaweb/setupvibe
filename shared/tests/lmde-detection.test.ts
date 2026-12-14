/** SPEC-0065: LMDE (Linux Mint Debian Edition) detected as a Debian derivative. */
import { describe, expect, test } from "bun:test";
import {
  distroInfoFromOsRelease,
  linuxNameFromOsRelease,
  linuxSystemFromOsRelease,
  linuxUnsupportedReason,
  linuxVersionFromOsRelease,
  parseOsRelease,
} from "../system/detect";
import development from "../../linux/inventory.json";
import server from "../../server/inventory.json";
import type { System } from "../inventory";

const linuxSystems = development.systems as System[];
const serverSystems = server.systems as System[];
const plain = { wsl: false, omarchy: false };

/** /etc/os-release of LMDE 7 "Gigi" as shipped. */
const lmde7 = parseOsRelease([
  'PRETTY_NAME="LMDE 7 (Gigi)"',
  'NAME="LMDE"',
  'VERSION_ID="7"',
  'VERSION="7 (Gigi)"',
  "VERSION_CODENAME=gigi",
  "ID=linuxmint",
  "ID_LIKE=debian",
  "DEBIAN_CODENAME=trixie",
].join("\n"));

/** LMDE 6 "Faye", on Debian 12 bookworm. */
const lmde6 = parseOsRelease([
  'PRETTY_NAME="LMDE 6 (faye)"',
  'NAME="LMDE"',
  'VERSION_ID="6"',
  "VERSION_CODENAME=faye",
  "ID=linuxmint",
  "ID_LIKE=debian",
  "DEBIAN_CODENAME=bookworm",
].join("\n"));

/** LMDE 5 "Elsie", on Debian 11 bullseye. */
const lmde5 = parseOsRelease([
  'PRETTY_NAME="LMDE 5 (elsie)"',
  'NAME="LMDE"',
  'VERSION_ID="5"',
  "VERSION_CODENAME=elsie",
  "ID=linuxmint",
  "ID_LIKE=debian",
  "DEBIAN_CODENAME=bullseye",
].join("\n"));

/** Linux Mint 22.1 on Ubuntu noble. */
const mint22 = parseOsRelease([
  'NAME="Linux Mint"',
  'VERSION="22.1 (Xia)"',
  "ID=linuxmint",
  "ID_LIKE=\"ubuntu debian\"",
  'PRETTY_NAME="Linux Mint 22.1"',
  'VERSION_ID="22.1"',
  "VERSION_CODENAME=xia",
  "UBUNTU_CODENAME=noble",
].join("\n"));

const debian13 = parseOsRelease('PRETTY_NAME="Debian GNU/Linux 13 (trixie)"\nID=debian\nVERSION_ID="13"\nVERSION_CODENAME=trixie');
const ubuntu24 = parseOsRelease('PRETTY_NAME="Ubuntu 24.04.1 LTS"\nID=ubuntu\nID_LIKE=debian\nVERSION_ID="24.04"\nVERSION_CODENAME=noble\nUBUNTU_CODENAME=noble');
const zorin18 = parseOsRelease('PRETTY_NAME="Zorin OS 18"\nID=zorin\nID_LIKE="ubuntu debian"\nVERSION_ID="18"\nVERSION_CODENAME=noble\nUBUNTU_CODENAME=noble');

describe("SPEC-0065 LMDE detection", () => {
  // SPECSFY: SPEC-0065 AC-001 US-001 FR-001 NFR-001
  test("LMDE 7 resolves to Debian trixie for the APT repositories", () => {
    expect(distroInfoFromOsRelease(lmde7)).toEqual({ distro: "debian", codename: "trixie" });
    expect(linuxSystemFromOsRelease(lmde7, plain)).toBe("debian");
    expect(linuxVersionFromOsRelease(lmde7)).toBe("13");
  });

  // SPECSFY: SPEC-0065 AC-001 US-001 FR-001
  test("LMDE without DEBIAN_CODENAME falls back to VERSION_CODENAME, and NAME marks LMDE without ID_LIKE", () => {
    const noDebianCodename = parseOsRelease('NAME="LMDE"\nID=linuxmint\nID_LIKE=debian\nVERSION_ID="7"\nVERSION_CODENAME=trixie');
    expect(distroInfoFromOsRelease(noDebianCodename)).toEqual({ distro: "debian", codename: "trixie" });
    const byName = parseOsRelease('NAME="LMDE"\nPRETTY_NAME="LMDE 6 (faye)"\nID=linuxmint\nVERSION_ID="6"\nDEBIAN_CODENAME=bookworm');
    expect(linuxSystemFromOsRelease(byName, plain)).toBe("debian");
    expect(distroInfoFromOsRelease(byName)).toEqual({ distro: "debian", codename: "bookworm" });
  });

  // SPECSFY: SPEC-0065 AC-002 US-001 FR-002 NFR-001
  test("LMDE 6 and 7 pass the Debian minimum through their base codename", () => {
    expect(linuxVersionFromOsRelease(lmde6)).toBe("12");
    expect(linuxUnsupportedReason(lmde6, "debian", linuxVersionFromOsRelease(lmde6), "x64", linuxSystems)).toBeUndefined();
    expect(linuxUnsupportedReason(lmde7, "debian", linuxVersionFromOsRelease(lmde7), "x64", linuxSystems)).toBeUndefined();
    expect(linuxUnsupportedReason(lmde7, "debian", linuxVersionFromOsRelease(lmde7), "x64", serverSystems)).toBeUndefined();
  });

  // SPECSFY: SPEC-0065 AC-002 US-001 FR-002
  test("LMDE 5 and older are refused with the old-system message", () => {
    expect(linuxVersionFromOsRelease(lmde5)).toBe("11");
    expect(linuxUnsupportedReason(lmde5, "debian", linuxVersionFromOsRelease(lmde5), "x64", linuxSystems)).toBe("debian 11 is older than the minimum 12.");
    const lmde4 = parseOsRelease('NAME="LMDE"\nID=linuxmint\nID_LIKE=debian\nVERSION_ID="4"\nDEBIAN_CODENAME=buster');
    expect(linuxVersionFromOsRelease(lmde4)).toBe("10");
    expect(linuxUnsupportedReason(lmde4, "debian", "10", "x64", linuxSystems)).toContain("older than the minimum 12");
  });

  // SPECSFY: SPEC-0065 AC-002 US-001 FR-002
  test("an LMDE codename not in the table maps by its own number", () => {
    const lmde8 = parseOsRelease('NAME="LMDE"\nID=linuxmint\nID_LIKE=debian\nVERSION_ID="8"\nDEBIAN_CODENAME=duke');
    expect(linuxVersionFromOsRelease(lmde8)).toBe("14");
    expect(distroInfoFromOsRelease(lmde8)).toEqual({ distro: "debian", codename: "duke" });
  });

  // SPECSFY: SPEC-0065 AC-003 US-001 FR-003
  test("the name shown in the TUI, web and doctor is LMDE N (Debian codename)", () => {
    expect(linuxNameFromOsRelease(lmde7)).toBe("LMDE 7 (Debian trixie)");
    expect(linuxNameFromOsRelease(lmde6)).toBe("LMDE 6 (Debian bookworm)");
    expect(linuxNameFromOsRelease(lmde5)).toBe("LMDE 5 (Debian bullseye)");
  });

  // SPECSFY: SPEC-0065 AC-003 US-001 FR-003 NFR-001
  test("other systems keep PRETTY_NAME and VERSION_ID", () => {
    expect(linuxNameFromOsRelease(mint22)).toBe("Linux Mint 22.1");
    expect(linuxNameFromOsRelease(debian13)).toBe("Debian GNU/Linux 13 (trixie)");
    expect(linuxNameFromOsRelease(parseOsRelease("ID=debian"))).toBe("Linux");
    expect(linuxVersionFromOsRelease(mint22)).toBe("22.1");
    expect(linuxVersionFromOsRelease(ubuntu24)).toBe("24.04");
  });

  // SPECSFY: SPEC-0065 AC-004 NFR-001 FR-001 FR-002
  test("Ubuntu-based Mint, Debian, Ubuntu and Zorin keep their detection", () => {
    expect(linuxSystemFromOsRelease(mint22, plain)).toBe("mint");
    expect(distroInfoFromOsRelease(mint22)).toEqual({ distro: "ubuntu", codename: "noble", ubuntuCodename: "noble" });
    expect(linuxSystemFromOsRelease(debian13, plain)).toBe("debian");
    expect(distroInfoFromOsRelease(debian13)).toEqual({ distro: "debian", codename: "trixie" });
    expect(linuxSystemFromOsRelease(ubuntu24, plain)).toBe("ubuntu");
    expect(distroInfoFromOsRelease(ubuntu24)).toEqual({ distro: "ubuntu", codename: "noble", ubuntuCodename: "noble" });
    expect(linuxSystemFromOsRelease(zorin18, plain)).toBe("zorin");
    expect(distroInfoFromOsRelease(zorin18)).toEqual({ distro: "ubuntu", codename: "noble", ubuntuCodename: "noble" });
  });

  // SPECSFY: SPEC-0065 AC-004 NFR-001 FR-002
  test("Mint 21 is still refused by the Mint minimum and Mint 22 accepted", () => {
    const mint21 = parseOsRelease('NAME="Linux Mint"\nID=linuxmint\nID_LIKE="ubuntu debian"\nVERSION_ID="21.3"\nUBUNTU_CODENAME=jammy');
    expect(linuxSystemFromOsRelease(mint21, plain)).toBe("mint");
    expect(linuxUnsupportedReason(mint21, "mint", linuxVersionFromOsRelease(mint21), "x64", linuxSystems)).toContain("older than the minimum 22");
    expect(linuxUnsupportedReason(mint22, "mint", linuxVersionFromOsRelease(mint22), "x64", linuxSystems)).toBeUndefined();
  });

  // SPECSFY: SPEC-0065 AC-004 NFR-001 FR-003
  test("LMDE inside WSL is not a case: WSL detection keeps reading Debian and Ubuntu only", () => {
    expect(linuxSystemFromOsRelease(debian13, { wsl: true, omarchy: false })).toBe("wsl");
    expect(linuxSystemFromOsRelease(lmde7, { wsl: false, omarchy: true })).toBe("debian");
  });
});
