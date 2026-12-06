/** The Linux entry point runs as `setupvibe`, with its own docs and inventory. */
import { expect, test } from "bun:test";
import { join } from "node:path";
import pkg from "../../package.json";

const root = join(import.meta.dir, "../..");

function run(args: string[]) {
  const proc = Bun.spawnSync(["bun", "run", "linux/src/main.ts", ...args], { cwd: root, env: { ...process.env, NO_COLOR: "1" }, stdin: "ignore" });
  return { code: proc.exitCode, stdout: proc.stdout.toString() };
}

// SPECSFY: SPEC-0006 AC-003 US-001 FR-001
// SPECSFY: SPEC-0026 AC-001 US-001 FR-001
test("--version prints the binary name and the package version", () => {
  const { code, stdout } = run(["--version"]);
  expect(code).toBe(0);
  expect(stdout.trim()).toBe(`setupvibe ${pkg.version}`);
});

// SPECSFY: SPEC-0006 AC-003 US-001 FR-001
// SPECSFY: SPEC-0020 AC-002 US-001 FR-001 NFR-001
// SPECSFY: SPEC-0026 AC-001 US-001 FR-001
test("--skill embeds the Linux documentation", () => {
  const { code, stdout } = run(["--skill"]);
  expect(code).toBe(0);
  expect(stdout).toContain("Embedded documentation of setupvibe v");
  expect(stdout).toContain("~/.setupvibe/");
});

// SPECSFY: SPEC-0006 AC-003 US-001 FR-001
// SPECSFY: SPEC-0026 AC-001 US-001 FR-001
test("about --json reports the Linux edition and the shared data directory", () => {
  const { code, stdout } = run(["about", "--json"]);
  expect(code).toBe(0);
  const data = JSON.parse(stdout).data;
  expect(JSON.stringify(data)).toContain("setupvibe");
  expect(JSON.stringify(data)).toContain(".setupvibe");
});
