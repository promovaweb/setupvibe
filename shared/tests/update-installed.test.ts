/**
 * Version of the executable on disk (spec 0038, FR-003 and FR-004): the
 * probe reads `stat` and runs `<executable> --version` only when the file
 * changed, and the restart command follows the unit and the user.
 */
import { describe, expect, test } from "bun:test";
import { INSTALL_COMMAND, parseVersionOutput } from "../state/update.ts";
import { InstalledProbe, installedState, restartFor, type FileStamp } from "../service/installed.ts";

describe("installed version probe", () => {
  // SPECSFY: SPEC-0038 AC-006 US-002 FR-003 NFR-002
  test("AC-006 a sonda roda --version só quando o arquivo muda e ignora saída inválida", async () => {
    let stamp: FileStamp | undefined = { ino: 1, size: 100, mtimeMs: 1000 };
    let output: string | undefined = "setupvibe 2.0.1\n";
    const runs: Array<{ argv: string[]; timeoutMs: number }> = [];
    const probe = new InstalledProbe({
      executable: "/opt/sv/setupvibe",
      compiled: true,
      stat: () => stamp,
      run: async (argv, timeoutMs) => {
        runs.push({ argv, timeoutMs });
        return output;
      },
    });
    expect(await probe.read()).toBe("2.0.1");
    expect(await probe.read()).toBe("2.0.1");
    expect(runs).toEqual([{ argv: ["/opt/sv/setupvibe", "--version"], timeoutMs: 3000 }]);

    // The installer renames a new file over the old one: the inode changes.
    stamp = { ino: 2, size: 120, mtimeMs: 2000 };
    output = "! warning on stdout\nsetupvibe 2.0.2-dev.3\n";
    expect(await probe.read()).toBe("2.0.2-dev.3");
    expect(runs.length).toBe(2);

    // Output without a version, a failed run (undefined) and a missing file give an unknown version.
    stamp = { ino: 3, size: 1, mtimeMs: 3000 };
    output = "no version here";
    expect(await probe.read()).toBeUndefined();
    stamp = { ino: 4, size: 1, mtimeMs: 4000 };
    output = undefined;
    expect(await probe.read()).toBeUndefined();
    stamp = undefined;
    expect(await probe.read()).toBeUndefined();

    // Outside a compiled binary nothing runs.
    const source = new InstalledProbe({ executable: "/usr/bin/bun", compiled: false, stat: () => ({ ino: 1, size: 1, mtimeMs: 1 }), run: async () => "bun 1.4.5" });
    expect(await source.read()).toBeUndefined();

    expect(parseVersionOutput("setupvibe-server 2.0.0\n")).toBe("2.0.0");
    expect(INSTALL_COMMAND).toBe("curl --proto '=https' --tlsv1.2 -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh | sh");
    expect(restartFor({ unitInstalled: true, root: false, executable: "/opt/sv/setupvibe", edition: "linux" })).toEqual({ command: "sudo systemctl restart setupvibe", mode: "systemd" });
    expect(installedState("2.0.0", undefined, { command: "x", mode: "manual" })).toBeNull();
  });
});
