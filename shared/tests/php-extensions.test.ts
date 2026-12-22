/**
 * The PECL extensions step of the mise PHP (spec 0086): an extension that does
 * not build for the installed PHP, such as xdebug on a new minor, is reported
 * and left out of php.ini, and the PHP install goes on with the others.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Cmd, CmdResult, Runner } from "../exec/runner";
import { phpExtensionsStep } from "../install/methods";
import { phpInstallDir } from "../install/php";

const homes: string[] = [];
afterEach(() => {
  for (const h of homes.splice(0)) rmSync(h, { recursive: true, force: true });
});

function fakeRunner(failing: string[]): { runner: Runner; calls: string[][] } {
  const calls: string[][] = [];
  const runner: Runner = {
    dryRun: false,
    async exec(cmd: Cmd): Promise<CmdResult> {
      const argv = (cmd as { argv: string[] }).argv;
      calls.push(argv);
      if (argv[0]!.endsWith("/php")) return { code: 0, stdout: "Core\ngd\n", stderr: "" };
      const ext = argv[argv.length - 1]!;
      if (failing.includes(ext)) return { code: 1, stdout: "", stderr: `ERROR: configure failed\nxdebug requires PHP < 8.6` };
      return { code: 0, stdout: "ok", stderr: "" };
    },
  };
  return { runner, calls };
}

describe("php:extensions", () => {
  test("a failing extension is warned about, skipped in php.ini, and the step still succeeds", async () => {
    const home = mkdtempSync(join(tmpdir(), "sv-pecl-"));
    homes.push(home);
    const dir = phpInstallDir(home, "debian", "8.6.0");
    mkdirSync(join(dir, "bin"), { recursive: true });
    const warnings: string[] = [];
    const step = phpExtensionsStep(home, "debian", "8.6.0", (m) => warnings.push(m));
    const { runner, calls } = fakeRunner(["xdebug"]);
    await step.action!(runner);
    expect(calls.filter((c) => c.includes("install")).map((c) => c[c.length - 1])).toEqual(["xdebug", "redis", "mongodb", "imagick", "yaml"]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("xdebug");
    expect(warnings[0]).toContain("8.6.0");
    const ini = readFileSync(join(dir, "conf.d", "php.ini"), "utf8");
    expect(ini).not.toContain("xdebug");
    for (const name of ["redis", "mongodb", "imagick", "yaml"]) expect(ini).toContain(`extension=${name}.so`);
  });

  test("with every extension building, nothing is warned and all are enabled", async () => {
    const home = mkdtempSync(join(tmpdir(), "sv-pecl-"));
    homes.push(home);
    const dir = phpInstallDir(home, "debian", "8.5.1");
    mkdirSync(join(dir, "bin"), { recursive: true });
    const warnings: string[] = [];
    await phpExtensionsStep(home, "debian", "8.5.1", (m) => warnings.push(m)).action!(fakeRunner([]).runner);
    expect(warnings).toEqual([]);
    expect(readFileSync(join(dir, "conf.d", "php.ini"), "utf8")).toContain("zend_extension=xdebug.so");
  });

  test("a PHP version that is not installed still fails the step", async () => {
    const home = mkdtempSync(join(tmpdir(), "sv-pecl-"));
    homes.push(home);
    const step = phpExtensionsStep(home, "debian", "8.4.0", () => {});
    await expect(step.action!(fakeRunner([]).runner)).rejects.toThrow("not installed");
  });
});
