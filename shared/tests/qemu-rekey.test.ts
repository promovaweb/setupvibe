/**
 * SPEC-0078: pending items of spec 0023 for QEMU on Omarchy. `qemu vm rekey`
 * replaces the SSH host key pinned for a VM after showing both fingerprints,
 * in the CLI, the TUI, the web, the API and the MCP; the Debian medium names
 * why a signature is refused, and a failed download is a network failure.
 * Real folders under a temporary root; no process runs.
 */
import { afterEach, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { executeVirtual, qemuCommand, VIRTUAL_ACTIONS } from "../commands/virtualization.ts";
import { virtualHost, type VirtualHost } from "../virtualization/host.ts";
import { DEBIAN_CD_KEY, fetchIso, signatureVerdict } from "../virtualization/iso.ts";
import { hostKeyFingerprint } from "../virtualization/qemu.ts";
import { qemuOperation, qemuPlan } from "../mcp/edition-operations.ts";
import { MACHINE_COMMANDS } from "../service/api/operations/catalog.ts";
import { webOperations } from "../parity.ts";
import { virtualActions } from "../tui/virtual-actions.ts";
import { resultDetail } from "../tui/virtual-details.ts";
import type { Command, Options } from "../core/cli/registry.ts";
import type { CmdResult } from "../exec/runner.ts";

const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });
const ok = (stdout = "", code = 0): CmdResult => ({ stdout, stderr: "", code });
const iso = "debian-13.3.0-amd64-netinst";
const digest = (body: string) => createHash("sha256").update(body).digest("hex");
const hostKey = (fill: number) => "ssh-ed25519 " + Buffer.concat([Buffer.from([0, 0, 0, 11]), Buffer.from("ssh-ed25519"), Buffer.from([0, 0, 0, 32]), Buffer.alloc(32, fill)]).toString("base64");
const fingerprint = (key: string) => "SHA256:" + createHash("sha256").update(Buffer.from(key.split(" ")[1]!, "base64")).digest("base64").replace(/=+$/, "");

function host(): VirtualHost {
  const root = mkdtempSync(join(tmpdir(), "svq-")); dirs.push(root);
  const h: VirtualHost = { ...virtualHost(), root, system: () => "omarchy", which: () => true, wait: async () => {},
    capacity: () => ({ cpus: 8, memoryMiB: 8192, diskGiB: 40, kvm: true }) };
  h.processArgs = () => undefined;
  h.run = async argv => {
    if (argv[0] === "qemu-img" && argv[1] === "create") writeFileSync(argv[4]!, "qcow2");
    else if (argv[0] === "qemu-img" && argv[1] === "info") return ok('{"format":"qcow2"}');
    else throw Error("Unexpected command: " + argv.join(" "));
    return ok();
  };
  const dir = join(root, "qemu", "iso"); mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, iso + ".iso"), "medium");
  writeFileSync(join(dir, iso + ".sha256"), digest("medium"));
  return h;
}
const call = (h: VirtualHost, path: string, args: string[] = [], options: Options = {}) =>
  executeVirtual("qemu", path.split(" "), args, options, { host: h });
const known = (h: VirtualHost) => join(h.root, "qemu", "vms", "dev", "known_hosts");
async function pinned(h: VirtualHost, key = hostKey(1)) {
  await call(h, "vm create", ["dev"]);
  writeFileSync(known(h), "setupvibe-old " + key + "\n");
}

// SPECSFY: SPEC-0078 AC-001 US-001 FR-001 NFR-001
test("the rekey dry run names the old and the new fingerprint and writes nothing", async () => {
  const h = host(); await pinned(h);
  const plan = (await call(h, "vm rekey", ["dev"], { "host-key": hostKey(2), confirm: "dev", "dry-run": true })).data as {
    steps: { id: string; description: string }[]; previous: { fingerprint: string }; next: { fingerprint: string }; changed: boolean };
  expect(plan.previous.fingerprint).toBe(fingerprint(hostKey(1)));
  expect(plan.next.fingerprint).toBe(fingerprint(hostKey(2)));
  expect(plan.changed).toBe(true);
  expect(plan.steps.map(s => s.id)).toEqual(["host-key"]);
  expect(plan.steps[0]!.description).toContain(fingerprint(hostKey(2)));
  expect(readFileSync(known(h), "utf8")).toContain(hostKey(1));
});

// SPECSFY: SPEC-0078 AC-001 US-001 FR-001 NFR-001
test("rekey replaces the pinned key, and the same key is a no-op", async () => {
  const h = host(); await pinned(h);
  const done = (await call(h, "vm rekey", ["dev"], { "host-key": hostKey(2), confirm: "dev" })).data;
  expect(done).toMatchObject({ name: "dev", changed: true, current: { fingerprint: fingerprint(hostKey(2)) } });
  const text = readFileSync(known(h), "utf8");
  expect(text).toContain(hostKey(2));
  expect(text).not.toContain(hostKey(1));
  expect(text.startsWith("setupvibe-")).toBe(true);
  const again = (await call(h, "vm rekey", ["dev"], { "host-key": hostKey(2), confirm: "dev", "dry-run": true })).data as { steps: unknown[]; changed: boolean };
  expect(again).toMatchObject({ changed: false, steps: [] });
});

// SPECSFY: SPEC-0078 AC-002 US-001 FR-001 NFR-001
test("rekey refuses a wrong name, a VM without a pinned key and an invalid key", async () => {
  const h = host(); await call(h, "vm create", ["dev"]);
  await expect(call(h, "vm rekey", ["dev"], { "host-key": hostKey(2), confirm: "dev", "dry-run": true })).rejects.toMatchObject({ code: 3 });
  writeFileSync(known(h), "setupvibe-old " + hostKey(1) + "\n");
  await expect(call(h, "vm rekey", ["dev"], { "host-key": hostKey(2), confirm: "other" })).rejects.toMatchObject({ code: 2 });
  await expect(call(h, "vm rekey", ["dev"], { "host-key": "ssh-ed25519 AAAA", confirm: "dev" })).rejects.toMatchObject({ code: 2 });
  expect(readFileSync(known(h), "utf8")).toContain(hostKey(1));
});

// SPECSFY: SPEC-0078 AC-001 US-001 FR-001
test("the fingerprint follows the OpenSSH SHA256 form and the command declares its options", () => {
  expect(hostKeyFingerprint(hostKey(7))).toBe(fingerprint(hostKey(7)));
  expect(hostKeyFingerprint(hostKey(7))).toMatch(/^SHA256:[A-Za-z0-9+/]{43}$/);
  const vm = qemuCommand.subcommands!.find(c => c.name === "vm")!;
  const rekey = vm.subcommands!.find((c: Command) => c.name === "rekey")!;
  expect(rekey.options?.find(o => o.name === "--host-key")?.required).toBe(true);
  expect(rekey.options?.find(o => o.name === "--dry-run")).toBeDefined();
  expect(VIRTUAL_ACTIONS.qemu["vm rekey"]?.dryRun).toBe(true);
});

// SPECSFY: SPEC-0078 AC-003 US-001 FR-002
test("the web, the API and the TUI offer the rekey of QEMU, not of WSL", () => {
  expect(webOperations("omarchy").some(op => op.command?.join(" ") === "qemu vm rekey")).toBe(true);
  expect(MACHINE_COMMANDS.some(e => e.path.join(" ") === "qemu vm rekey")).toBe(true);
  const tui = virtualActions("qemu", "dev").find(a => a.id === "rekey")!;
  expect(tui).toMatchObject({ path: ["vm", "rekey"], options: { confirm: "dev" } });
  expect(tui.fields?.map(f => f.key)).toEqual(["host-key"]);
  expect(virtualActions("wsl", "dev").some(a => a.id === "rekey")).toBe(false);
});

// SPECSFY: SPEC-0078 AC-003 US-001 FR-002 NFR-001
test("the MCP plans a rekey dry run first and passes the confirmed name only when applying", () => {
  const op = qemuOperation.parse({ action: "rekey", name: "dev", host_key_file: "/tmp/key.pub", confirm_name: "dev" });
  const dry = qemuPlan(op), applied = qemuPlan(op, true);
  expect(dry.args).toEqual(["qemu", "vm", "rekey", "dev", "--host-key=/tmp/key.pub", "--confirm=dev"]);
  expect(dry.dryRun).toBe(true);
  expect(applied.args.at(-1)).toBe("--confirm=dev");
  expect(() => qemuOperation.parse({ action: "rekey", name: "dev" })).toThrow();
});

// SPECSFY: SPEC-0078 AC-003 US-001 FR-002
test("the TUI result shows the previous and the pinned fingerprint", () => {
  const detail = resultDetail("qemu", { code: 0, data: { name: "dev", previous: { fingerprint: "SHA256:old" }, current: { fingerprint: "SHA256:new" }, changed: true } } as never);
  expect("rows" in detail).toBe(true);
  const values = "rows" in detail ? detail.rows.map(r => r.value) : [];
  expect(values).toContain("SHA256:old");
  expect(values).toContain("SHA256:new");
});

const valid = "[GNUPG:] VALIDSIG AAAA 2026-01-01 1 0 4 0 1 10 00 " + DEBIAN_CD_KEY;
// SPECSFY: SPEC-0078 AC-004 US-002 FR-003 NFR-001
test("the signature verdict names why it refuses, even when gpg also printed VALIDSIG", () => {
  expect(signatureVerdict(valid)).toEqual({ valid: true });
  expect(signatureVerdict("[GNUPG:] EXPKEYSIG X Debian\n" + valid)).toMatchObject({ valid: false, reason: "expired-key" });
  expect(signatureVerdict("[GNUPG:] REVKEYSIG X Debian\n" + valid)).toMatchObject({ valid: false, reason: "revoked-key" });
  expect(signatureVerdict("[GNUPG:] EXPSIG X Debian\n" + valid)).toMatchObject({ valid: false, reason: "expired-signature" });
  expect(signatureVerdict("[GNUPG:] BADSIG X Debian")).toMatchObject({ valid: false, reason: "bad-signature" });
  expect(signatureVerdict("[GNUPG:] NO_PUBKEY X")).toMatchObject({ valid: false, reason: "unverifiable" });
  expect(signatureVerdict(valid.replace(DEBIAN_CD_KEY, "0".repeat(40)))).toMatchObject({ valid: false, reason: "other-key" });
});

/** ISO host: gpg answers `status` with exit `gpgExit`; curl fails with `curlExit` when set. */
function isoHost(status: string, gpgExit = 0, curlExit = 0) {
  const h = host();
  h.run = async argv => {
    if (argv[0] === "gpg") return argv.includes("--verify") ? { stdout: status, stderr: "gpg: verify", code: gpgExit } : ok();
    if (curlExit) return { stdout: "", stderr: "curl: (6) Could not resolve host", code: curlExit };
    const path = argv[argv.indexOf("-o") + 1]!;
    writeFileSync(path, path.endsWith("SHA256SUMS") ? digest("netinst") + "  " + iso + ".iso\n" : "netinst");
    return ok();
  };
  rmSync(join(h.root, "qemu", "iso"), { recursive: true, force: true });
  return h;
}

// SPECSFY: SPEC-0078 AC-004 US-002 FR-003 NFR-001
test("an expired Debian CD key refuses the medium with CONFIG and the reason, even with gpg exit 0", async () => {
  const h = isoHost("[GNUPG:] EXPKEYSIG X Debian\n" + valid, 0);
  await expect(fetchIso(h)).rejects.toMatchObject({ code: 3, details: { reason: "expired-key", key: DEBIAN_CD_KEY } });
  expect(existsSync(join(h.root, "qemu", "iso", iso + ".iso"))).toBe(false);
});

// SPECSFY: SPEC-0078 AC-004 US-002 FR-003
test("a bad signature with gpg exit 1 is refused by its status line, not by the exit code", async () => {
  await expect(fetchIso(isoHost("[GNUPG:] BADSIG X Debian", 1))).rejects.toMatchObject({ code: 3, details: { reason: "bad-signature" } });
  await expect(fetchIso(isoHost(valid, 2))).rejects.toMatchObject({ code: 3, message: "gpg could not verify SHA256SUMS." });
});

// SPECSFY: SPEC-0078 AC-005 US-002 FR-004 NFR-001
test("a failed download is a network failure with the curl diagnostic", async () => {
  const h = isoHost(valid, 0, 6);
  await expect(fetchIso(h)).rejects.toMatchObject({ code: 5, details: { exit: 6, diagnostic: "curl: (6) Could not resolve host" } });
});

// SPECSFY: SPEC-0078 AC-005 US-002 FR-004
test("a missing curl is NOT_FOUND and a valid medium is still cached", async () => {
  const h = isoHost(valid);
  h.which = (name: string) => name !== "curl";
  await expect(fetchIso(h)).rejects.toMatchObject({ code: 6 });
  h.which = () => true;
  expect(await fetchIso(h)).toMatchObject({ name: iso, cached: false });
});

// SPECSFY: SPEC-0078 AC-005 US-002 FR-004 NFR-001
test("the network failure message names the URL and keeps no partial file in the cache", async () => {
  const h = isoHost(valid, 0, 7);
  await expect(fetchIso(h)).rejects.toThrow(/Could not download https:\/\//);
  const dir = join(h.root, "qemu", "iso");
  expect(existsSync(dir) ? readdirSync(dir).filter(n => n.endsWith(".iso")) : []).toEqual([]);
});
