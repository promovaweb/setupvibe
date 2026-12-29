/**
 * Proxmox tools of the MCP: the same ones over stdio and HTTP, the same data
 * as the commands, the plan and the confirmation of the changes and no way in
 * for the token secret (spec 0090, AC-018, AC-024 and AC-025).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { commandShape } from "../core/cli/lookup";
import type { Command, Result } from "../core/cli/registry";
import { getCredential, setCredential } from "../core/config/credentials";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { buildServer } from "../core/mcp/server";
import { registerSetupVibeTools, type CliRun } from "../mcp/tools";
import { addConnection, listConnections } from "../proxmox/connections";
import { openServiceDb } from "../service/db";
import { startMcpFixture } from "./fixtures/service-mcp";

const TOOLS = [
  "proxmox_access", "proxmox_access_action",
  "proxmox_backup_action", "proxmox_backup_job_action", "proxmox_backup_jobs", "proxmox_backup_restore", "proxmox_backup_uncovered", "proxmox_backup_update", "proxmox_backups", "proxmox_bridges",
  "proxmox_cluster", "proxmox_cluster_action",
  "proxmox_connection_add", "proxmox_connection_edit", "proxmox_connection_remove", "proxmox_connection_test", "proxmox_connections", "proxmox_console",
  "proxmox_disks", "proxmox_disks_action",
  "proxmox_files", "proxmox_files_action",
  "proxmox_firewall", "proxmox_firewall_action",
  "proxmox_groups", "proxmox_groups_action",
  "proxmox_guest", "proxmox_guest_action", "proxmox_guest_boot", "proxmox_guest_clone", "proxmox_guest_cloudinit", "proxmox_guest_cloudinit_action", "proxmox_guest_config", "proxmox_guest_create", "proxmox_guest_disk", "proxmox_guest_media", "proxmox_guest_migrate", "proxmox_guest_nic", "proxmox_guest_remove", "proxmox_guests",
  "proxmox_image_catalog", "proxmox_image_manage", "proxmox_images", "proxmox_metrics", "proxmox_network", "proxmox_network_action", "proxmox_node", "proxmox_node_action", "proxmox_nodes",
  "proxmox_snapshot_action", "proxmox_snapshots", "proxmox_storage", "proxmox_storage_action", "proxmox_storage_config",
];
const READS = ["proxmox_access", "proxmox_backup_jobs", "proxmox_backup_uncovered", "proxmox_backups", "proxmox_bridges", "proxmox_cluster", "proxmox_connections", "proxmox_console", "proxmox_disks", "proxmox_files", "proxmox_firewall", "proxmox_groups", "proxmox_guest", "proxmox_guest_cloudinit", "proxmox_guests", "proxmox_image_catalog", "proxmox_images", "proxmox_metrics", "proxmox_network", "proxmox_node", "proxmox_nodes", "proxmox_snapshots", "proxmox_storage", "proxmox_storage_config"];
const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const SECRET = "test-secret-0000";
const UPID = "UPID:pve1:0001:0002:0003:qmshutdown:100:root@pam:";

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let status: string;
let requests: string[];
let calls: string[][];

/** One simulated node with VM 100. */
async function pve(raw: string, init: { method: string }): Promise<Response> {
  const path = decodeURIComponent(new URL(raw).pathname.replace("/api2/json", ""));
  requests.push(`${init.method} ${path}`);
  const data = (() => {
    if (path === "/version") return { version: "9.1.1", release: "9.1" };
    if (path === "/nodes") return [{ node: "pve1", status: "online", cpu: 0.1, maxcpu: 8 }];
    if (path === "/cluster/resources" && raw.includes("type=storage")) return [{ storage: "local", node: "pve1", plugintype: "dir", content: "iso", status: "available" }];
    if (path === "/cluster/resources") return [{ vmid: 100, type: "qemu", node: "pve1", name: "web", status }];
    if (path.endsWith("/status/current")) return { status, qmpstatus: status };
    if (path.endsWith("/config")) return { name: "web", ostype: "l26", net0: "virtio=BC:24:11:00:00:01,bridge=vmbr0" };
    if (init.method === "POST") return ((status = "stopped"), UPID);
    if (path.includes("/tasks/")) return { status: "stopped", exitstatus: "OK" };
    throw new Error(`no route ${path}`);
  })();
  return Response.json({ data });
}

/** Runs the `proxmox` command of an argv in process, as `--json` answers it. */
async function runCli(argv: string[]): Promise<CliRun> {
  calls.push(argv);
  const rest = argv.slice(2);
  let command: Command = createProxmoxCommand({ db, fetch: pve, sleep: async () => {}, env: { PVE_TOKEN: SECRET } });
  while (command.subcommands?.some((c) => c.name === rest[0])) {
    const name = rest.shift();
    command = command.subcommands.find((c) => c.name === name)!;
  }
  const args: string[] = [];
  const options: Record<string, string | boolean> = {};
  while (rest.length) {
    const token = rest.shift()!;
    if (!token.startsWith("--")) args.push(token);
    else {
      const [name, inline] = token.split(/=(.*)/s) as [string, string?];
      const definition = command.options?.find((o) => o.name === name);
      if (!definition) throw new Error(`unknown option ${token}`);
      options[name.slice(2)] = definition.argument ? (inline ?? rest.shift()!) : true;
    }
  }
  try {
    const r = (await withEdition(argv[0] as EditionId, () => command.run!({ args, options, json: false, path: ["proxmox"], stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    return { exitCode: r.code ?? 0, envelope: { ok: true, data: JSON.parse(JSON.stringify(r.data)) } };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { exitCode: e.code, envelope: { ok: false, error: e.toJSON() } };
  }
}

type Reply = { structuredContent: Record<string, any>; isError?: boolean };
type Registered = { inputSchema: Record<string, z.ZodType>; annotations?: Record<string, boolean>; call(input?: Record<string, unknown>): Promise<Reply> };

/** Registered tools; a call goes through the input schema, as the SDK does. */
function tools(defaultEdition: EditionId | undefined = "server"): Record<string, Registered> {
  const out: Record<string, Registered> = {};
  const server = {
    registerTool: (name: string, definition: Omit<Registered, "call">, handler: (input: unknown) => Promise<Reply>) =>
      // The schema of a strict tool (spec 0097) already is an object.
      void (out[name] = { ...definition, call: async (input = {}) => handler((definition.inputSchema instanceof z.ZodObject ? definition.inputSchema : z.object(definition.inputSchema)).parse(input) as Record<string, unknown>) }),
    registerResource: () => {},
  };
  registerSetupVibeTools({ server, catalog: { tools: [], resources: [] }, defaultEdition } as never, runCli);
  return out;
}
const proxmoxNames = (names: string[]) => names.filter((n) => n.startsWith("proxmox_")).sort();
const writes = () => requests.filter((r) => r.startsWith("POST"));

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-mcp-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://pve.casa", tokenId: "root@pam!setupvibe", secret: SECRET }, { db });
  status = "running";
  requests = [];
  calls = [];
});
afterEach(() => {
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

describe("reads and connections", () => {
  // SPECSFY: AC-018
  test("AC-018 the tools exist, the reads are marked as such and each one returns the data of its command", async () => {
    const t = tools();
    expect(proxmoxNames(Object.keys(t))).toEqual(TOOLS);
    for (const name of TOOLS) expect(t[name]!.annotations?.readOnlyHint === true, name).toBe(READS.includes(name));
    const pairs: Array<[string, Record<string, unknown>, string[]]> = [
      ["proxmox_connections", {}, ["connection", "list"]],
      ["proxmox_nodes", { connection: "casa" }, ["nodes"]],
      ["proxmox_guests", { connection: "casa", node: "pve1", type: "vm", status: "running" }, ["guests"]],
      ["proxmox_guest", { connection: "casa", vmid: 100 }, ["guest", "show", "100"]],
      ["proxmox_storage", { connection: "casa", node: "pve1" }, ["storage"]],
    ];
    for (const [name, input, command] of pairs) {
      const reply = await t[name]!.call(input);
      expect(reply.isError, name).toBe(false);
      expect(reply.structuredContent.data, name).toEqual((await runCli(["server", "proxmox", ...command])).envelope!.data as never);
    }
    expect(calls).toContainEqual(["server", "proxmox", "guests", "--connection", "casa", "--node", "pve1", "--type", "vm", "--status", "running"]);
  });

  // SPECSFY: AC-018
  test("AC-018 every leaf command of proxmox is behind a tool", async () => {
    const t = tools();
    await t.proxmox_connections!.call();
    await t.proxmox_nodes!.call();
    await t.proxmox_guests!.call();
    await t.proxmox_guest!.call({ vmid: 100 });
    await t.proxmox_storage!.call();
    await t.proxmox_connection_add!.call({ name: "outra", mode: "local" });
    await t.proxmox_connection_test!.call({ name: "casa" });
    // Spec 0120: the edition of a connection, only of its token and of the check of the certificate.
    await t.proxmox_connection_edit!.call({ name: "casa", token_id: "root@pam!novo" });
    await t.proxmox_connection_remove!.call({ name: "casa" });
    for (const action of ["start", "shutdown", "stop", "reboot", "suspend", "resume"]) await t.proxmox_guest_action!.call({ vmid: 100, action });
    // Spec 0091: snapshots, clone and removal.
    await t.proxmox_snapshots!.call({ vmid: 100 });
    for (const action of ["create", "rollback", "remove"]) await t.proxmox_snapshot_action!.call({ vmid: 100, action, name: "limpo" });
    await t.proxmox_guest_clone!.call({ vmid: 100, name: "copia" });
    await t.proxmox_guest_remove!.call({ vmid: 100 });
    // Spec 0092: backups, restore and migration.
    const volume = "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst";
    await t.proxmox_backups!.call();
    await t.proxmox_backup_action!.call({ action: "create", vmid: 100 });
    await t.proxmox_backup_action!.call({ action: "remove", volume });
    await t.proxmox_backup_restore!.call({ volume });
    await t.proxmox_guest_migrate!.call({ vmid: 100, target: "pve2" });
    // Spec 0093: backup jobs and the change of a backup.
    await t.proxmox_backup_jobs!.call();
    await t.proxmox_backup_jobs!.call({ id: "backup-1" });
    await t.proxmox_backup_uncovered!.call();
    await t.proxmox_backup_job_action!.call({ action: "create", schedule: "daily", storage: "local", all: true });
    await t.proxmox_backup_job_action!.call({ action: "update", id: "backup-1", enabled: false });
    await t.proxmox_backup_job_action!.call({ action: "remove", id: "backup-1" });
    await t.proxmox_backup_update!.call({ volume, notes: "x" });
    // Spec 0094: images, bridges, creation and configuration.
    await t.proxmox_images!.call();
    await t.proxmox_bridges!.call();
    await t.proxmox_guest_create!.call({ kind: "vm", node: "pve1", name: "web01", storage: "local", disk: 32 });
    await t.proxmox_guest_create!.call({ kind: "ct", node: "pve1", name: "app01", storage: "local", disk: 8, template: "local:vztmpl/debian.tar.zst" });
    await t.proxmox_guest_config!.call({ action: "set", vmid: 100, cores: 2 });
    await t.proxmox_guest_config!.call({ action: "resize", vmid: 100, disk: "scsi0", size: "+1G" });
    // Spec 0095: template catalog, images, disks and network cards.
    await t.proxmox_image_catalog!.call();
    await t.proxmox_image_manage!.call({ action: "download", node: "pve1", storage: "local", url: "https://example.org/x.iso" });
    await t.proxmox_image_manage!.call({ action: "remove", volume: "local:iso/x.iso" });
    await t.proxmox_guest_disk!.call({ action: "add", vmid: 100, storage: "local", size: 8 });
    await t.proxmox_guest_disk!.call({ action: "remove", vmid: 100, disk: "scsi1" });
    await t.proxmox_guest_nic!.call({ action: "add", vmid: 100, bridge: "vmbr0" });
    await t.proxmox_guest_nic!.call({ action: "set", vmid: 100, nic: "net0", vlan: 30 });
    await t.proxmox_guest_nic!.call({ action: "remove", vmid: 100, nic: "net0" });
    // Spec 0096: media, boot order, move of a disk and run of a backup job.
    await t.proxmox_guest_media!.call({ vmid: 100, eject: true });
    await t.proxmox_guest_boot!.call({ vmid: 100 });
    await t.proxmox_guest_disk!.call({ action: "move", vmid: 100, disk: "scsi1", storage: "ssd" });
    await t.proxmox_backup_job_action!.call({ action: "run", id: "backup-1" });
    // Spec 0097: cloud-init.
    await t.proxmox_guest_cloudinit!.call({ vmid: 100 });
    await t.proxmox_guest_cloudinit!.call({ vmid: 100, dump: "user" });
    await t.proxmox_guest_cloudinit_action!.call({ action: "set", vmid: 100, user: "admin" });
    await t.proxmox_guest_cloudinit_action!.call({ action: "drive", vmid: 100, storage: "local" });
    await t.proxmox_guest_cloudinit_action!.call({ action: "regenerate", vmid: 100 });
    // Spec 0098: consoles.
    await t.proxmox_console!.call({ vmid: 100 });
    await t.proxmox_console!.call({ node: "pve1" });
    // Spec 0099: network of the node.
    await t.proxmox_network!.call();
    await t.proxmox_network!.call({ iface: "vmbr0" });
    await t.proxmox_network_action!.call({ action: "create", type: "bridge", name: "vmbr1" });
    await t.proxmox_network_action!.call({ action: "set", iface: "vmbr1", comment: "x" });
    for (const action of ["remove", "apply", "revert"]) await t.proxmox_network_action!.call({ action, ...(action === "remove" ? { iface: "vmbr1" } : {}) });
    // Spec 0100: defined storages.
    await t.proxmox_storage_config!.call();
    await t.proxmox_storage_config!.call({ storage: "nas" });
    await t.proxmox_storage_action!.call({ action: "create", storage: "nas", type: "nfs", server: "10.0.0.5", export: "/x" });
    await t.proxmox_storage_action!.call({ action: "set", storage: "nas", enabled: false });
    await t.proxmox_storage_action!.call({ action: "remove", storage: "nas" });
    // Spec 0101: access control. The creation of a token has no tool: its secret would pass through the agent.
    for (const input of [{ resource: "users" }, { resource: "users", id: "ana@pve" }, { resource: "groups" }, { resource: "roles" }, { resource: "roles", id: "Operador" }, { resource: "tokens" }, { resource: "acl" }, { resource: "permissions" }]) await t.proxmox_access!.call(input);
    for (const input of [
      { resource: "user", action: "create", user: "ana@pve" }, { resource: "user", action: "set", user: "ana@pve", comment: "x" }, { resource: "user", action: "remove", user: "ana@pve" },
      { resource: "group", action: "create", group: "ops" }, { resource: "group", action: "set", group: "ops", comment: "x" }, { resource: "group", action: "remove", group: "ops" },
      { resource: "role", action: "create", role: "Operador", privs: ["VM.Audit"] }, { resource: "role", action: "set", role: "Operador", add_privs: ["VM.Audit"] }, { resource: "role", action: "remove", role: "Operador" },
      { resource: "token", action: "set", user: "ana@pve", token: "ci", comment: "x" }, { resource: "token", action: "remove", user: "ana@pve", token: "ci" },
      { resource: "acl", action: "grant", path: "/", role: "Operador", user: "ana@pve" }, { resource: "acl", action: "revoke", path: "/", role: "Operador", user: "ana@pve" },
    ]) await t.proxmox_access_action!.call(input);
    // Spec 0102: firewall.
    for (const input of [{ resource: "summary" }, { resource: "rules" }, { resource: "groups" }, { resource: "groups", name: "web" }, { resource: "aliases" }, { resource: "ipsets" }, { resource: "ipsets", name: "office" }, { resource: "macros" }, { resource: "log", node: "pve1" }]) await t.proxmox_firewall!.call(input);
    for (const input of [
      { resource: "rule", action: "add", direction: "in", rule_action: "ACCEPT" }, { resource: "rule", action: "set", pos: 0, comment: "x" }, { resource: "rule", action: "move", pos: 0, to: 1 }, { resource: "rule", action: "remove", pos: 0 },
      { resource: "group", action: "create", group: "web" }, { resource: "group", action: "set", group: "web", comment: "x" }, { resource: "group", action: "remove", group: "web" },
      { resource: "alias", action: "create", name: "office", cidr: "10.0.0.1" }, { resource: "alias", action: "set", name: "office", comment: "x" }, { resource: "alias", action: "remove", name: "office" },
      { resource: "ipset", action: "create", name: "office" }, { resource: "ipset", action: "remove", name: "office" }, { resource: "ipset_entry", action: "add", name: "office", cidr: "10.0.0.1" }, { resource: "ipset_entry", action: "delete", name: "office", cidr: "10.0.0.1" },
      { resource: "options", action: "set", enabled: true },
    ]) await t.proxmox_firewall_action!.call(input);
    // Spec 0103: cluster and high availability.
    for (const input of [{ resource: "status" }, { resource: "options" }, { resource: "join_info" }, { resource: "ha_status" }, { resource: "ha_resources" }, { resource: "ha_resources", name: "100" }, { resource: "ha_groups" }, { resource: "ha_groups", name: "main" }]) await t.proxmox_cluster!.call(input);
    for (const input of [
      { resource: "options", action: "set", max_workers: 4 },
      { resource: "ha_resource", action: "add", vmid: 100 }, { resource: "ha_resource", action: "set", vmid: 100, comment: "x" }, { resource: "ha_resource", action: "remove", vmid: 100 }, { resource: "ha_resource", action: "migrate", vmid: 100, target: "pve2" }, { resource: "ha_resource", action: "relocate", vmid: 100, target: "pve2" },
      { resource: "ha_group", action: "create", group: "main", nodes: ["pve1"] }, { resource: "ha_group", action: "set", group: "main", comment: "x" }, { resource: "ha_group", action: "remove", group: "main" },
    ]) await t.proxmox_cluster_action!.call(input);
    // Spec 0104: files of the storages.
    for (const resource of ["images", "targets", "snippets"]) await t.proxmox_files!.call({ resource });
    for (const input of [
      { resource: "image", action: "upload", path: "/tmp/x.iso", node: "pve1", storage: "local" },
      { resource: "template", action: "create", volume: "local:import/x.qcow2", name: "x", storage: "local" },
      { resource: "snippet", action: "write", path: "/tmp/x.yaml", name: "x.yaml", storage: "local" }, { resource: "snippet", action: "remove", volume: "local:snippets/x.yaml" },
    ]) await t.proxmox_files_action!.call(input);
    // Spec 0105: physical disks and the pools over them.
    for (const input of [{ resource: "disks" }, { resource: "disk", disk: "/dev/sdb" }, { resource: "pools" }, { resource: "pool", name: "tank" }]) await t.proxmox_disks!.call(input);
    for (const input of [{ resource: "disk", action: "init", disk: "/dev/sdb" }, { resource: "pool", action: "create", name: "tank", kind: "zfs", device: ["/dev/sdb"] }]) await t.proxmox_disks_action!.call(input);
    // Spec 0106: administration of a node.
    for (const resource of ["status", "services", "updates", "plan", "dns", "time", "certificates", "log", "tasks"]) await t.proxmox_node!.call({ resource, node: "pve1" });
    for (const input of [{ resource: "changelog", node: "pve1", package: "pve-manager" }, { resource: "task", upid: "UPID:pve1:0001A2B3:0C0D0E0F:676E9A00:vzdump:100:root@pam:" }]) await t.proxmox_node!.call(input);
    for (const action of ["start", "stop", "restart", "reload"]) await t.proxmox_node_action!.call({ resource: "service", action, node: "pve1", service: "chrony" });
    for (const input of [{ resource: "updates", action: "refresh" }, { resource: "dns", action: "set", search: "example.lan" }, { resource: "time", action: "set", timezone: "UTC" }]) await t.proxmox_node_action!.call({ ...input, node: "pve1" });
    // Spec 0107: history of use.
    for (const input of [{ resource: "node", node: "pve1" }, { resource: "guest", vmid: 100 }, { resource: "storage", storage: "local" }, { resource: "top" }, { resource: "forecast" }]) await t.proxmox_metrics!.call(input);
    // Spec 0108: pools, tags and groups. Taking several machines down, removing a pool and acting on a whole node are left to a person.
    for (const input of [{ resource: "pools" }, { resource: "pool", pool: "producao" }, { resource: "tags" }, { resource: "tag", tag: "web" }, { resource: "selection", tags: ["web"] }]) await t.proxmox_groups!.call(input);
    for (const input of [
      { resource: "pool", action: "create", pool: "novo" }, { resource: "pool", action: "set", pool: "novo", comment: "x" }, { resource: "pool", action: "add", pool: "novo", vmids: [100] }, { resource: "pool", action: "drop", pool: "novo", vmids: [100] },
      { resource: "tag", action: "add", tag: "web", vmids: [100] }, { resource: "tag", action: "remove", tag: "web", vmids: [100] }, { resource: "group", action: "start", vmids: [100] },
    ]) await t.proxmox_groups_action!.call(input);
    // Left to a person: the content of a snippet and the secret of a token would pass through the agent, and creating a cluster, joining one and removing a node cannot be undone and are done with pvecm on the node. A wipe and the removal of a pool erase data, which the MCP never does. The restart and the shutdown of a node take its machines down, and maybe the connection: the MCP does neither.
    const person = ["proxmox snippet show", "proxmox access token create", "proxmox cluster create", "proxmox cluster join", "proxmox cluster node remove", "proxmox disk wipe", "proxmox disk pool remove", "proxmox node power reboot", "proxmox node power shutdown", "proxmox pool remove", "proxmox bulk shutdown", "proxmox bulk stop", "proxmox bulk reboot", "proxmox bulk suspend", "proxmox node guests start", "proxmox node guests stop", "proxmox node guests migrate"];
    const leaves: string[] = [];
    const walk = (c: Command, path: string[]) => {
      if (c.run) leaves.push([...path, c.name].join(" "));
      for (const s of c.subcommands ?? []) walk(s, [...path, c.name]);
    };
    walk(createProxmoxCommand({ db }), []);
    // The longest one: `guest cloudinit` runs by itself and also has subcommands.
    const byLength = [...leaves].sort((a, b) => b.length - a.length);
    const called = calls.map((argv) => byLength.find((leaf) => argv.slice(1).join(" ").startsWith(leaf) && commandShape("server", leaf.split(" "))));
    expect([...new Set(called)].sort()).toEqual(leaves.filter((leaf) => !person.includes(leaf)).sort());
  });

  // SPECSFY: AC-018
  test("AC-018 adding takes token_env or a saved credential, never the secret", async () => {
    const add = tools().proxmox_connection_add!;
    expect(Object.keys(add.inputSchema).sort()).toEqual(["confirm", "dry_run", "edition", "insecure", "mode", "name", "token_env", "token_id", "url"]);
    const api = { name: "nova", mode: "api", url: "https://pve.nova", token_id: "root@pam!setupvibe" };
    // A pasted secret (a UUID) is not the name of a variable.
    await expect(add.call({ ...api, token_env: "00000000-0000-4000-8000-000000000000" })).rejects.toThrow();
    const plan = await add.call({ ...api, token_env: "PVE_TOKEN" });
    expect(plan.structuredContent.data).toMatchObject({ dryRun: true, connection: { name: "nova" } });
    expect((await add.call({ ...api, token_env: "PVE_TOKEN", dry_run: false })).structuredContent.exitCode).toBe(ExitCode.USAGE);
    expect(listConnections({ db }).map((c) => c.name)).toEqual(["casa"]);
    const added = await add.call({ ...api, token_env: "PVE_TOKEN", dry_run: false, confirm: true });
    expect(added.isError, JSON.stringify(added)).toBe(false);
    expect(getCredential("proxmox.nova")).toBe(SECRET);
    expect((await add.call({ ...api, name: "vazia", dry_run: false, confirm: true })).isError).toBe(true);
    setCredential("proxmox.guardada", SECRET);
    expect((await add.call({ ...api, name: "guardada", insecure: true, dry_run: false, confirm: true })).structuredContent.data.connection).toMatchObject({ tlsVerify: false });
    expect(JSON.stringify([calls, plan, added])).not.toContain(SECRET);
  });

  // SPECSFY: AC-018
  test("AC-018 testing reads the version and removing needs the confirmation", async () => {
    const t = tools();
    expect((await t.proxmox_connection_test!.call({ name: "casa" })).structuredContent.data).toMatchObject({ version: "9.1.1", nodes: 1 });
    expect((await t.proxmox_connection_remove!.call({ name: "casa" })).structuredContent.data).toMatchObject({ dryRun: true, name: "casa" });
    expect((await t.proxmox_connection_remove!.call({ name: "casa", dry_run: false })).structuredContent.exitCode).toBe(ExitCode.USAGE);
    expect(listConnections({ db })).toHaveLength(1);
    expect((await t.proxmox_connection_remove!.call({ name: "casa", dry_run: false, confirm: true })).structuredContent.data).toMatchObject({ removed: true });
    expect(listConnections({ db })).toHaveLength(0);
  });
});

describe("proxmox_connection_edit", () => {
  // SPECSFY: SPEC-0120 US-003 FR-005 NFR-003 AC-006
  test("AC-006 plans by default and writes nothing", async () => {
    const edit = tools().proxmox_connection_edit!;
    const plan = await edit.call({ name: "casa", token_id: "root@pam!novo", token_env: "PVE_TOKEN" });
    expect(plan.isError, JSON.stringify(plan)).toBe(false);
    // The variable holds the secret already saved, so the secret does not count as a change.
    expect(plan.structuredContent.data).toMatchObject({ dryRun: true, changes: [{ field: "tokenId", from: "root@pam!setupvibe", to: "root@pam!novo" }] });
    expect(listConnections({ db })[0]!.tokenId).toBe("root@pam!setupvibe");
    expect(requests).toEqual([]);
    expect(calls.at(-1)).toEqual(["server", "proxmox", "connection", "edit", "casa", "--token-id", "root@pam!novo", "--token-env", "PVE_TOKEN", "--dry-run"]);
  });

  // SPECSFY: SPEC-0120 US-003 FR-005 NFR-003 AC-011
  test("AC-011 a run needs confirm true, then tests and saves", async () => {
    const edit = tools().proxmox_connection_edit!;
    expect((await edit.call({ name: "casa", token_id: "root@pam!novo", dry_run: false })).structuredContent.exitCode).toBe(ExitCode.USAGE);
    expect(listConnections({ db })[0]!.tokenId).toBe("root@pam!setupvibe");
    const done = await edit.call({ name: "casa", token_id: "root@pam!novo", dry_run: false, confirm: true });
    expect(done.isError, JSON.stringify(done)).toBe(false);
    expect(done.structuredContent.data).toMatchObject({ changed: true, tested: { version: "9.1.1" } });
    expect(listConnections({ db })[0]!).toMatchObject({ tokenId: "root@pam!novo", version: "9.1.1" });
    expect(JSON.stringify([calls, done])).not.toContain(SECRET);
  });

  // SPECSFY: SPEC-0120 US-003 FR-005 NFR-003 AC-006
  test("AC-006 takes only the token and turning the check back on, never the address nor turning it off", async () => {
    const edit = tools().proxmox_connection_edit!;
    const schema = edit.inputSchema as unknown as { shape?: Record<string, unknown> };
    expect(Object.keys(schema.shape ?? schema).sort()).toEqual(["confirm", "dry_run", "edition", "name", "token_env", "token_id", "verify"]);
    await expect(edit.call({ name: "casa", url: "https://outro.example" })).rejects.toThrow();
    await expect(edit.call({ name: "casa", insecure: true })).rejects.toThrow();
    await expect(edit.call({ name: "casa", verify: false })).rejects.toThrow();
    const back = await edit.call({ name: "casa", verify: true });
    expect(calls.at(-1)).toEqual(["server", "proxmox", "connection", "edit", "casa", "--verify", "--dry-run"]);
    expect(back.isError).toBe(false);
    expect((edit as unknown as { description: string }).description).toMatch(/web or the CLI/);
  });
});

describe("proxmox_guest_action", () => {
  // SPECSFY: AC-024
  test("AC-024 returns the plan by default, without a write request", async () => {
    const reply = await tools().proxmox_guest_action!.call({ connection: "casa", vmid: 100, action: "shutdown" });
    expect(reply.isError).toBe(false);
    expect(reply.structuredContent.data).toMatchObject({ dryRun: true, plan: { vmid: 100, action: "shutdown", node: "pve1", status: "running" } });
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-024
  test("AC-024 runs with dry_run false and confirm true and brings the UPID and the new state", async () => {
    const action = tools().proxmox_guest_action!;
    const refused = await action.call({ connection: "casa", vmid: 100, action: "shutdown", dry_run: false });
    expect([refused.isError, refused.structuredContent.exitCode]).toEqual([true, ExitCode.USAGE]);
    expect(calls).toEqual([]);
    const done = await action.call({ connection: "casa", vmid: 100, action: "shutdown", timeout: 30, dry_run: false, confirm: true });
    expect(done.isError, JSON.stringify(done)).toBe(false);
    expect(done.structuredContent.data).toMatchObject({ changed: true, upid: UPID, exitStatus: "OK", status: "stopped" });
    expect(calls.at(-1)).toEqual(["server", "proxmox", "guest", "shutdown", "100", "--connection", "casa", "--timeout", "30", "--yes"]);
    expect(writes()).toEqual(["POST /nodes/pve1/qemu/100/status/shutdown"]);
  });

  // SPECSFY: AC-024
  test("AC-024 stop needs confirm_name equal to the vmid", async () => {
    const action = tools().proxmox_guest_action!;
    const stop = { connection: "casa", vmid: 100, action: "stop" };
    for (const input of [{ ...stop, dry_run: false, confirm: true }, { ...stop, dry_run: false, confirm: true, confirm_name: "101" }, { ...stop, confirm_name: "101" }]) {
      const refused = await action.call(input);
      expect([refused.isError, refused.structuredContent.exitCode]).toEqual([true, ExitCode.USAGE]);
      expect(refused.structuredContent.error).toContain("confirm_name");
    }
    expect(requests).toEqual([]);
    expect((await action.call(stop)).structuredContent.data).toMatchObject({ dryRun: true });
    const done = await action.call({ ...stop, dry_run: false, confirm: true, confirm_name: "100" });
    expect(done.isError, JSON.stringify(done)).toBe(false);
    expect(writes()).toEqual(["POST /nodes/pve1/qemu/100/status/stop"]);
  });
});

describe("reach of the tools", () => {
  // SPECSFY: AC-025
  test("AC-025 the four editions register the tools over stdio and HTTP, whatever the Docker access", () => {
    for (const edition of WITH) {
      for (const dockerTools of ["all", "actions", "none"] as const) {
        expect(proxmoxNames(buildServer({ defaultEdition: edition, dockerTools }).catalog.tools.map((t) => t.name)), `${edition} ${dockerTools}`).toEqual(TOOLS);
      }
    }
  });

  // SPECSFY: AC-025
  test("AC-025 the service lists them over HTTP and records a confirmed action as an operation", async () => {
    const fx = await startMcpFixture({ edition: "server" });
    try {
      const client = await fx.client();
      expect(proxmoxNames((await client.listTools()).tools.map((t) => t.name))).toEqual(TOOLS);
      const reply = (await client.callTool({ name: "proxmox_guest_action", arguments: { vmid: 100, action: "shutdown", dry_run: false, confirm: true } })) as { isError?: boolean };
      expect(reply.isError).toBe(false);
      expect(fx.exec.runs.map((r) => r.argv)).toEqual([["server", "proxmox", "guest", "shutdown", "100", "--yes", "--json"]]);
      expect(fx.db.query("SELECT mode, actor, status, command FROM operations").all()).toEqual([{ mode: "run", actor: "mcp", status: "succeeded", command: '["proxmox","guest","shutdown"]' }]);
    } finally {
      await fx.stop();
    }
  });

  // SPECSFY: AC-025
  test("AC-025 macos, windows and wsl have no proxmox tool and refuse the call of a server without an edition", async () => {
    for (const edition of WITHOUT) expect(proxmoxNames(buildServer({ defaultEdition: edition }).catalog.tools.map((t) => t.name)), edition).toEqual([]);
    const reply = await tools(undefined).proxmox_nodes?.call({ edition: "macos" });
    expect(reply?.structuredContent).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    expect(calls).toEqual([]);
  });
});
