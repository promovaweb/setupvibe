/**
 * Secure SSH connection: trust/fingerprint confirmation, changed identity
 * refusal, strict host key checking, password-only terminal rule, and
 * shell escaping (spec 0118, US-004: AC-015, AC-016, AC-017, AC-018, AC-031).
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { addMachine, getMachine, setMachineHostFingerprint } from "../machines/store.ts";
import {
  buildSshArgv,
  classifySshError,
  resolveTarget,
  sanitizeRemoteText,
  shellQuote,
  sshConfigWarnings,
  trustMachine,
  type SshRunRequest,
  type SshRunResult,
} from "../machines/ssh.ts";

let root: string;
let fakeHome: string;
let savedSetupvibeHome: string | undefined;
let savedHome: string | undefined;

const HOST_KEY_B64 = "AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl";
const HOST_KEY_FP = `SHA256:${createHash("sha256").update(Buffer.from(HOST_KEY_B64, "base64")).digest("base64").replace(/=+$/, "")}`;
const OTHER_KEY_B64 = "AAAAC3NzaC1lZDI1NTE5AAAAIDifferentHostKeyBlob123456789012345678901234";

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "sv-machines-connect-"));
  fakeHome = join(root, "home");
  mkdirSync(join(fakeHome, ".ssh"), { recursive: true, mode: 0o700 });
  savedSetupvibeHome = process.env[HOME_VARIABLE];
  savedHome = process.env.HOME;
  process.env[HOME_VARIABLE] = join(root, ".setupvibe");
  process.env.HOME = fakeHome;
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
  if (savedSetupvibeHome === undefined) delete process.env[HOME_VARIABLE];
  else process.env[HOME_VARIABLE] = savedSetupvibeHome;
  if (savedHome === undefined) delete process.env.HOME;
  else process.env.HOME = savedHome;
});

describe("machines secure SSH", () => {
  // SPECSFY: SPEC-0118 AC-015 US-004 FR-008 NFR-003
  test("AC-015: trust scans host keys, preserves existing known_hosts byte-for-byte & mode, supports non-22 port and rejects mismatched --fingerprint", async () => {
    const khPath = join(fakeHome, ".ssh", "known_hosts");
    const existingContent = "# existing comment\n198.51.100.1 ssh-ed25519 AAAAC3EXISTING\n";
    writeFileSync(khPath, existingContent, { mode: 0o640 });

    const machine = addMachine({ name: "web-1", address: "203.0.113.10", user: "deploy", port: 2222 }, { home: fakeHome });

    const fakeRun = async (req: SshRunRequest): Promise<SshRunResult> => {
      if (req.argv[0] === "ssh-keygen" && req.argv.includes("-F")) {
        return { code: 1, stdout: "", stderr: "" };
      }
      if (req.argv[0] === "ssh-keyscan") {
        expect(req.argv).toContain("-T");
        expect(req.argv).toContain("5");
        expect(req.argv).toContain("-p");
        expect(req.argv).toContain("2222");
        return { code: 0, stdout: `[203.0.113.10]:2222 ssh-ed25519 ${HOST_KEY_B64}\n`, stderr: "" };
      }
      return { code: 1, stdout: "", stderr: "unexpected" };
    };

    // Mismatched fingerprint refuses and does not modify known_hosts
    let mismatchErr: unknown;
    try {
      await trustMachine(machine, { fingerprint: "SHA256:WRONG", confirmed: true }, { home: fakeHome, run: fakeRun });
    } catch (e) {
      mismatchErr = e;
    }
    expect(mismatchErr).toBeInstanceOf(AppError);
    expect((mismatchErr as AppError).code).toBe(ExitCode.USAGE);
    expect(readFileSync(khPath, "utf8")).toBe(existingContent);

    // Matching fingerprint appends only the confirmed line, keeps existing bytes & mode 0640
    const res = await trustMachine(machine, { fingerprint: HOST_KEY_FP, confirmed: true }, { home: fakeHome, run: fakeRun });
    expect(res.trusted).toBe(true);
    expect(res.fingerprint).toBe(HOST_KEY_FP);
    const after = readFileSync(khPath, "utf8");
    expect(after.startsWith(existingContent)).toBe(true);
    expect(after.slice(existingContent.length)).toBe(`[203.0.113.10]:2222 ssh-ed25519 ${HOST_KEY_B64}\n`);
    expect(statSync(khPath).mode & 0o777).toBe(0o640);
    expect(getMachine("web-1", { home: fakeHome })!.hostFingerprint).toBe(HOST_KEY_FP);

    // Hashed known_hosts preserves existing |1| lines byte-for-byte and hashes the appended host
    const hashedBefore = `|1|c2FsdHNhbHRzYWx0c2FsdA==|aG1hY2htYWNobWFjaG1hYw== ssh-ed25519 AAAAC3EXISTING\n`;
    writeFileSync(khPath, hashedBefore, { mode: 0o600 });
    chmodSync(khPath, 0o600);
    const m2 = addMachine({ name: "web-hashed", address: "203.0.113.20", user: "deploy", port: 2222 }, { home: fakeHome });
    const hashedRes = await trustMachine(m2, { fingerprint: HOST_KEY_FP, confirmed: true }, { home: fakeHome, run: fakeRun });
    expect(hashedRes.trusted).toBe(true);
    const hashedAfter = readFileSync(khPath, "utf8");
    expect(hashedAfter.startsWith(hashedBefore)).toBe(true);
    const addedLine = hashedAfter.slice(hashedBefore.length);
    expect(addedLine).toMatch(/^\|1\|[A-Za-z0-9+/]+=*\|[A-Za-z0-9+/]+=* ssh-ed25519 /);
    expect(statSync(khPath).mode & 0o777).toBe(0o600);
  });

  // SPECSFY: SPEC-0118 AC-016 US-004 FR-008 NFR-003 NFR-005
  test("AC-016: changed host identity refuses every action and trust with quoted ssh-keygen -R hint for non-22 port", async () => {
    const khPath = join(fakeHome, ".ssh", "known_hosts");
    const oldKnown = `[203.0.113.10]:2222 ssh-ed25519 ${OTHER_KEY_B64}\n`;
    writeFileSync(khPath, oldKnown, { mode: 0o600 });

    const machine = addMachine({ name: "web-1", address: "203.0.113.10", user: "deploy", port: 2222 }, { home: fakeHome });
    setMachineHostFingerprint("web-1", HOST_KEY_FP, { home: fakeHome });

    const fakeRun = async (req: SshRunRequest): Promise<SshRunResult> => {
      if (req.argv[0] === "ssh-keygen" && req.argv.includes("-F")) {
        return { code: 0, stdout: `# Host [203.0.113.10]:2222 found: line 1\n${oldKnown}`, stderr: "" };
      }
      if (req.argv[0] === "ssh-keyscan") {
        return { code: 0, stdout: `[203.0.113.10]:2222 ssh-ed25519 ${HOST_KEY_B64}\n`, stderr: "" };
      }
      return { code: 255, stdout: "", stderr: "REMOTE HOST IDENTIFICATION HAS CHANGED!" };
    };

    // resolveTarget refuses with identity-changed and quoted ssh-keygen -R "[203.0.113.10]:2222"
    let resolveErr: unknown;
    try {
      await resolveTarget("web-1", { home: fakeHome, run: fakeRun });
    } catch (e) {
      resolveErr = e;
    }
    expect(resolveErr).toBeInstanceOf(AppError);
    expect((resolveErr as AppError).details?.reason).toBe("identity-changed");
    expect((resolveErr as AppError).message).toContain('ssh-keygen -R "[203.0.113.10]:2222"');

    // trust also refuses while old key is in known_hosts and never modifies known_hosts
    let trustErr: unknown;
    try {
      await trustMachine(machine, { confirmed: true }, { home: fakeHome, run: fakeRun });
    } catch (e) {
      trustErr = e;
    }
    expect(trustErr).toBeInstanceOf(AppError);
    expect((trustErr as AppError).details?.reason).toBe("identity-changed");
    expect(readFileSync(khPath, "utf8")).toBe(oldKnown);
  });

  // SPECSFY: SPEC-0118 AC-017 US-004 FR-008 FR-015 NFR-003
  test("AC-017: every ssh argv enforces StrictHostKeyChecking=yes, warns on weak ssh config, refuses unknown identity", async () => {
    const machine = addMachine({ name: "web-1", address: "203.0.113.10", user: "deploy", port: 22 }, { home: fakeHome });
    const argv = buildSshArgv(machine, { batchMode: true, remoteCommand: ["sh", "-s"] });

    // Strict options appear before -- and destination
    const sepIndex = argv.indexOf("--");
    expect(sepIndex).toBeGreaterThan(0);
    const opts = argv.slice(0, sepIndex).join(" ");
    expect(opts).toContain("-o StrictHostKeyChecking=yes");
    expect(opts).toContain("-o UpdateHostKeys=no");
    expect(opts).toContain("-o ConnectTimeout=5");
    expect(argv.join(" ")).not.toMatch(/accept-new|StrictHostKeyChecking=(no|off)|UserKnownHostsFile=\/dev\/null/i);

    // Warns on ~/.ssh/config turning off host key checking
    const warnings = sshConfigWarnings("Host web-1\n  StrictHostKeyChecking no\n  UserKnownHostsFile /dev/null\n", "~/.ssh/config");
    expect(warnings.length).toBeGreaterThanOrEqual(2);

    // Unknown identity in resolveTarget refuses with identity-unknown and points to machines trust
    const unknownRun = async (): Promise<SshRunResult> => ({ code: 1, stdout: "", stderr: "" });
    let err: unknown;
    try {
      await resolveTarget("web-1", { home: fakeHome, run: unknownRun });
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).details?.reason).toBe("identity-unknown");
    expect((err as AppError).message).toContain("machines trust");
  });

  // SPECSFY: SPEC-0118 AC-018 US-004 FR-009 NFR-001
  test("AC-018: non-interactive uses BatchMode=yes, interactive lets ssh prompt, never uses sshpass or SSHPASS", () => {
    const machine = addMachine({ name: "web-1", address: "203.0.113.10", user: "deploy" }, { home: fakeHome });

    const batchArgv = buildSshArgv(machine, { batchMode: true });
    expect(batchArgv).toContain("BatchMode=yes");
    expect(batchArgv.join(" ")).not.toMatch(/sshpass|SSHPASS|--password-stdin/);

    const ttyArgv = buildSshArgv(machine, { batchMode: false });
    expect(ttyArgv).not.toContain("BatchMode=yes");
    expect(ttyArgv.join(" ")).not.toMatch(/sshpass|SSHPASS|--password-stdin/);

    const classified = classifySshError("Permission denied (publickey,password).", 255, { batchMode: true });
    expect(classified.reason).toBe("needs-key");
  });

  // SPECSFY: SPEC-0118 AC-031 US-004 FR-015 NFR-003
  test("AC-031: single-quotes remote shell values, places destination after --, and strips control sequences", () => {
    const malicious = "a'; rm -rf ~ #";
    const quoted = shellQuote(malicious);
    expect(quoted).toBe("'a'\\''; rm -rf ~ #'");

    const machine = addMachine({ name: "web-1", address: "203.0.113.10", user: "deploy" }, { home: fakeHome });
    const argv = buildSshArgv(machine, { remoteCommand: ["sh", "-s"] });
    const sep = argv.indexOf("--");
    expect(argv[sep + 1]).toBe("deploy@203.0.113.10");
    expect(argv.slice(sep + 2)).toEqual(["sh", "-s"]);

    // Rejects leading hyphen destination even if constructed directly
    expect(() => buildSshArgv({ name: "bad", address: "-oProxyCommand=id", user: "deploy", port: 22 })).toThrow(AppError);

    // Strips ANSI / control chars and masks secrets
    const dirty = "\u001b[31mDebian\u0007 tskey-auth-k1234567890 secretValue";
    const clean = sanitizeRemoteText(dirty, { secrets: ["secretValue"] });
    expect(clean).not.toContain("\u001b");
    expect(clean).not.toContain("\u0007");
    expect(clean).toContain("tskey-••••");
    expect(clean).not.toContain("tskey-auth-k1234567890");
    expect(clean).not.toContain("secretValue");
  });

  // SPECSFY: SPEC-0118 AC-015 AC-016 AC-017 US-004 FR-008
  test("MA1b items 5, 7, 8: alias includes HostName/user/port, non-TTY trust --yes without --fingerprint refused, @revoked refused", async () => {
    // Item 5: sshAlias still passes -o HostName=<addr>, -l <user>, -p <port>
    const aliased = buildSshArgv({
      name: "box",
      address: "203.0.113.99",
      user: "newuser",
      port: 2222,
      sshAlias: "my-alias",
    });
    const sep = aliased.indexOf("--");
    expect(aliased.slice(0, sep).join(" ")).toContain("-o HostName=203.0.113.99");
    expect(aliased.slice(0, sep).join(" ")).toContain("-l newuser");
    expect(aliased.slice(0, sep).join(" ")).toContain("-p 2222");
    expect(aliased[sep + 1]).toBe("my-alias");

    // Item 7: non-TTY `machines trust --yes` without `--fingerprint` must refuse
    const { createMachinesCommand } = require("../commands/machines.ts");
    addMachine({ name: "trust-me", address: "203.0.113.77", user: "deploy" }, { home: fakeHome });
    const cmd = createMachinesCommand({
      home: fakeHome,
      run: async (req: SshRunRequest) => {
        if (req.argv[0] === "ssh-keyscan") return { code: 0, stdout: `203.0.113.77 ssh-ed25519 ${HOST_KEY_B64}\n`, stderr: "" };
        return { code: 1, stdout: "", stderr: "" };
      },
    });
    const trustCmd = cmd.subcommands!.find((c: { name: string }) => c.name === "trust")!;
    let trustErr: unknown;
    try {
      await trustCmd.run!({
        args: ["trust-me"],
        options: { yes: true },
        json: true,
        path: ["machines", "trust"],
        stdout: () => {},
        stderr: () => {},
        interactive: false,
      });
    } catch (e) {
      trustErr = e;
    }
    expect(trustErr).toBeInstanceOf(AppError);
    expect((trustErr as AppError).code).toBe(ExitCode.USAGE);

    // Item 8: @revoked entry in known_hosts must be refused by resolveTarget and trustMachine
    const khPath = join(fakeHome, ".ssh", "known_hosts");
    const revokedLine = `@revoked 203.0.113.77 ssh-ed25519 ${HOST_KEY_B64}\n`;
    writeFileSync(khPath, revokedLine, { mode: 0o600 });
    const revokedRun = async (req: SshRunRequest): Promise<SshRunResult> => {
      if (req.argv[0] === "ssh-keygen" && req.argv.includes("-F")) {
        return { code: 0, stdout: `# Host 203.0.113.77 found: line 1\n${revokedLine}`, stderr: "" };
      }
      if (req.argv[0] === "ssh-keyscan") {
        return { code: 0, stdout: `203.0.113.77 ssh-ed25519 ${HOST_KEY_B64}\n`, stderr: "" };
      }
      return { code: 1, stdout: "", stderr: "" };
    };
    let revErr: unknown;
    try {
      await resolveTarget("trust-me", { home: fakeHome, run: revokedRun });
    } catch (e) {
      revErr = e;
    }
    expect(revErr).toBeInstanceOf(AppError);
    expect((revErr as AppError).details?.reason).toBe("identity-changed");
  });
});
