/**
 * Local SSH keys listing, ed25519 creation, idempotent install, and
 * removal with last-key refusal (spec 0118, US-003: AC-011, AC-012, AC-013, AC-014).
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { addMachine, getMachine, setMachineHostFingerprint } from "../machines/store.ts";
import { createLocalKey, installKeyOnMachine, listLocalKeys, removeKeyFromMachine } from "../machines/keys.ts";
import { fingerprintFromBase64, type SshRunRequest, type SshRunResult } from "../machines/ssh.ts";

let root: string;
let fakeHome: string;
let savedSetupvibeHome: string | undefined;
let savedHome: string | undefined;

const PUB_ED = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl luiz@principal";
const PUB_ED_FP = fingerprintFromBase64(PUB_ED.split(" ")[1]!);
const HOST_KEY_B64 = "AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl";
const HOST_KEY_FP = fingerprintFromBase64(HOST_KEY_B64);
const KNOWN_HOST_LINE = `203.0.113.10 ssh-ed25519 ${HOST_KEY_B64}\n`;
const PUB_OLD = "ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABAQDKvTestKeyOld1234567890 old@laptop";
const PUB_ONLY = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIPublicOnlyKey123456789012345678901234567890 pub@only";
const PRIV_SECRET = "PRIVATE_KEY_BYTES_MUST_NEVER_APPEAR_ANYWHERE";

function seedKey(name: string, pubContent: string, withPrivate = true): { priv: string; pub: string } {
  const sshDir = join(fakeHome, ".ssh");
  mkdirSync(sshDir, { recursive: true, mode: 0o700 });
  const priv = join(sshDir, name);
  const pub = `${priv}.pub`;
  if (withPrivate) {
    writeFileSync(priv, `-----BEGIN OPENSSH PRIVATE KEY-----\n${PRIV_SECRET}\n-----END OPENSSH PRIVATE KEY-----\n`, { mode: 0o600 });
  }
  writeFileSync(pub, `${pubContent}\n`, { mode: 0o644 });
  return { priv, pub };
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "sv-machines-keys-"));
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

describe("machines keys", () => {
  // SPECSFY: SPEC-0118 AC-011 US-003 FR-005 NFR-001
  test("AC-011: lists local key pairs, detects passphrase & agent, marks public-only, never leaks private bytes", async () => {
    const ed = seedKey("id_ed25519", PUB_ED, true);
    seedKey("old_rsa", PUB_OLD, true);
    seedKey("orphan", PUB_ONLY, false);
    writeFileSync(join(fakeHome, ".ssh", "known_hosts"), "203.0.113.10 ssh-ed25519 AAAAC3...\n", { mode: 0o600 });

    addMachine({ name: "web-1", address: "203.0.113.10", user: "deploy", keyPath: ed.priv }, { home: fakeHome });

    const calls: SshRunRequest[] = [];
    const fakeRun = async (req: SshRunRequest): Promise<SshRunResult> => {
      calls.push(req);
      if (req.argv[0] === "ssh-keygen" && req.argv.includes("-l")) {
        const f = req.argv.at(-1)!;
        if (f.endsWith("id_ed25519.pub")) return { code: 0, stdout: "256 SHA256:FP_ED25519 luiz@principal (ED25519)\n", stderr: "" };
        if (f.endsWith("old_rsa.pub")) return { code: 0, stdout: "4096 SHA256:FP_OLD_RSA old@laptop (RSA)\n", stderr: "" };
        if (f.endsWith("orphan.pub")) return { code: 0, stdout: "256 SHA256:FP_ORPHAN pub@only (ED25519)\n", stderr: "" };
      }
      if (req.argv[0] === "ssh-keygen" && req.argv.includes("-y")) {
        const f = req.argv.at(-1)!;
        // id_ed25519 has no passphrase, old_rsa has a passphrase
        if (f.endsWith("id_ed25519")) return { code: 0, stdout: `${PUB_ED}\n`, stderr: "" };
        return { code: 255, stdout: "", stderr: "Load key: incorrect passphrase supplied" };
      }
      if (req.argv[0] === "ssh-add" && req.argv.includes("-l")) {
        return { code: 0, stdout: "256 SHA256:FP_ED25519 luiz@principal (ED25519)\n", stderr: "" };
      }
      return { code: 1, stdout: "", stderr: "unexpected" };
    };

    const keys = await listLocalKeys({ home: fakeHome, run: fakeRun });
    expect(keys).toHaveLength(3);
    expect(keys.find((k) => k.name === "id_ed25519")).toMatchObject({
      type: "ed25519",
      fingerprint: "SHA256:FP_ED25519",
      comment: "luiz@principal",
      hasPassphrase: false,
      inAgent: true,
      publicOnly: false,
      machines: ["web-1"],
    });
    expect(keys.find((k) => k.name === "old_rsa")).toMatchObject({
      type: "rsa",
      fingerprint: "SHA256:FP_OLD_RSA",
      hasPassphrase: true,
      inAgent: false,
      publicOnly: false,
    });
    expect(keys.find((k) => k.name === "orphan")).toMatchObject({
      publicOnly: true,
      privatePath: null,
      hasPassphrase: null,
    });
    expect(JSON.stringify(keys)).not.toContain(PRIV_SECRET);
  });

  // SPECSFY: SPEC-0118 AC-012 US-003 FR-006 NFR-001
  test("AC-012: creates ed25519 key via interactive ssh-keygen, refuses existing file and non-TTY", async () => {
    const calls: SshRunRequest[] = [];
    const fakeRun = async (req: SshRunRequest): Promise<SshRunResult> => {
      calls.push(req);
      return { code: 0, stdout: "", stderr: "" };
    };

    // Non-TTY refused without calling ssh-keygen
    let caught: unknown;
    try {
      await createLocalKey("deploy", { comment: "luiz@principal" }, { home: fakeHome, interactive: false, run: fakeRun });
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(AppError);
    expect((caught as AppError).code).toBe(ExitCode.USAGE);
    expect(calls).toHaveLength(0);

    // Interactive TTY hands terminal to ssh-keygen -t ed25519
    await createLocalKey("deploy", { comment: "luiz@principal" }, { home: fakeHome, interactive: true, run: fakeRun });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.interactive).toBe(true);
    expect(calls[0]!.argv).toEqual([
      "ssh-keygen",
      "-t",
      "ed25519",
      "-f",
      join(fakeHome, ".ssh", "deploy"),
      "-C",
      "luiz@principal",
    ]);

    // Existing key refused and never overwritten
    seedKey("deploy", PUB_ED, true);
    let existsErr: unknown;
    try {
      await createLocalKey("deploy", {}, { home: fakeHome, interactive: true, run: fakeRun });
    } catch (e) {
      existsErr = e;
    }
    expect(existsErr).toBeInstanceOf(AppError);
    expect((existsErr as AppError).code).toBe(ExitCode.USAGE);
    expect(calls).toHaveLength(1);
  });

  // SPECSFY: SPEC-0118 AC-013 US-003 FR-005 FR-007 FR-009 NFR-001
  test("AC-013: installs key idempotently via stdin with BatchMode=yes, verifies login, falls back to TTY ssh for password-only", async () => {
    const deployKey = seedKey("deploy", PUB_ED, true);
    writeFileSync(join(fakeHome, ".ssh", "known_hosts"), KNOWN_HOST_LINE, { mode: 0o600 });
    addMachine({ name: "web-1", address: "203.0.113.10", user: "deploy" }, { home: fakeHome });
    setMachineHostFingerprint("web-1", HOST_KEY_FP, { home: fakeHome });

    const calls: SshRunRequest[] = [];
    const fakeRun = async (req: SshRunRequest): Promise<SshRunResult> => {
      calls.push(req);
      if (req.argv[0] === "ssh-keygen" && req.argv.includes("-F")) {
        return { code: 0, stdout: KNOWN_HOST_LINE, stderr: "" };
      }
      if (req.argv[0] === "ssh" && req.argv.at(-1) === "-s") {
        return { code: 0, stdout: "INSTALLED\n", stderr: "" };
      }
      if (req.argv[0] === "ssh" && req.argv.at(-1) === "true") {
        return { code: 0, stdout: "", stderr: `debug1: Server accepts key: ${deployKey.priv} ED25519 ${PUB_ED_FP}\n` };
      }
      return { code: 1, stdout: "", stderr: "unexpected" };
    };

    const res = await installKeyOnMachine("web-1", deployKey.pub, { home: fakeHome, interactive: false, run: fakeRun });
    expect(res.status).toBe("installed");
    const installCall = calls.find((c) => c.argv[0] === "ssh" && c.argv.at(-1) === "-s")!;
    expect(installCall.argv).toContain("BatchMode=yes");
    expect(installCall.stdin).toContain(PUB_ED);
    expect(installCall.argv.join(" ")).not.toContain("sshpass");
    // Machine updated to use the new key after test passed
    expect(getMachine("web-1", { home: fakeHome })!.keyPath).toBe(deployKey.priv);

    // Already installed case
    const alreadyRun = async (req: SshRunRequest): Promise<SshRunResult> => {
      if (req.argv[0] === "ssh-keygen" && req.argv.includes("-F")) return { code: 0, stdout: KNOWN_HOST_LINE, stderr: "" };
      if (req.argv[0] === "ssh" && req.argv.at(-1) === "-s") return { code: 0, stdout: "ALREADY_INSTALLED\n", stderr: "" };
      if (req.argv[0] === "ssh" && req.argv.at(-1) === "true") return { code: 0, stdout: "", stderr: `debug1: Server accepts key: ${deployKey.priv} ED25519 ${PUB_ED_FP}\n` };
      return { code: 0, stdout: "", stderr: "" };
    };
    const res2 = await installKeyOnMachine("web-1", deployKey.pub, { home: fakeHome, interactive: false, run: alreadyRun });
    expect(res2.status).toBe("already-installed");

    // Password-only machine: off-TTY refuses with needs-key; on-TTY retries with interactive ssh (no BatchMode, no sshpass)
    const pwCalls: SshRunRequest[] = [];
    const pwRun = async (req: SshRunRequest): Promise<SshRunResult> => {
      pwCalls.push(req);
      if (req.argv[0] === "ssh-keygen" && req.argv.includes("-F")) return { code: 0, stdout: KNOWN_HOST_LINE, stderr: "" };
      if (req.argv[0] === "ssh" && req.argv.includes("BatchMode=yes") && req.argv.at(-1) === "-s") {
        return { code: 255, stdout: "", stderr: "Permission denied (publickey,password)." };
      }
      if (req.argv[0] === "ssh" && req.argv.at(-1) === "true") {
        return { code: 0, stdout: "", stderr: `debug1: Server accepts key: ${deployKey.priv} ED25519 ${PUB_ED_FP}\n` };
      }
      return { code: 0, stdout: "INSTALLED\n", stderr: "" };
    };
    let nonTtyErr: unknown;
    try {
      await installKeyOnMachine("web-1", deployKey.pub, { home: fakeHome, interactive: false, run: pwRun });
    } catch (e) {
      nonTtyErr = e;
    }
    expect(nonTtyErr).toBeInstanceOf(AppError);
    expect((nonTtyErr as AppError).details?.reason).toBe("needs-key");

    pwCalls.length = 0;
    const ttyRes = await installKeyOnMachine("web-1", deployKey.pub, { home: fakeHome, interactive: true, run: pwRun });
    expect(ttyRes.status).toBe("installed");
    const interactiveCall = pwCalls.find((c) => c.interactive === true)!;
    expect(interactiveCall).toBeDefined();
    expect(interactiveCall.argv).not.toContain("BatchMode=yes");
    expect(interactiveCall.argv.join(" ")).not.toContain("sshpass");
  });

  // SPECSFY: SPEC-0118 AC-014 US-003 FR-005 FR-007 NFR-003
  test("AC-014: removes exact key line when another local key logs in now, refuses removing the only working key", async () => {
    const oldKey = seedKey("old_rsa", PUB_OLD, true);
    const backupKey = seedKey("id_ed25519", PUB_ED, true);
    writeFileSync(join(fakeHome, ".ssh", "known_hosts"), KNOWN_HOST_LINE, { mode: 0o600 });
    addMachine({ name: "web-1", address: "203.0.113.10", user: "deploy", keyPath: oldKey.priv }, { home: fakeHome });
    setMachineHostFingerprint("web-1", HOST_KEY_FP, { home: fakeHome });

    // Refuses when NO other key logs in
    const onlyCalls: SshRunRequest[] = [];
    const onlyKeyRun = async (req: SshRunRequest): Promise<SshRunResult> => {
      onlyCalls.push(req);
      if (req.argv[0] === "ssh-keygen" && req.argv.includes("-F")) return { code: 0, stdout: KNOWN_HOST_LINE, stderr: "" };
      if (req.argv[0] === "ssh" && req.argv.at(-1) === "true") return { code: 255, stdout: "", stderr: "Permission denied (publickey)." };
      return { code: 1, stdout: "", stderr: "should not reach remove script" };
    };
    let caught: unknown;
    try {
      await removeKeyFromMachine("web-1", oldKey.pub, "web-1", { home: fakeHome, run: onlyKeyRun });
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(AppError);
    expect((caught as AppError).code).toBe(ExitCode.USAGE);
    expect((caught as AppError).details?.reason).toBe("last-key");
    // No remove script was sent
    expect(onlyCalls.some((c) => c.argv.at(-1) === "-s")).toBe(false);

    // Succeeds when backupKey logs in now, removes exact line, switches machine to backupKey
    const removeCalls: SshRunRequest[] = [];
    const workingBackupRun = async (req: SshRunRequest): Promise<SshRunResult> => {
      removeCalls.push(req);
      if (req.argv[0] === "ssh-keygen" && req.argv.includes("-F")) return { code: 0, stdout: KNOWN_HOST_LINE, stderr: "" };
      if (req.argv[0] === "ssh" && req.argv.at(-1) === "true" && req.argv.includes(backupKey.priv)) {
        return { code: 0, stdout: "", stderr: `debug1: Server accepts key: ${backupKey.priv} ED25519 ${PUB_ED_FP}\n` };
      }
      if (req.argv[0] === "ssh" && req.argv.at(-1) === "-s") {
        return { code: 0, stdout: "REMOVED\n", stderr: "" };
      }
      return { code: 255, stdout: "", stderr: "Permission denied" };
    };
    const removed = await removeKeyFromMachine("web-1", oldKey.pub, "web-1", { home: fakeHome, run: workingBackupRun });
    expect(removed.status).toBe("removed");
    expect(getMachine("web-1", { home: fakeHome })!.keyPath).toBe(backupKey.priv);
    const scriptCall = removeCalls.find((c) => c.argv.at(-1) === "-s")!;
    expect(scriptCall.stdin).toContain(PUB_OLD);

    // Key not present on remote returns not-found without error
    const missingRun = async (req: SshRunRequest): Promise<SshRunResult> => {
      if (req.argv[0] === "ssh-keygen" && req.argv.includes("-F")) return { code: 0, stdout: KNOWN_HOST_LINE, stderr: "" };
      if (req.argv[0] === "ssh" && req.argv.at(-1) === "true") return { code: 0, stdout: "", stderr: `debug1: Server accepts key: ${backupKey.priv} ED25519 ${PUB_ED_FP}\n` };
      return { code: 0, stdout: "NOT_FOUND\n", stderr: "" };
    };
    const notThere = await removeKeyFromMachine("web-1", oldKey.pub, "web-1", { home: fakeHome, run: missingRun });
    expect(notThere.status).toBe("not-found");
  });

  // SPECSFY: SPEC-0118 AC-014 US-003 FR-007 NFR-003
  test("MA1b items 1-3: rejects duplicate-key copy, requires debug fingerprint proof, safe remove script without || true, and newline-safe install", async () => {
    const oldKey = seedKey("old_rsa", PUB_OLD, true);
    // Exact copy of old_rsa under another filename — MUST be discarded as a backup candidate
    seedKey("old_rsa_copy", PUB_OLD, true);
    const backupKey = seedKey("id_ed25519", PUB_ED, true);
    writeFileSync(join(fakeHome, ".ssh", "known_hosts"), KNOWN_HOST_LINE, { mode: 0o600 });
    addMachine({ name: "web-1", address: "203.0.113.10", user: "deploy", keyPath: oldKey.priv }, { home: fakeHome });
    setMachineHostFingerprint("web-1", HOST_KEY_FP, { home: fakeHome });

    // If ssh exits 0 on `true` WITHOUT confirming backupKey's fingerprint in debug stderr (e.g. ControlMaster or config key), must REFUSE
    const fakeNoFpRun = async (req: SshRunRequest): Promise<SshRunResult> => {
      if (req.argv[0] === "ssh-keygen" && req.argv.includes("-F")) return { code: 0, stdout: KNOWN_HOST_LINE, stderr: "" };
      if (req.argv[0] === "ssh" && req.argv.at(-1) === "true") {
        // Must include ControlMaster=no, ControlPath=none, PreferredAuthentications=publickey, -v
        expect(req.argv).toContain("ControlMaster=no");
        expect(req.argv).toContain("ControlPath=none");
        expect(req.argv).toContain("PreferredAuthentications=publickey");
        expect(req.argv).toContain("-v");
        // Never test old_rsa_copy because its public key matches old_rsa
        expect(req.argv).not.toContain(join(fakeHome, ".ssh", "old_rsa_copy"));
        // Server accepted a DIFFERENT key fingerprint -> must NOT count as backupKey working
        return { code: 0, stdout: "", stderr: "debug1: Server accepts key: /other/key ED25519 SHA256:DIFFERENT_FP\n" };
      }
      return { code: 1, stdout: "", stderr: "unexpected" };
    };

    let err: unknown;
    try {
      await removeKeyFromMachine("web-1", oldKey.pub, "web-1", { home: fakeHome, run: fakeNoFpRun });
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).details?.reason).toBe("last-key");

    // Verify install script checks for trailing newline & chmods ~/.ssh + authorized_keys
    const installCalls: SshRunRequest[] = [];
    const backupFp = fingerprintFromBase64(PUB_ED.split(" ")[1]!);
    const installRun = async (req: SshRunRequest): Promise<SshRunResult> => {
      installCalls.push(req);
      if (req.argv[0] === "ssh-keygen" && req.argv.includes("-F")) return { code: 0, stdout: KNOWN_HOST_LINE, stderr: "" };
      if (req.argv[0] === "ssh" && req.argv.at(-1) === "-s") return { code: 0, stdout: "INSTALLED\n", stderr: "" };
      if (req.argv[0] === "ssh" && req.argv.at(-1) === "true") {
        return { code: 0, stdout: "", stderr: `debug1: Server accepts key: ${backupKey.priv} ED25519 ${backupFp}\n` };
      }
      return { code: 1, stdout: "", stderr: "" };
    };
    await installKeyOnMachine("web-1", backupKey.pub, { home: fakeHome, interactive: false, run: installRun });
    const instScript = installCalls.find((c) => c.argv.at(-1) === "-s")!.stdin!;
    expect(instScript).toContain("tail -c 1");
    expect(instScript).toContain("chmod 700 ~/.ssh");
    expect(instScript).toContain("chmod 600");

    // Verify remove script does NOT use `|| true` on grep and runs post-removal login check
    const remCalls: SshRunRequest[] = [];
    const remRun = async (req: SshRunRequest): Promise<SshRunResult> => {
      remCalls.push(req);
      if (req.argv[0] === "ssh-keygen" && req.argv.includes("-F")) return { code: 0, stdout: KNOWN_HOST_LINE, stderr: "" };
      if (req.argv[0] === "ssh" && req.argv.at(-1) === "true") {
        return { code: 0, stdout: "", stderr: `debug1: Server accepts key: ${backupKey.priv} ED25519 ${backupFp}\n` };
      }
      if (req.argv[0] === "ssh" && req.argv.at(-1) === "-s") return { code: 0, stdout: "REMOVED\n", stderr: "" };
      return { code: 1, stdout: "", stderr: "" };
    };
    await removeKeyFromMachine("web-1", oldKey.pub, "web-1", { home: fakeHome, run: remRun });
    const remScript = remCalls.find((c) => c.argv.at(-1) === "-s")!.stdin!;
    expect(remScript).not.toContain("|| true");
    // Must have at least 2 `true` checks: one before removal, one after removal
    expect(remCalls.filter((c) => c.argv.at(-1) === "true").length).toBeGreaterThanOrEqual(2);
  });
});
