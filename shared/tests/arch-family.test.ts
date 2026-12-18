/** SPEC-0075: Arch Linux and its derivatives on the linux edition, with pacman. */
import { describe, expect, test } from "bun:test";
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  isArchOsRelease,
  linuxSystemFromOsRelease,
  linuxUnsupportedReason,
  parseOsRelease,
  type DetectedSystem,
} from "../system/detect";
import { editionRefusal, suggestedEdition } from "../commands/edition";
import { itemSteps, nativeInstallCmd, nativeRefreshCmd, usesApt, usesPacman } from "../install/methods";
import {
  CALIBRE_TOOLS,
  calibreSystemPythonStep,
  removeSystemPythonWrappers,
  systemPythonWrapperMarker,
  usesEnvPythonShebang,
  writeSystemPythonWrappers,
} from "../install/items";
import type { Runner } from "../exec/runner";
import { initPlan } from "../init/plan";
import { removePlan } from "../ops/inventory-ops";
import { installKeysFor, profileItems, resolveInstall, type Inventory, type System } from "../inventory";
import { baseInventory, LINUX_SYSTEMS } from "../../platforms/base";
import development from "../../linux/inventory.json";
import omarchyInventory from "../../omarchy/inventory.json";
import server from "../../server/inventory.json";

const linuxSystems = development.systems as System[];
const serverSystems = server.systems as System[];
const omarchySystems = omarchyInventory.systems as System[];
const plain = { wsl: false, omarchy: false };
const linux = baseInventory("linux", LINUX_SYSTEMS);
const item = (id: string) => linux.items.find((i) => i.id === id)!;
const argvs = (steps: { commands: { argv: string[] }[] }[]) => steps.flatMap((s) => s.commands.map((c) => c.argv.join(" ")));

const family: Record<string, string> = {
  "Arch Linux": 'NAME="Arch Linux"\nPRETTY_NAME="Arch Linux"\nID=arch\nBUILD_ID=rolling',
  CachyOS: 'NAME="CachyOS Linux"\nPRETTY_NAME="CachyOS"\nID=cachyos\nID_LIKE=arch\nBUILD_ID=rolling',
  EndeavourOS: 'NAME="EndeavourOS"\nPRETTY_NAME="EndeavourOS"\nID="endeavouros"\nID_LIKE="arch"\nBUILD_ID=2024.06.25',
  Manjaro: 'NAME="Manjaro Linux"\nPRETTY_NAME="Manjaro Linux"\nID=manjaro\nID_LIKE=arch\nVERSION_ID="25.0.0"',
  BigLinux: 'NAME="BigLinux"\nPRETTY_NAME="BigLinux"\nID=biglinux\nID_LIKE="manjaro arch"\nBUILD_ID=rolling',
  Garuda: 'NAME="Garuda Linux"\nPRETTY_NAME="Garuda Linux"\nID=garuda\nID_LIKE=arch\nBUILD_ID=rolling',
};

const detected = (fields: Record<string, string>, allowed: readonly System[], headless = false): DetectedSystem => {
  const system = linuxSystemFromOsRelease(fields, plain);
  return {
    system, id: fields.ID ?? "linux", name: fields.PRETTY_NAME ?? "Linux", version: fields.VERSION_ID ?? "", arch: "x64",
    wsl: false, headless, publicIp: false, variant: headless ? "remote-headless" : "local",
    unsupportedReason: linuxUnsupportedReason(fields, system, fields.VERSION_ID ?? "", "x64", allowed),
  };
};

describe("SPEC-0075 detection and editions", () => {
  // SPECSFY: SPEC-0075 AC-001 US-001 FR-001
  test("Arch Linux, CachyOS, EndeavourOS, Manjaro, BigLinux and Garuda are the arch system", () => {
    for (const [name, text] of Object.entries(family)) {
      const fields = parseOsRelease(text);
      expect(isArchOsRelease(fields), name).toBe(true);
      expect(linuxSystemFromOsRelease(fields, plain), name).toBe("arch");
    }
  });

  // SPECSFY: SPEC-0075 AC-001 US-001 FR-001 NFR-001
  test("Omarchy keeps precedence and non-Arch systems keep their ids", () => {
    const omarchy = parseOsRelease('NAME="Omarchy"\nID=omarchy\nID_LIKE=arch\nBUILD_ID="4.6.1"');
    expect(linuxSystemFromOsRelease(omarchy, { wsl: false, omarchy: true })).toBe("omarchy");
    expect(linuxSystemFromOsRelease(parseOsRelease(family["Arch Linux"]!), { wsl: false, omarchy: true })).toBe("omarchy");
    expect(linuxSystemFromOsRelease(parseOsRelease('ID=custom\nID_LIKE="march"'), plain)).toBeUndefined();
    expect(linuxSystemFromOsRelease(parseOsRelease("ID=ubuntu\nID_LIKE=debian"), plain)).toBe("ubuntu");
  });

  // SPECSFY: SPEC-0075 AC-001 US-001 FR-001 FR-002
  test("the linux edition accepts the Arch family on x64 with no minimum version", () => {
    for (const text of Object.values(family)) {
      const fields = parseOsRelease(text);
      expect(linuxUnsupportedReason(fields, "arch", fields.VERSION_ID ?? "", "x64", linuxSystems)).toBeUndefined();
      expect(editionRefusal("linux", detected(fields, linuxSystems), "linux")).toBeUndefined();
    }
    expect(linuxUnsupportedReason(parseOsRelease(family["Arch Linux"]!), "arch", "", "arm64", linuxSystems)).toContain("arm64");
  });

  // SPECSFY: SPEC-0075 AC-002 US-001 FR-002
  test("server, remote and omarchy refuse the Arch family and name the linux edition", () => {
    const fields = parseOsRelease(family.CachyOS!);
    const onServer = detected(fields, serverSystems);
    expect(editionRefusal("server", onServer, "linux")).toBe("Arch Linux and its derivatives run only the Linux edition: use setupvibe linux.");
    expect(editionRefusal("remote", onServer, "linux")).toContain("setupvibe linux");
    expect(editionRefusal("omarchy", detected(fields, omarchySystems), "linux")).toBe("The Omarchy edition requires Omarchy (/usr/share/omarchy). On Arch Linux and its derivatives, use setupvibe linux.");
  });

  // SPECSFY: SPEC-0075 AC-002 US-001 FR-002
  test("the first launch suggests linux on the Arch family, graphical or not", () => {
    const fields = parseOsRelease(family["Arch Linux"]!);
    expect(suggestedEdition(detected(fields, linuxSystems), "linux")).toBe("linux");
    expect(suggestedEdition(detected(fields, linuxSystems, true), "linux")).toBe("linux");
  });

  // SPECSFY: SPEC-0075 AC-002 US-001 FR-002 NFR-001
  test("a non-Arch unknown distribution keeps the generic refusal", () => {
    const fedora = parseOsRelease('ID=fedora\nVERSION_ID="41"');
    expect(linuxUnsupportedReason(fedora, undefined, "41", "x64", linuxSystems)).toBe("This operating system is not supported.");
  });
});

describe("SPEC-0075 installer", () => {
  const script = join(import.meta.dir, "../../install.sh");
  const runWith = (osRelease: string, edition: string) => {
    const dir = mkdtempSync(join(tmpdir(), "sv-arch-install-"));
    try {
      const file = join(dir, "os-release");
      writeFileSync(file, osRelease);
      const r = Bun.spawnSync(["sh", script, "--edition", edition], { env: { ...process.env, SETUPVIBE_OS_RELEASE: file, SETUPVIBE_INSTALL_DRY_RUN: "1", SETUPVIBE_VERSION: "2.0.0-dev.89" } });
      return { code: r.exitCode, err: r.stderr.toString() };
    } finally { rmSync(dir, { recursive: true, force: true }); }
  };

  // SPECSFY: SPEC-0075 AC-003 US-001 FR-002
  test.skipIf(process.platform !== "linux")("install.sh accepts the Arch family for the linux edition", () => {
    for (const text of Object.values(family)) expect(runWith(text, "linux").code).toBe(0);
  });

  // SPECSFY: SPEC-0075 AC-003 US-001 FR-002
  test.skipIf(process.platform !== "linux")("install.sh refuses server, remote and omarchy on the Arch family with a clear message", () => {
    for (const edition of ["server", "remote", "omarchy"]) {
      const r = runWith(family.Manjaro!, edition);
      expect(r.code, edition).toBe(11);
      expect(r.err, edition).toContain("Arch Linux and its derivatives run only the linux edition");
    }
  });

  // SPECSFY: SPEC-0075 AC-003 US-001 FR-002 NFR-001
  test.skipIf(process.platform !== "linux")("install.sh keeps Debian and Ubuntu behavior for server and remote", () => {
    expect(runWith('ID=debian\nVERSION_ID="13"', "server").code).toBe(0);
    expect(runWith('ID=ubuntu\nVERSION_ID="24.04"', "remote").code).toBe(0);
    expect(runWith('ID=debian\nVERSION_ID="11"', "remote").code).toBe(11);
  });
});

describe("SPEC-0075 pacman", () => {
  // SPECSFY: SPEC-0075 AC-004 US-002 FR-003
  test("packages install with pacman -S --needed --noconfirm under sudo", () => {
    expect(usesPacman("arch")).toBe(true);
    expect(usesApt("arch")).toBe(false);
    expect(nativeInstallCmd("arch", ["zsh", "tmux"])).toEqual([{ argv: ["pacman", "-S", "--needed", "--noconfirm", "zsh", "tmux"], sudo: true, retries: 3 }]);
    expect(installKeysFor("arch")).toEqual(["arch", "arch-family", "linux", "unix", "all"]);
  });

  // SPECSFY: SPEC-0075 AC-004 US-002 FR-003
  test("init shows the full system upgrade with pacman -Syu in the plan before any install", () => {
    expect(nativeRefreshCmd("arch")).toEqual({ argv: ["pacman", "-Syu", "--noconfirm"], sudo: true, retries: 3 });
    const steps = initPlan({ inventory: linux, system: "arch", arch: "x64", distro: { distro: "arch", codename: "" } });
    expect(steps[0]!.id).toBe("package-index");
    expect(steps[0]!.description).toContain("pacman -Syu");
    const all = argvs(steps);
    expect(all.some((a) => a.startsWith("pacman -S --needed --noconfirm base-devel"))).toBe(true);
    expect(all.some((a) => a.includes("apt-get"))).toBe(false);
  });

  // SPECSFY: SPEC-0075 AC-004 US-002 FR-003 NFR-001
  test("remove uses pacman -R and Debian, Ubuntu and Omarchy keep their commands", () => {
    const removed = removePlan([item("tmux")], "arch", { includeNative: true });
    expect(argvs(removed.steps)).toEqual(["pacman -R --noconfirm tmux"]);
    expect(nativeInstallCmd("debian", ["zsh"])[0]!.argv[0]).toBe("apt-get");
    expect(nativeInstallCmd("omarchy", ["zsh"])[0]!.argv).toEqual(["omarchy", "pkg", "add", "zsh"]);
    expect(nativeRefreshCmd("ubuntu")!.argv).toEqual(["apt-get", "-o", "DPkg::Lock::Timeout=600", "update"]);
    expect(nativeRefreshCmd("omarchy")).toBeUndefined();
  });
});

describe("SPEC-0075 inventory on Arch", () => {
  const essential = profileItems(linux as Inventory, "essencial").map(item);

  // SPECSFY: SPEC-0075 AC-005 US-002 FR-004
  test("the linux inventory lists arch and every default item resolves without APT", () => {
    expect(linuxSystems).toContain("arch");
    expect(LINUX_SYSTEMS).toContain("arch");
    for (const it of essential) {
      const entry = resolveInstall(it, "arch");
      expect(entry, it.id).toBeDefined();
      if (entry!.method === "native") expect(entry!.repository, it.id).toBeUndefined();
      const steps = itemSteps(it, "arch", { arch: "x64", inventory: linux as Inventory, distro: { distro: "arch", codename: "" } });
      expect(argvs(steps).some((a) => a.includes("apt-get") || a.includes("dpkg")), it.id).toBe(false);
    }
  });

  // SPECSFY: SPEC-0075 AC-005 US-002 FR-004
  test("items without an Arch path are unavailable with a reason", () => {
    const unattended = resolveInstall(item("unattended-upgrades"), "arch")!;
    expect(unattended.method).toBe("unsupported");
    expect(unattended.reason).toBeTruthy();
    expect(removePlan([item("unattended-upgrades")], "arch").refused[0]!.reason).toBe("not available on arch");
    for (const it of linux.items) {
      const entry = resolveInstall(it, "arch");
      if (entry?.method === "unsupported") expect(entry.reason, it.id).toBeTruthy();
    }
  });

  // SPECSFY: SPEC-0075 AC-005 US-002 FR-004 FR-003
  test("native Arch entries use official package names", () => {
    expect(resolveInstall(item("build-deps"), "arch")!.packages).toContain("base-devel");
    expect(resolveInstall(item("pandoc"), "arch")!.packages).toEqual(["pandoc-cli"]);
    expect(resolveInstall(item("weasyprint"), "arch")!.packages).toEqual(["python-weasyprint"]);
    expect(resolveInstall(item("xmllint"), "arch")!.packages).toEqual(["libxml2"]);
    expect(resolveInstall(item("openssh-server"), "arch")!.packages).toEqual(["openssh"]);
  });
});

describe("SPEC-0075 services", () => {
  const ctx = { arch: "x64", inventory: linux as Inventory, distro: { distro: "arch", codename: "" } };

  // SPECSFY: SPEC-0075 AC-006 US-002 FR-004 FR-003
  test("Docker installs docker, docker-compose and docker-buildx and enables the service", () => {
    const steps = itemSteps(item("docker"), "arch", ctx);
    const all = argvs(steps);
    expect(all).toContain("pacman -S --needed --noconfirm docker docker-compose docker-buildx");
    expect(all).toContain("systemctl enable --now docker.service");
  });

  // SPECSFY: SPEC-0075 AC-006 US-002 FR-004 FR-003
  test("Tailscale enables tailscaled and openssh-server enables sshd", () => {
    expect(argvs(itemSteps(item("tailscale"), "arch", ctx))).toEqual(["pacman -S --needed --noconfirm tailscale", "systemctl enable --now tailscaled.service"]);
    expect(argvs(itemSteps(item("openssh-server"), "arch", ctx))).toContain("systemctl enable --now sshd.service");
  });

  // SPECSFY: SPEC-0075 AC-006 US-002 FR-004 FR-003 NFR-001
  test("cronboard brings cronie on Arch only, and Debian keeps its own Docker packages", () => {
    const cron = argvs(itemSteps(item("cronboard"), "arch", ctx));
    expect(cron).toContain("pacman -S --needed --noconfirm cronie");
    expect(cron).toContain("systemctl enable --now cronie.service");
    expect(argvs(itemSteps(item("cronboard"), "debian", { ...ctx, distro: { distro: "debian", codename: "trixie" } })).some((a) => a.includes("cronie"))).toBe(false);
    const debianDocker = argvs(itemSteps(item("docker"), "debian", { ...ctx, distro: { distro: "debian", codename: "trixie" } }));
    expect(debianDocker.some((a) => a.includes("docker-ce"))).toBe(true);
    expect(debianDocker.some((a) => a.startsWith("systemctl enable"))).toBe(false);
  });
});

describe("SPEC-0075 cronboard verification", () => {
  // cronboard 1.2.1 has no --version flag and opens its TUI, which hung the
  // check of the Arch container test; mise reports the installed version.
  // SPECSFY: SPEC-0075 AC-006 US-002 FR-004 NFR-001
  test("cronboard is verified through mise, without opening its TUI", () => {
    const it = item("cronboard");
    expect(it.verify.command).toBe("mise where pipx:cronboard");
    expect(it.verify.expect).toBe(it.version);
    expect(it.verify.command).not.toContain("--version");
  });
});

describe("SPEC-0075 calibre system Python wrappers on Arch", () => {
  const ctx = { arch: "x64", inventory: linux as Inventory, distro: { distro: "arch", codename: "" } };
  const fakeRunner: Runner = {
    dryRun: false,
    exec: async () => ({ code: 0, stdout: "", stderr: "" }),
  };

  test("Arch adds calibre:python-wrappers after pacman install; Debian and Ubuntu do not", () => {
    const archSteps = itemSteps(item("calibre"), "arch", { ...ctx, home: "/tmp/arch-home" });
    expect(archSteps.map((s) => s.id)).toEqual(["calibre", "calibre:python-wrappers"]);
    expect(archSteps[1]!.action).toBeFunction();

    const debianSteps = itemSteps(item("calibre"), "debian", { ...ctx, distro: { distro: "debian", codename: "trixie" }, home: "/tmp/deb-home" });
    expect(debianSteps.map((s) => s.id)).toEqual(["calibre"]);

    const ubuntuSteps = itemSteps(item("calibre"), "ubuntu", { ...ctx, distro: { distro: "ubuntu", codename: "noble" }, home: "/tmp/ubu-home" });
    expect(ubuntuSteps.map((s) => s.id)).toEqual(["calibre"]);
  });

  test("writes wrappers only for existing /usr/bin targets with env python shebang, preserving regular files and symlinks", async () => {
    const dir = mkdtempSync(join(tmpdir(), "sv-calibre-wrap-"));
    try {
      const home = join(dir, "home");
      const usrBin = join(dir, "usr-bin");
      mkdirSync(usrBin, { recursive: true });

      // Two Arch-style calibre scripts with #!/usr/bin/env python3
      writeFileSync(join(usrBin, "ebook-convert"), "#!/usr/bin/env python3\nimport sys\nprint('ok', *sys.argv[1:])\n", { mode: 0o755 });
      writeFileSync(join(usrBin, "calibredb"), "#!/usr/bin/env python3\nprint('calibredb')\n", { mode: 0o755 });
      // A Debian-style script with absolute /usr/bin/python3 should be skipped
      writeFileSync(join(usrBin, "calibre"), "#!/usr/bin/python3\nprint('direct')\n", { mode: 0o755 });
      // A shell script should be skipped
      writeFileSync(join(usrBin, "web2disk"), "#!/bin/sh\necho hi\n", { mode: 0o755 });
      // A user-owned regular file in ~/.local/bin/ebook-meta must be preserved
      writeFileSync(join(usrBin, "ebook-meta"), "#!/usr/bin/env python3\nprint('meta')\n", { mode: 0o755 });
      const localBin = join(home, ".local", "bin");
      mkdirSync(localBin, { recursive: true });
      const userFile = join(localBin, "ebook-meta");
      writeFileSync(userFile, "#!/bin/sh\necho user-script\n", { mode: 0o755 });
      // A user symlink in ~/.local/bin/ebook-polish must also be preserved
      writeFileSync(join(usrBin, "ebook-polish"), "#!/usr/bin/env python3\nprint('polish')\n", { mode: 0o755 });
      const userLink = join(localBin, "ebook-polish");
      symlinkSync("/opt/custom/ebook-polish", userLink);

      // Fake system python that echoes its arguments so we can execute the generated wrapper
      const fakePython = join(dir, "sys-python3");
      writeFileSync(fakePython, "#!/bin/sh\nprintf 'SYS_PY:%s' \"$*\"\n", { mode: 0o755 });
      chmodSync(fakePython, 0o755);

      const warnings: string[] = [];
      const res = writeSystemPythonWrappers(home, "calibre", CALIBRE_TOOLS, {
        usrBin,
        systemPython: fakePython,
        warn: (msg) => warnings.push(msg),
      });

      expect(res.written).toEqual(["calibredb", "ebook-convert"]);
      expect(res.warnings).toHaveLength(2);
      expect(warnings.some((w) => w.includes(userFile))).toBe(true);
      expect(warnings.some((w) => w.includes(userLink))).toBe(true);

      // Generated wrapper content and permissions
      const wrapperPath = join(localBin, "ebook-convert");
      expect(existsSync(wrapperPath)).toBe(true);
      const content = readFileSync(wrapperPath, "utf8");
      expect(content).toContain(systemPythonWrapperMarker("calibre"));
      expect(content).toContain(fakePython);
      expect(content).toContain(join(usrBin, "ebook-convert"));
      expect(lstatSync(wrapperPath).mode & 0o111).toBeGreaterThan(0);

      // Executing the wrapper invokes systemPython with target and forwards args
      if (process.platform !== "win32") {
        const execRes = Bun.spawnSync([wrapperPath, "--version"]);
        expect(execRes.exitCode).toBe(0);
        expect(execRes.stdout.toString()).toBe(`SYS_PY:${join(usrBin, "ebook-convert")} --version`);
      }

      // Debian-style, shell script and absent tools were not wrapped
      expect(existsSync(join(localBin, "calibre"))).toBe(false);
      expect(existsSync(join(localBin, "web2disk"))).toBe(false);
      expect(existsSync(join(localBin, "lrfviewer"))).toBe(false);

      // User regular file and user symlink were preserved intact
      expect(readFileSync(userFile, "utf8")).toContain("user-script");
      expect(lstatSync(userLink).isSymbolicLink()).toBe(true);

      // Re-running over an existing SetupVibe wrapper succeeds idempotently without warnings
      const warnings2: string[] = [];
      const step = calibreSystemPythonStep(home, { usrBin, systemPython: fakePython, warn: (m) => warnings2.push(m) });
      await step.action!(fakeRunner);
      expect(warnings2).toHaveLength(2); // only the 2 user-owned paths
      expect(readFileSync(wrapperPath, "utf8")).toContain(systemPythonWrapperMarker("calibre"));
      expect(usesEnvPythonShebang(join(usrBin, "ebook-convert"))).toBe(true);
      expect(usesEnvPythonShebang(join(usrBin, "calibre"))).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("removePlan on Arch deletes only SetupVibe calibre wrappers and preserves user files and other markers", async () => {
    const dir = mkdtempSync(join(tmpdir(), "sv-calibre-rm-"));
    try {
      const home = join(dir, "home");
      const localBin = join(home, ".local", "bin");
      mkdirSync(localBin, { recursive: true });

      const managedConvert = join(localBin, "ebook-convert");
      const managedDb = join(localBin, "calibredb");
      const userCalibre = join(localBin, "calibre");
      const otherMarker = join(localBin, "ebook-meta");
      const userLink = join(localBin, "web2disk");

      writeFileSync(managedConvert, `#!/bin/sh\n${systemPythonWrapperMarker("calibre")}\nexec /usr/bin/python3 /usr/bin/ebook-convert "$@"\n`, { mode: 0o755 });
      writeFileSync(managedDb, `#!/bin/sh\n${systemPythonWrapperMarker("calibre")}\nexec /usr/bin/python3 /usr/bin/calibredb "$@"\n`, { mode: 0o755 });
      writeFileSync(userCalibre, "#!/bin/sh\necho my-own-calibre\n", { mode: 0o755 });
      writeFileSync(otherMarker, `#!/bin/sh\n${systemPythonWrapperMarker("other-item")}\nexec /usr/bin/python3 /usr/bin/ebook-meta "$@"\n`, { mode: 0o755 });
      symlinkSync("/usr/bin/web2disk", userLink);

      const archPlan = removePlan([item("calibre")], "arch", { includeNative: true, home });
      expect(archPlan.steps).toHaveLength(1);
      expect(argvs(archPlan.steps)).toEqual(["pacman -R --noconfirm calibre"]);
      expect(archPlan.steps[0]!.action).toBeFunction();

      await archPlan.steps[0]!.action!(fakeRunner);

      expect(existsSync(managedConvert)).toBe(false);
      expect(existsSync(managedDb)).toBe(false);
      expect(existsSync(userCalibre)).toBe(true);
      expect(readFileSync(userCalibre, "utf8")).toContain("my-own-calibre");
      expect(existsSync(otherMarker)).toBe(true);
      expect(lstatSync(userLink).isSymbolicLink()).toBe(true);

      // Direct helper returns empty when nothing managed remains
      expect(removeSystemPythonWrappers(home, "calibre", CALIBRE_TOOLS)).toEqual([]);

      // Debian removePlan has no wrapper cleanup action
      const debPlan = removePlan([item("calibre")], "debian", { includeNative: true, home });
      expect(debPlan.steps).toHaveLength(1);
      expect(debPlan.steps[0]!.action).toBeUndefined();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
