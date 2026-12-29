/**
 * ReviOS on the Windows edition (spec 0116): the opt-in item, the warning and
 * the typed confirmation, the download checked by SHA-256, the AME Wizard
 * opened with no argument and the honest state read from the Registry.
 *
 * Network, folder, Registry reader and launcher are injected: no test reaches
 * the internet, the Windows Registry or a real executable.
 */
import "../../main.ts";
import { afterAll, afterEach, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { edition, EDITIONS } from "../core/app/edition.ts";
import type { Command, Context } from "../core/cli/registry.ts";
import { parse } from "../core/cli/parser.ts";
import type { CmdResult } from "../exec/runner.ts";
import { profileItems, type Inventory } from "../inventory.ts";
import schema from "../inventory.schema.json";
import { selectItems } from "../auto/selection.ts";
import { exportAnswers } from "../ops/maintenance.ts";
import { bundlesFor, hasBundles } from "../bundles.ts";
import { itemStatus } from "../commands/inventory.ts";
import { inventoryModel, statusCounts } from "../tui/model.ts";
import type { DetectedSystem } from "../system/detect.ts";
import type { Host } from "../../platforms/native/host.ts";
import { nativeHostCommands, runNativeHost, windowsNativeCatalog } from "../../platforms/native/index.ts";
import { windowsCheck, windowsList } from "../../platforms/native/windows-commands.ts";
import { windowsRevios } from "../../platforms/native/windows.ts";
import {
  ameRelease, bodyHash, checkConfirmation, officialGet, playbookRelease, REVIOS_APIS, REVIOS_CONFIRMATION, REVIOS_REGISTRY, REVIOS_URLS,
  REVIOS_WARNING, reviosDownloadAndOpen, reviosPlan, reviosStatus, type Fetch, type ReviosDeps,
} from "../windows/revios.ts";

const folders: string[] = [];
function folder() {
  const dir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), "sv-revios-"));
  folders.push(dir);
  return dir;
}
afterEach(() => { for (const dir of folders.splice(0)) rmSync(dir, { recursive: true, force: true }); });
// The data folder of the whole file is temporary: no test reads the real ~/.setupvibe.
const savedHome = process.env.SETUPVIBE_HOME;
const dataHome = mkdtempSync(join(process.env.TMPDIR || tmpdir(), "sv-revios-home-"));
process.env.SETUPVIBE_HOME = dataHome;
afterAll(() => {
  if (savedHome === undefined) delete process.env.SETUPVIBE_HOME;
  else process.env.SETUPVIBE_HOME = savedHome;
  rmSync(dataHome, { recursive: true, force: true });
});

const sha = (data: Uint8Array | string) => createHash("sha256").update(data).digest("hex");
const AME_BYTES = new TextEncoder().encode("fake AME Wizard executable");
const PLAYBOOK_BYTES = new TextEncoder().encode("fake ReviOS playbook");
const AME_URL = "https://github.com/Ameliorated-LLC/trusted-uninstaller-cli/releases/download/0.8.4/AME-Beta-v0.8.4.exe";
const PLAYBOOK_URL = "https://github.com/meetrevision/playbook/releases/download/26.10/ReviOS-26.10.apbx";
const ASSET_HOST = "https://release-assets.githubusercontent.com/";

interface Fake { ame?: unknown; playbook?: unknown; files?: Record<string, Uint8Array>; fail?: boolean; status?: number }

/** Fake GitHub: release JSON, a 302 to the asset host and the bytes. Every requested address is recorded. */
function fakeFetch(fake: Fake) {
  const calls: string[] = [];
  const files: Record<string, Uint8Array> = { [AME_URL]: AME_BYTES, [PLAYBOOK_URL]: PLAYBOOK_BYTES, ...fake.files };
  const impl: Fetch = async (url) => {
    calls.push(url);
    if (fake.fail) throw new Error("network down");
    if (fake.status) return new Response("rate limited", { status: fake.status });
    if (url === REVIOS_APIS.ame) return Response.json(fake.ame ?? ameJson());
    if (url === REVIOS_APIS.playbook) return Response.json(fake.playbook ?? playbookJson());
    if (files[url]) return new Response(null, { status: 302, headers: { location: ASSET_HOST + encodeURIComponent(url) } });
    if (url.startsWith(ASSET_HOST)) {
      const data = files[decodeURIComponent(url.slice(ASSET_HOST.length))];
      if (data) return new Response(data);
    }
    return new Response("not found", { status: 404 });
  };
  return { impl, calls };
}

const ameJson = (over: Record<string, unknown> = {}) => ({
  tag_name: "0.8.4", published_at: "2026-02-11T21:42:44Z",
  assets: [{ name: "AME-Beta-v0.8.4.exe", size: AME_BYTES.byteLength, digest: `sha256:${sha(AME_BYTES)}`, browser_download_url: AME_URL, ...over }],
});
/** The real shape of 26.10: no asset and the hash in the release text. */
const playbookText = (hash = sha(PLAYBOOK_BYTES).toUpperCase()) => ({
  tag_name: "26.10", published_at: "2026-10-09T06:50:47Z", assets: [],
  body: `We decided to not provide playbook file on GitHub. Please use following link: https://modsfire.com/1Gk32tw44w139Bc\n\nSHA256: ${hash}\n\nRevision Tool 2.13.0 SHA256: ${"b".repeat(64)}`,
});
const playbookJson = () => ({
  tag_name: "26.10", body: "",
  assets: [{ name: "ReviOS-26.10.apbx", size: PLAYBOOK_BYTES.byteLength, digest: `sha256:${sha(PLAYBOOK_BYTES)}`, browser_download_url: PLAYBOOK_URL }],
});

function deps(fake: Fake = {}, registry: Record<string, string> | "fail" = {}) {
  const net = fakeFetch(fake);
  const launched: string[][] = [];
  const d: ReviosDeps & { launchError?: Error } = {
    fetch: net.impl, folder: join(folder(), "downloads", "revios"),
    readRegistry: async (key, value) => {
      if (registry === "fail") throw new Error("access denied");
      expect(key).toBe(REVIOS_REGISTRY.key);
      return registry[value];
    },
    launch: async (argv) => {
      if (d.launchError) throw d.launchError;
      launched.push(argv);
    },
  };
  return { deps: d, calls: net.calls, launched };
}

const detected: DetectedSystem = { id: "windows", system: "windows", windowsProduct: "WinNT", name: "Windows 11", arch: "x64", version: "26100", wsl: false, headless: false, publicIp: false, variant: "local" };
function inventory(): Inventory {
  const source = edition("windows").inventory as Inventory;
  return source.items.some((i) => i.id === "openssh-client") ? source : windowsNativeCatalog(source);
}
function host(): { host: Host; calls: string[][] } {
  const calls: string[][] = [];
  const h: Host = {
    edition: "windows", detected, env: {}, home: folder(), inventory: inventory(), arch: "x64", interactive: false, elevation: false,
    refresh() {}, which: (name) => (name === "powershell.exe" ? name : null),
    runner: { dryRun: false, exec: async (cmd): Promise<CmdResult> => { calls.push(cmd.argv); return { code: 1, stdout: "", stderr: "missing" }; } },
  };
  return { host: h, calls };
}
const context = (args: string[], options: Context["options"] = {}): Context =>
  ({ args, options, json: true, interactive: false, path: [], stdout() {}, stderr() {} });
const revios = () => inventory().items.find((i) => i.id === "revios")!;
const SIGNALS = { EditionSubVersion: "ReviOS", EditionSubManufacturer: "MeetRevision" };

describe("AC-001 and AC-002: an opt-in item of the Windows edition only", () => {
  // SPECSFY: SPEC-0116 AC-001 US-001 FR-001 NFR-004
  test("revios is in the Windows catalog, optional, opt-in only and outside the essencial kit", () => {
    const item = revios();
    expect(item).toMatchObject({ id: "revios", default: false, optInOnly: true, category: "system" });
    expect(inventory().profiles.essencial!.items).not.toContain("revios");
    expect(profileItems(inventory(), "essencial")).not.toContain("revios");
    expect(item.install.windows).toMatchObject({ method: "config", action: "revios" });
  });

  // SPECSFY: SPEC-0116 AC-001 US-001 FR-001 NFR-004
  test("windows list shows revios with default false and its own state, never installed", async () => {
    const { host: h } = host();
    const { deps: d } = deps();
    const result = await windowsList(h, context([], { category: "system" }), d);
    const row = (result.data as { items: Array<Record<string, unknown>> }).items.find((r) => r.id === "revios")!;
    expect(row).toMatchObject({ default: false, optInOnly: true, status: "unknown" });
    expect(row.status).not.toBe("installed");
  });

  // SPECSFY: SPEC-0116 AC-001 US-001 FR-001 NFR-004
  test("windows auto --dry-run never plans revios and refuses it in --only and in an imported environment", async () => {
    const { host: h, calls } = host();
    const plan = await runNativeHost(h, context([], { "dry-run": true }), "auto");
    const ids = (plan.data as { items: string[]; findings: { id: string }[] });
    expect(ids.items).not.toContain("revios");
    expect(ids.findings.map((f) => f.id)).not.toContain("revios");
    await expect(runNativeHost(h, context([], { "dry-run": true, only: "revios" }), "auto")).rejects.toMatchObject({ code: 2, message: expect.stringContaining("install revios") });
    const answers = join(h.home, "answers.json");
    writeFileSync(answers, JSON.stringify({ profile: "none", only: ["revios"] }));
    await expect(runNativeHost(h, context([], { "dry-run": true, config: answers }), "auto")).rejects.toMatchObject({ code: 2 });
    expect(calls.some((argv) => argv.includes("install"))).toBe(false);
  });

  // SPECSFY: SPEC-0116 AC-001 US-001 FR-001 NFR-004
  test("windows install --all does not exist and windows update is refused, so neither plans revios", () => {
    const commands = nativeHostCommands("windows", () => host().host);
    expect(() => parse({ name: "setupvibe", description: "", subcommands: commands }, ["install", "--all", "--dry-run"])).toThrow(expect.objectContaining({ code: 2 }));
    const update = commands.find((c) => c.name === "update")!;
    expect(() => update.run!(context([], { "dry-run": true }))).toThrow(expect.objectContaining({ code: 11 }));
  });

  // SPECSFY: SPEC-0116 AC-001 US-001 FR-001
  test("the shared rules keep an opt-in item out of profiles, of all, of requirements, of update and of export", () => {
    const inv: Inventory = {
      schemaVersion: 1, edition: "linux", updated: "2026-12-29", systems: ["debian"], repositories: {},
      categories: [{ id: "system", name: { en: "System", "pt-BR": "Sistema" } }],
      profiles: { essencial: { description: { en: "", "pt-BR": "" }, items: ["a", "risky"] } },
      items: ["a", "risky"].map((id) => ({ id, name: id, category: "system", description: { en: id, "pt-BR": id }, details: { en: id, "pt-BR": id }, homepage: "https://example.com/",
        version: "1", versionPolicy: "exact" as const, default: false, install: { debian: { method: "native" as const, packages: [id] } }, verify: { command: id },
        ...(id === "risky" ? { optInOnly: true } : { requires: ["risky"] }) })),
    };
    expect(profileItems(inv, "essencial")).toEqual(["a"]);
    expect(selectItems({ inventory: inv, system: "debian", headless: true }).items.map((i) => i.id)).toEqual(["a"]);
    expect(() => selectItems({ inventory: inv, system: "debian", headless: true, only: ["risky"] })).toThrow(/by itself/);
    expect(selectItems({ inventory: inv, system: "debian", headless: true, ids: ["risky"] }).items.map((i) => i.id)).toEqual(["risky"]);
    expect(exportAnswers({ edition: "windows", selection: [{ id: "a", version: "1", status: "ok" }, { id: "risky", version: "1", status: "ok" }], optInOnly: ["risky"] }).only).toEqual(["a"]);
  });

  // SPECSFY: SPEC-0116 AC-002 US-001 FR-001 NFR-004
  test.each(["linux", "server", "omarchy", "remote", "macos", "wsl"] as const)("revios does not exist in the %s edition", (id) => {
    expect(EDITIONS).toContain(id);
    expect((edition(id).inventory as Inventory).items.some((i) => i.id === "revios")).toBe(false);
  });

  // SPECSFY: SPEC-0116 AC-002 US-001 FR-001 NFR-004
  test("no bundle of any edition holds revios, and the schema documents optInOnly", () => {
    for (const id of EDITIONS) {
      if (!hasBundles(id)) continue;
      const bundles = bundlesFor(id, edition(id).inventory as Inventory);
      expect(bundles.flatMap((b) => (b as { items?: unknown[] }).items ?? []).map((i) => (typeof i === "string" ? i : (i as { id: string }).id))).not.toContain("revios");
    }
    expect(hasBundles("windows")).toBe(false);
    expect(JSON.stringify(schema)).toContain("\"optInOnly\"");
  });
});

describe("AC-003 and AC-004: the warning and the typed confirmation", () => {
  // SPECSFY: SPEC-0116 AC-003 US-001 US-002 FR-001 FR-002 NFR-003
  test("install revios --dry-run shows the whole warning and downloads nothing", async () => {
    const { deps: d, calls } = deps();
    const result = await windowsRevios(context(["revios"], { "dry-run": true }), d);
    const data = result.data as ReturnType<typeof reviosPlan>;
    const warning = data.warning.join(" ");
    expect(warning).toMatch(/whole Windows/);
    expect(warning).toMatch(/cannot undo/);
    expect(warning).toMatch(/backup/);
    expect(warning).toMatch(/ReviOS is a project of its own team/);
    expect(data.confirmation).toBe("--confirm-revios REVIOS");
    expect(String(result.text)).toContain("--confirm-revios REVIOS");
    expect(calls).toEqual([]);
    expect(existsSync(d.folder)).toBe(false);
  });

  // SPECSFY: SPEC-0116 AC-003 US-002 FR-002 NFR-003 NFR-001
  test("install revios without the typed text refuses before any request and names --confirm-revios REVIOS", async () => {
    const { deps: d, calls } = deps();
    await expect(windowsRevios(context(["revios"], {}), d)).rejects.toMatchObject({ code: 2, message: expect.stringContaining("--confirm-revios REVIOS") });
    expect(calls).toEqual([]);
  });

  // SPECSFY: SPEC-0116 AC-003 US-002 FR-002 NFR-003
  test("revios goes alone: an install with other items is refused before anything runs", async () => {
    const { deps: d, calls } = deps();
    await expect(windowsRevios(context(["revios", "git"], { "confirm-revios": REVIOS_CONFIRMATION }), d)).rejects.toMatchObject({ code: 2, message: expect.stringContaining("by itself") });
    expect(calls).toEqual([]);
  });

  // SPECSFY: SPEC-0116 AC-004 US-002 FR-002 NFR-001 NFR-003
  test.each(["revios", "sim", "yes", "REVIOS ", "Revios", ""])("the confirmation %p is refused before any download", async (typed) => {
    const { deps: d, calls, launched } = deps();
    await expect(reviosDownloadAndOpen({ confirm: typed }, d)).rejects.toMatchObject({ code: 2 });
    expect(calls).toEqual([]);
    expect(launched).toEqual([]);
  });

  // SPECSFY: SPEC-0116 AC-004 US-002 FR-002 NFR-003
  test("the install command takes --confirm-revios and --playbook-file and the parser keeps the text as typed", () => {
    const commands = nativeHostCommands("windows", () => host().host);
    const parsed = parse({ name: "setupvibe", description: "", subcommands: commands }, ["install", "revios", "--confirm-revios", "REVIOS", "--playbook-file", "C:\\Users\\a b\\ReviOS.apbx"]);
    expect(parsed.options["confirm-revios"]).toBe("REVIOS");
    expect(parsed.options["playbook-file"]).toBe("C:\\Users\\a b\\ReviOS.apbx");
    expect(() => checkConfirmation("REVIOS")).not.toThrow();
    expect(() => checkConfirmation(true)).toThrow(expect.objectContaining({ code: 2 }));
  });
});

describe("AC-005 and AC-006: the download checked by SHA-256", () => {
  // SPECSFY: SPEC-0116 AC-005 US-002 FR-003 NFR-002
  test("with direct files and official digests both land in the folder, checked, and the wizard opens", async () => {
    const { deps: d, launched, calls } = deps();
    const result = await reviosDownloadAndOpen({ confirm: REVIOS_CONFIRMATION }, d);
    expect(readFileSync(result.ameWizard)).toEqual(Buffer.from(AME_BYTES));
    expect(readFileSync(result.playbook)).toEqual(Buffer.from(PLAYBOOK_BYTES));
    expect(result.ameWizard.startsWith(d.folder)).toBe(true);
    expect(launched).toEqual([[result.ameWizard]]);
    expect(calls.every((url) => url.startsWith("https://"))).toBe(true);
    expect(readdirSync(d.folder).filter((n) => n.endsWith(".part"))).toEqual([]);
  });

  // SPECSFY: SPEC-0116 AC-005 US-002 FR-003 NFR-002
  test("--playbook-file is copied into the folder and checked against the hash of the release text", async () => {
    const { deps: d, launched } = deps({ playbook: playbookText() });
    const local = join(folder(), "ReviOS 26.10.apbx");
    writeFileSync(local, PLAYBOOK_BYTES);
    const result = await reviosDownloadAndOpen({ confirm: REVIOS_CONFIRMATION, playbookFile: local }, d);
    expect(result.playbook).not.toBe(local);
    expect(result.playbook.startsWith(d.folder)).toBe(true);
    expect(sha(readFileSync(result.playbook))).toBe(sha(PLAYBOOK_BYTES));
    expect(launched).toHaveLength(1);
  });

  // SPECSFY: SPEC-0116 AC-005 US-002 FR-003 NFR-002
  test("the hash is read from the release at run time, with a strict pattern, and the links of the text are never followed", async () => {
    expect(bodyHash(playbookText().body)).toBe(sha(PLAYBOOK_BYTES));
    expect(bodyHash("SHA256: " + "a".repeat(64) + "\nSHA256: " + "c".repeat(64))).toBeUndefined();
    expect(bodyHash("see https://evil.example/" + "a".repeat(64))).toBeUndefined();
    expect(bodyHash("SHA256: " + "a".repeat(63))).toBeUndefined();
    expect(bodyHash(undefined)).toBeUndefined();
    const { deps: d, calls } = deps({ playbook: playbookText() });
    await playbookRelease(d.fetch);
    expect(calls).toEqual([REVIOS_APIS.playbook]);
    expect(calls.some((url) => url.includes("modsfire"))).toBe(false);
  });

  // SPECSFY: SPEC-0116 AC-006 US-002 FR-003 FR-004 NFR-001 NFR-002
  test("without a digest on the AME Wizard nothing is downloaded or opened and the official addresses are given", async () => {
    const { deps: d, launched, calls } = deps({ ame: ameJson({ digest: undefined }) });
    const failure = reviosDownloadAndOpen({ confirm: REVIOS_CONFIRMATION }, d);
    await expect(failure).rejects.toMatchObject({ details: expect.objectContaining({ officialUrls: REVIOS_URLS, opened: false }) });
    await expect(failure).rejects.toThrow(REVIOS_URLS.ameWizard);
    expect(launched).toEqual([]);
    expect(calls.filter((url) => !url.startsWith("https://api.github.com/"))).toEqual([]);
  });

  // SPECSFY: SPEC-0116 AC-006 US-002 FR-003 FR-004 NFR-001 NFR-002
  test("a file whose SHA-256 differs is deleted, nothing opens and the error names the mismatch", async () => {
    const { deps: d, launched } = deps({ files: { [AME_URL]: new TextEncoder().encode("tampered wizard bytes!!") } });
    const failure = reviosDownloadAndOpen({ confirm: REVIOS_CONFIRMATION }, d);
    await expect(failure).rejects.toThrow(/differs|size of AME Wizard/);
    await expect(failure).rejects.toMatchObject({ details: expect.objectContaining({ opened: false }) });
    expect(launched).toEqual([]);
    expect(existsSync(join(d.folder, "AME-Beta-v0.8.4.exe"))).toBe(false);
    expect(readdirSync(d.folder).filter((n) => n.endsWith(".part") || n.endsWith(".exe"))).toEqual([]);
    const { deps: d2, launched: l2 } = deps({ ame: ameJson({ size: 23 }), files: { [AME_URL]: new TextEncoder().encode("tampered wizard bytes!!") } });
    await expect(reviosDownloadAndOpen({ confirm: REVIOS_CONFIRMATION }, d2)).rejects.toThrow(/SHA-256 of AME Wizard differs/);
    expect(l2).toEqual([]);
    expect(readdirSync(d2.folder).filter((n) => n.endsWith(".exe") || n.endsWith(".part"))).toEqual([]);
  });

  // SPECSFY: SPEC-0116 AC-006 US-002 FR-003 FR-004 NFR-001
  test("the 26.10 release without an asset and without --playbook-file opens nothing and explains --playbook-file", async () => {
    const { deps: d, launched, calls } = deps({ playbook: playbookText() });
    const failure = reviosDownloadAndOpen({ confirm: REVIOS_CONFIRMATION }, d);
    await expect(failure).rejects.toThrow(/--playbook-file/);
    await expect(failure).rejects.toThrow(REVIOS_URLS.revios);
    expect(launched).toEqual([]);
    expect(calls.filter((url) => url.includes("/releases/download/"))).toEqual([]);
  });

  // SPECSFY: SPEC-0116 AC-006 US-002 FR-003 NFR-002
  test("a local Playbook that does not match the official hash is refused and its copy deleted", async () => {
    const { deps: d, launched } = deps({ playbook: playbookText() });
    const local = join(folder(), "ReviOS.apbx");
    writeFileSync(local, "another file");
    await expect(reviosDownloadAndOpen({ confirm: REVIOS_CONFIRMATION, playbookFile: local }, d)).rejects.toThrow(/differs/);
    expect(launched).toEqual([]);
    expect(readdirSync(d.folder).filter((n) => n.endsWith(".apbx") || n.endsWith(".part"))).toEqual([]);
    expect(readFileSync(local, "utf8")).toBe("another file");
  });

  // SPECSFY: SPEC-0116 AC-006 US-002 FR-003 NFR-002
  test("only https and the official hosts are reached, with a redirect and a size limit", async () => {
    await expect(officialGet(async () => new Response(""), "http://github.com/x", 10)).rejects.toThrow(/official hosts/);
    await expect(officialGet(async () => new Response(""), "https://modsfire.com/x", 10)).rejects.toThrow(/official hosts/);
    const toEvil: Fetch = async () => new Response(null, { status: 302, headers: { location: "https://evil.example/file" } });
    await expect(officialGet(toEvil, "https://github.com/x", 10)).rejects.toThrow(/official hosts/);
    const loop: Fetch = async () => new Response(null, { status: 302, headers: { location: "https://github.com/again" } });
    await expect(officialGet(loop, "https://github.com/x", 10)).rejects.toThrow(/redirects/);
    await expect(officialGet(async () => new Response(new Uint8Array(32)), "https://github.com/x", 16)).rejects.toThrow(/larger/);
    const outside = await ameRelease(fakeFetch({ ame: ameJson({ browser_download_url: "https://evil.example/AME.exe" }) }).impl);
    expect(outside.url).toBeUndefined();
  });
});

describe("AC-007: the AME Wizard opens with no argument and never applies the Playbook", () => {
  // SPECSFY: SPEC-0116 AC-007 US-002 FR-004 NFR-002 NFR-003
  test("the launcher gets only the checked executable, as a list, and the result names the Playbook path", async () => {
    const { deps: d, launched } = deps();
    const result = await reviosDownloadAndOpen({ confirm: REVIOS_CONFIRMATION }, d);
    expect(launched).toHaveLength(1);
    expect(launched[0]).toEqual([result.ameWizard]);
    expect(launched[0]!.join(" ")).not.toMatch(/silent|apply|playbook|-p\b|\/s\b/i);
    expect(result.next).toContain(result.playbook);
    expect(result.opened).toBe(true);
  });

  // SPECSFY: SPEC-0116 AC-007 US-002 FR-004 NFR-002
  test("when the launcher fails the command fails with the cause and keeps the checked files", async () => {
    const { deps: d } = deps();
    d.launchError = new Error("blocked by SmartScreen");
    await expect(reviosDownloadAndOpen({ confirm: REVIOS_CONFIRMATION }, d)).rejects.toThrow(/blocked by SmartScreen/);
    expect(existsSync(join(d.folder, "AME-Beta-v0.8.4.exe"))).toBe(true);
    expect(existsSync(join(d.folder, "ReviOS-26.10.apbx"))).toBe(true);
  });

  // SPECSFY: SPEC-0116 AC-007 US-002 FR-004 NFR-003
  test("install revios never writes the selection, so no mass action or export brings it back", async () => {
    const { deps: d } = deps();
    await windowsRevios(context(["revios"], { "confirm-revios": REVIOS_CONFIRMATION }), d);
    expect(existsSync(join(dataHome, "selection.json"))).toBe(false);
    expect(existsSync(join(dataHome, "config.json"))).toBe(false);
  });
});

describe("AC-008 and AC-009: the honest state", () => {
  // SPECSFY: SPEC-0116 AC-008 US-003 FR-005 NFR-002
  test("applied only with both documented signals in the Registry", async () => {
    const { deps: d } = deps({}, SIGNALS);
    const status = await reviosStatus(d);
    expect(status.state).toBe("applied");
    expect(status.signals).toEqual([`${REVIOS_REGISTRY.key}\\EditionSubVersion=ReviOS`, `${REVIOS_REGISTRY.key}\\EditionSubManufacturer=MeetRevision`]);
    const { deps: half } = deps({}, { EditionSubVersion: "ReviOS" });
    expect((await reviosStatus(half)).state).toBe("unknown");
  });

  // SPECSFY: SPEC-0116 AC-008 US-003 FR-005 NFR-002
  test("downloaded after a checked download without the signals, never installed", async () => {
    const { deps: d } = deps();
    await reviosDownloadAndOpen({ confirm: REVIOS_CONFIRMATION }, d);
    const status = await reviosStatus(d);
    expect(status.state).toBe("downloaded");
    expect(status.files.ameWizard).toBeDefined();
    expect(status.files.playbook).toBeDefined();
    expect(JSON.stringify(status)).not.toContain("installed");
  });

  // SPECSFY: SPEC-0116 AC-008 US-003 FR-005 NFR-002
  test("windows check revios returns the state with the signal and never counts it as pending", async () => {
    const { host: h } = host();
    for (const [registry, state] of [[SIGNALS, "applied"], [{}, "unknown"]] as const) {
      const { deps: d } = deps({}, registry);
      const result = await windowsCheck(h, context(["revios"]), d);
      expect(result.code ?? 0).toBe(0);
      const row = (result.data as { results: Array<Record<string, unknown>> }).results.find((r) => r.id === "revios")!;
      expect(row).toMatchObject({ status: state, officialUrls: REVIOS_URLS });
      expect(row.status).not.toBe("installed");
    }
    // A plain check (saved selection or the kit) never reads revios.
    const { deps: d } = deps({}, "fail");
    const plain = await windowsCheck(h, context([]), d);
    expect((plain.data as { results: { id: string }[] }).results.map((r) => r.id)).not.toContain("revios");
  });

  // SPECSFY: SPEC-0116 AC-008 US-003 FR-005
  test("a file left in the folder without the manifest of a checked download does not count", async () => {
    const { deps: d } = deps();
    const { mkdirSync } = await import("node:fs");
    mkdirSync(d.folder, { recursive: true });
    writeFileSync(join(d.folder, "AME-Beta-v0.8.4.exe"), "x");
    writeFileSync(join(d.folder, "ReviOS.apbx"), "x");
    expect((await reviosStatus(d)).state).toBe("unknown");
  });

  // SPECSFY: SPEC-0116 AC-009 US-003 FR-005 NFR-001
  test("a Registry that fails gives unknown with the reason, never installed or applied", async () => {
    const { deps: d } = deps({}, "fail");
    const status = await reviosStatus(d);
    expect(status.state).toBe("unknown");
    expect(status.detail).toMatch(/Could not read the Windows Registry: access denied/);
  });

  // SPECSFY: SPEC-0116 AC-009 US-002 FR-003 NFR-001
  test("a network failure or an API limit fails with a readable message and the official addresses", async () => {
    for (const fake of [{ fail: true }, { status: 403 }] as Fake[]) {
      const { deps: d, launched } = deps(fake);
      const failure = reviosDownloadAndOpen({ confirm: REVIOS_CONFIRMATION }, d);
      await expect(failure).rejects.toMatchObject({ code: 5 });
      await expect(failure).rejects.toThrow(/Could not read the official releases/);
      await expect(failure).rejects.toThrow(REVIOS_URLS.playbookReleases);
      expect(launched).toEqual([]);
    }
  });

  // SPECSFY: SPEC-0116 AC-008 US-003 FR-005 NFR-002
  test("the shared status and the counts of the Home never take revios as available, pending or failed", () => {
    const item = revios();
    expect(itemStatus(item, "windows", false, [])).toBe("unknown");
    expect(itemStatus(item, "windows", false, [{ id: "revios", version: item.version, status: "ok" }])).toBe("unknown");
    const rows = inventoryModel(inventory(), "windows", false, [], "en").flatMap((c) => c.rows);
    const withRevios = statusCounts(rows);
    const without = statusCounts(rows.filter((r) => r.item.id !== "revios"));
    expect(withRevios).toEqual(without);
  });

  // SPECSFY: SPEC-0116 AC-009 US-003 FR-005 NFR-001
  test("windows remove revios is refused and explains there is no undo", () => {
    const commands = nativeHostCommands("windows", () => host().host);
    const remove = commands.find((c: Command) => c.name === "remove")!;
    expect(() => remove.run!(context(["revios"], { "dry-run": true }))).toThrow(/cannot undo/);
    expect(REVIOS_WARNING.length).toBeGreaterThanOrEqual(4);
  });
});

// SPECSFY: SPEC-0116 AC-007
test("AC-007 when Windows refuses a program that asks for administrator rights, the Explorer opens the same file", async () => {
  const { launchDetached } = await import("../windows/revios.ts");
  const calls: string[][] = [];
  await launchDetached(["C:\\r\\ame.exe"], (argv) => { calls.push(argv); if (calls.length === 1) throw new Error("elevation required"); });
  expect(calls).toEqual([["C:\\r\\ame.exe"], ["explorer.exe", "C:\\r\\ame.exe"]]);
  await expect(launchDetached(["a.exe"], () => { throw new Error("no"); })).rejects.toThrow("no");
});
