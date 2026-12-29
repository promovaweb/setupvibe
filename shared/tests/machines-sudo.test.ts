/**
 * sudo on the managed machines (spec 0118, US-007: AC-027, AC-028).
 * The probe and the elevated sessions go through the fake SSH runner; the
 * sudo password lives only in memory and only on the stdin of `ssh`.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { AppError } from "../core/app/errors.ts";
import { addMachine } from "../machines/store.ts";
import {
  askSudoPassword,
  elevatedCommand,
  elevatedStdin,
  parseSudoProbe,
  runElevated,
  SUDO_PROBE_SCRIPT,
  sudoMode,
  verifySudoPassword,
} from "../machines/sudo.ts";
import { blockRealProcesses, everything, fakeRunner, setupFakeHome, trustInFile, type FakeHome } from "./machines-fakes.ts";

let fake: FakeHome;
let unblock: () => void;
const PASSWORD = "S3nh@-do-sudo-unica";

beforeEach(() => {
  fake = setupFakeHome("sv-machines-sudo-");
  unblock = blockRealProcesses();
  addMachine({ name: "web-1", address: "203.0.113.10", user: "deploy" }, { home: fake.home });
  trustInFile(fake, "203.0.113.10");
});

afterEach(() => {
  unblock();
  fake.restore();
});

describe("machines sudo", () => {
  // SPECSFY: SPEC-0118 AC-027 US-007 FR-013 NFR-005
  test("AC-027: root runs without sudo, sudo -n true passing uses sudo -n, no sudo refuses with the reason", async () => {
    expect(SUDO_PROBE_SCRIPT).toMatch(/id -u/);
    expect(SUDO_PROBE_SCRIPT).toMatch(/sudo -n/);
    expect(parseSudoProbe("SV_SUDO=root\n")).toBe("root");
    expect(parseSudoProbe("motd line\nSV_SUDO=nopasswd\n")).toBe("nopasswd");
    expect(parseSudoProbe("SV_SUDO=password\n")).toBe("password");
    expect(parseSudoProbe("SV_SUDO=none\n")).toBe("none");
    expect(parseSudoProbe("garbage")).toBe("none");

    for (const mode of ["root", "nopasswd", "password", "none"] as const) {
      const { run, sshCalls } = fakeRunner(fake, { ssh: () => ({ code: 0, stdout: `SV_SUDO=${mode}\n`, stderr: "" }) });
      expect(await sudoMode("web-1", { run, home: fake.home })).toBe(mode);
      expect(sshCalls[0]!.remote).toEqual(["sh", "-s"]);
      expect(sshCalls[0]!.req.stdin).toBe(SUDO_PROBE_SCRIPT);
      expect(sshCalls[0]!.req.argv).toContain("BatchMode=yes");
    }

    expect(elevatedCommand("root", "n1")).toEqual(["sh", "-s"]);
    expect(elevatedCommand("nopasswd", "n1")).toEqual(["sudo", "-n", "sh", "-s"]);
    expect(() => elevatedCommand("none", "n1")).toThrow(/sudo/);
    expect(elevatedStdin("root", "echo hi\n", {})).toBe("echo hi\n");
    expect(elevatedStdin("nopasswd", "echo hi\n", {})).toBe("echo hi\n");

    // A run in "none" refuses with the reason "sudo" and a next step.
    const { run } = fakeRunner(fake, { ssh: () => ({ code: 0, stdout: "", stderr: "" }) });
    let refused: unknown;
    try {
      await runElevated("web-1", "none", "true\n", {}, { run, home: fake.home });
    } catch (e) {
      refused = e;
    }
    expect(refused).toBeInstanceOf(AppError);
    expect((refused as AppError).details).toMatchObject({ reason: "sudo" });
    expect((refused as AppError).message).toMatch(/sudo/);
  });

  // SPECSFY: SPEC-0118 AC-028 US-007 FR-013 NFR-001
  test("AC-028: the password is read in a hidden field only on a terminal and goes only as the first stdin line of sudo -S -k -p ''", async () => {
    const asked: string[] = [];
    const promptSecret = async (label: string) => {
      asked.push(label);
      return PASSWORD;
    };
    expect(await askSudoPassword("web-1", { interactive: true, promptSecret, home: fake.home })).toBe(PASSWORD);
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatch(/sudo/);
    expect(asked[0]).toMatch(/web-1/);
    let noTerminal: unknown;
    try {
      await askSudoPassword("web-1", { interactive: false, promptSecret, home: fake.home });
    } catch (e) {
      noTerminal = e;
    }
    expect(asked).toHaveLength(1);
    expect((noTerminal as AppError).details).toMatchObject({ reason: "sudo" });
    expect((noTerminal as AppError).message).toMatch(/machines tailscale install web-1/);
    await expect(askSudoPassword("web-1", { interactive: true, promptSecret: async () => "a\nb", home: fake.home })).rejects.toThrow();

    // The remote command: sudo -S -k -p '' and a fixed reader that hands the rest to sh -s.
    const tokens = elevatedCommand("password", "abc123");
    expect(tokens.slice(0, 5)).toEqual(["sudo", "-S", "-k", "-p", "''"]);
    expect(tokens.join(" ")).toContain("SVBEGIN-abc123");
    expect(tokens.join(" ")).toContain("exec sh -s");
    expect(tokens.join(" ")).not.toContain(PASSWORD);
    const stdin = elevatedStdin("password", "echo script\n", { password: PASSWORD, nonce: "abc123" });
    expect(stdin).toBe(`${PASSWORD}\nSVBEGIN-abc123\necho script\n`);
    expect(() => elevatedStdin("password", "x", { nonce: "abc123" })).toThrow();

    // Through ssh: only the stdin carries it, never argv nor env.
    const { run, calls, sshCalls } = fakeRunner(fake, { ssh: () => ({ code: 0, stdout: "ok\n", stderr: "" }) });
    const result = await runElevated("web-1", "password", "echo script\n", { password: PASSWORD }, { run, home: fake.home });
    expect(result.code).toBe(0);
    const call = sshCalls[0]!;
    expect(call.req.stdin!.startsWith(`${PASSWORD}\nSVBEGIN-`)).toBe(true);
    expect(call.req.stdin!.endsWith("echo script\n")).toBe(true);
    for (const c of calls) {
      expect(c.argv.join(" ")).not.toContain(PASSWORD);
      expect(everything(c.env ?? {})).not.toContain(PASSWORD);
    }
    // A wrong password gives the reason "sudo"; the check sends only the password line.
    const wrong = fakeRunner(fake, { ssh: () => ({ code: 1, stdout: "", stderr: "Sorry, try again.\nsudo: 1 incorrect password attempt" }) });
    let bad: unknown;
    try {
      await verifySudoPassword("web-1", PASSWORD, { run: wrong.run, home: fake.home });
    } catch (e) {
      bad = e;
    }
    expect((bad as AppError).details).toMatchObject({ reason: "sudo" });
    expect(wrong.sshCalls[0]!.req.stdin).toBe(`${PASSWORD}\n`);
    expect(everything((bad as AppError).message, (bad as AppError).details)).not.toContain(PASSWORD);
    const notAllowed = fakeRunner(fake, { ssh: () => ({ code: 1, stdout: "", stderr: "deploy is not in the sudoers file." }) });
    await expect(verifySudoPassword("web-1", PASSWORD, { run: notAllowed.run, home: fake.home })).rejects.toThrow(/sudo/);
  });
});
