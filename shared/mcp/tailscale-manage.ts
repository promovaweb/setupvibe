/**
 * MCP tool `tailscale_manage` (spec 0049): Tailscale as a manager in the
 * four editions with the service (Remote, Server, Linux and Omarchy).
 *
 * | action | command |
 * | --- | --- |
 * | `serve_list`, `funnel_list`, `prefs` | `tailscale serve list`, `funnel list`, `prefs` (reads) |
 * | `login_url` | `tailscale login --url-only` (the login URL, never an auth key) |
 * | `serve_add`, `serve_remove` | `tailscale serve add`, `serve remove` |
 * | `funnel_on`, `funnel_off` | `tailscale funnel on`, `funnel off` |
 * | `set` | `tailscale set` |
 * | `panel_status` | `tailscale panel status` (read, spec 0054) |
 * | `panel_on`, `panel_off` | `tailscale panel on`, `panel off` (spec 0054) |
 * | `up`, `down`, `logout` | `tailscale up`, `down`, `logout` |
 *
 * Every write starts from the dry run (`dry_run` is true by default) and
 * runs only with `dry_run: false` and `confirm: true`, the same rule as the
 * edition tools. The sensitive ones also need the named confirmation the
 * CLI asks for: `confirm_public` for Funnel on, `confirm_sensitive` for an
 * exit node, shields up or SSH off, and `confirm_disconnect` for down and
 * logout, and `confirm_replace` for a `panel_on` that replaces another
 * target (`replace: true`, spec 0054). The tool refuses before running
 * anything when one is missing.
 */
import { z } from "zod";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { EditionId } from "../core/app/edition.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { PARITY_EDITIONS } from "../parity.ts";
import type { Registrar } from "../core/mcp/server.ts";
import type { CliRun } from "./tools.ts";

const READS = ["serve_list", "funnel_list", "prefs", "login_url", "panel_status"] as const;
const WRITES = ["serve_add", "serve_remove", "funnel_on", "funnel_off", "set", "up", "down", "logout", "panel_on", "panel_off"] as const;

const onOff = (description: string) => z.boolean().optional().describe(description);

/** Input of one operation; fields that do not apply to the action are ignored. */
export const tailscaleOperation = z.object({
  action: z.enum([...READS, ...WRITES]).describe("What to do. Reads: serve_list, funnel_list, prefs, login_url, panel_status. Writes: serve_add, serve_remove, funnel_on, funnel_off, set, up, down, logout, panel_on, panel_off."),
  port: z.number().int().min(1).max(65535).optional().describe("serve_add: local port of the service on 127.0.0.1."),
  path: z.string().optional().describe("serve_add, serve_remove: path of the address, such as / or /app."),
  listen: z.number().int().min(1).max(65535).optional().describe("serve_*: port in the tailnet (443 HTTPS, 80 HTTP by default; required with tcp). funnel_*: 443, 8443 or 10000."),
  http: z.boolean().optional().describe("serve_*: HTTP instead of HTTPS."),
  tcp: z.boolean().optional().describe("serve_*: forward a whole TCP port; needs listen."),
  accept_routes: onOff("set: accept the subnet routes other machines offer."),
  accept_dns: onOff("set: use the DNS of the tailnet."),
  advertise_exit_node: onOff("set: offer this machine as exit node (sensitive when true)."),
  exit_node: z.string().optional().describe("set: name or IP of the exit node to use; 'off' stops (sensitive when set)."),
  exit_node_allow_lan: onOff("set: keep the local network while using an exit node."),
  ssh: onOff("set: Tailscale SSH server (sensitive when false)."),
  shields_up: onOff("set: refuse every incoming connection (sensitive when true)."),
  hostname: z.string().optional().describe("set: name of this machine in the tailnet."),
  advertise_routes: z.string().optional().describe("set: subnet routes separated by commas; 'off' stops."),
  auto_update: onOff("set: let the client update itself."),
  after: z.number().int().min(1).max(60).optional().describe("down, logout: wait this many seconds in the background before running."),
  replace: z.boolean().optional().describe("panel_on: replace another target already published at the address (HTTPS 443, path /)."),
  dry_run: z.boolean().default(true).describe("Writes: return the plan without changing anything (default)."),
  confirm: z.boolean().default(false).describe("Writes: the user saw the plan and allows it. Needed with dry_run: false."),
  confirm_public: z.boolean().default(false).describe("funnel_on: the user agrees the address becomes public on the internet."),
  confirm_sensitive: z.boolean().default(false).describe("set: the user agrees with an exit node, shields up or SSH off."),
  confirm_disconnect: z.boolean().default(false).describe("down, logout: the user agrees the tailnet access to this machine drops."),
  confirm_replace: z.boolean().default(false).describe("panel_on with replace: the user agrees to replace the target published at the address."),
});
export type TailscaleOperation = z.output<typeof tailscaleOperation>;

const bool = (v: boolean) => (v ? "on" : "off");

/** Whether a `set` operation changes a sensitive setting. */
export function sensitiveSet(op: TailscaleOperation): boolean {
  return op.advertise_exit_node === true || op.shields_up === true || op.ssh === false || (op.exit_node !== undefined && !["", "off", "none"].includes(op.exit_node));
}

/** CLI arguments (after the edition) of one operation, or the missing confirmation. */
export function tailscaleArgs(op: TailscaleOperation): { args: string[]; write: boolean } | { missing: string } {
  const write = (WRITES as readonly string[]).includes(op.action);
  const apply = write && op.dry_run === false;
  if (apply && !op.confirm) return { missing: "confirm" };
  if (apply && op.action === "funnel_on" && !op.confirm_public) return { missing: "confirm_public" };
  if (apply && op.action === "set" && sensitiveSet(op) && !op.confirm_sensitive) return { missing: "confirm_sensitive" };
  if (apply && (op.action === "down" || op.action === "logout") && !op.confirm_disconnect) return { missing: "confirm_disconnect" };
  if (apply && op.action === "panel_on" && op.replace && !op.confirm_replace) return { missing: "confirm_replace" };
  const listen = op.listen === undefined ? [] : ["--listen", String(op.listen)];
  const args: string[] = ["tailscale"];
  switch (op.action) {
    case "serve_list": args.push("serve", "list"); break;
    case "funnel_list": args.push("funnel", "list"); break;
    case "prefs": args.push("prefs"); break;
    case "panel_status": args.push("panel", "status"); break;
    case "panel_on": args.push("panel", "on", ...(op.replace ? ["--replace"] : [])); break;
    case "panel_off": args.push("panel", "off"); break;
    case "login_url": args.push("login", "--url-only"); break;
    case "serve_add":
    case "serve_remove":
      args.push("serve", op.action === "serve_add" ? "add" : "remove");
      if (op.action === "serve_add" && op.port !== undefined) args.push("--port", String(op.port));
      if (op.path !== undefined) args.push("--path", op.path);
      if (op.http) args.push("--http");
      if (op.tcp) args.push("--tcp");
      args.push(...listen);
      break;
    case "funnel_on":
    case "funnel_off":
      args.push("funnel", op.action === "funnel_on" ? "on" : "off", ...listen);
      if (apply && op.action === "funnel_on") args.push("--confirm-public");
      break;
    case "set": {
      args.push("set");
      const flags: Array<[string, boolean | string | undefined]> = [
        ["--accept-routes", op.accept_routes], ["--accept-dns", op.accept_dns], ["--advertise-exit-node", op.advertise_exit_node],
        ["--exit-node", op.exit_node], ["--exit-node-allow-lan", op.exit_node_allow_lan], ["--ssh", op.ssh], ["--shields-up", op.shields_up],
        ["--hostname", op.hostname], ["--advertise-routes", op.advertise_routes], ["--auto-update", op.auto_update],
      ];
      for (const [flag, value] of flags) if (value !== undefined) args.push(flag, typeof value === "boolean" ? bool(value) : value);
      if (apply && sensitiveSet(op)) args.push("--confirm-sensitive");
      break;
    }
    case "up":
    case "down":
    case "logout":
      args.push(op.action);
      if (op.action !== "up" && op.after !== undefined) args.push("--after", String(op.after));
      if (apply && op.action !== "up") args.push("--confirm-disconnect");
      break;
  }
  if (write && !apply) args.push("--dry-run");
  return { args, write };
}

function reply(body: Record<string, unknown>, isError = false): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(body, null, 2) }], structuredContent: body, ...(isError ? { isError: true } : {}) };
}

const MISSING: Record<string, string> = {
  confirm: "Show the dry-run plan to the user and send confirm: true to apply.",
  confirm_public: "Funnel makes the address public on the internet. Name the URL and the port to the user and send confirm_public: true.",
  confirm_sensitive: "This change touches an exit node, shields up or SSH off. Tell the user the effect and send confirm_sensitive: true.",
  confirm_disconnect: "Down and logout drop the tailnet access to this machine. Warn the user and send confirm_disconnect: true.",
  confirm_replace: "The address already serves another target. Name it to the user and send confirm_replace: true to replace it with the panel.",
};

/** Registers `tailscale_manage` in the four editions with the service. */
export function registerTailscaleManage(
  { server, catalog, defaultEdition }: Registrar,
  runCli: (args: string[]) => Promise<CliRun>,
  resolveEdition: (requested: EditionId | undefined, fallback: EditionId | undefined) => EditionId,
): void {
  if (defaultEdition && !PARITY_EDITIONS.includes(defaultEdition)) return;
  const description = "Tailscale as a manager: published services (Serve), Funnel, node settings (tailscale set), the session (up, down, logout, login URL) and the Panel (the SetupVibe by the machine name in the tailnet). Writes start from a dry run; Funnel on, sensitive settings, disconnects and a Panel that replaces another target also need their named confirmation.";
  const input = z.object({
    edition: z.enum(PARITY_EDITIONS as [EditionId, ...EditionId[]]).optional().describe("Edition for this request: remote, server, linux or omarchy."),
    operation: tailscaleOperation,
  });
  catalog.tools.push({ name: "tailscale_manage", description });
  server.registerTool("tailscale_manage", { title: "Tailscale manager", description, inputSchema: input.shape, annotations: { destructiveHint: true } }, (async (raw: unknown) => {
    const parsed = input.safeParse(raw);
    if (!parsed.success) return reply({ ok: false, exitCode: ExitCode.USAGE, error: "Invalid input: " + parsed.error.issues.map((i) => (i.path.join(".") || "input") + " " + i.message).join("; ") }, true);
    const id = resolveEdition(parsed.data.edition, defaultEdition);
    if (!PARITY_EDITIONS.includes(id)) return reply({ ok: false, exitCode: ExitCode.USAGE, error: `tailscale_manage runs only in the remote, server, linux and omarchy editions; the current one is ${id}.`, edition: id }, true);
    const plan = tailscaleArgs(parsed.data.operation);
    if ("missing" in plan) return reply({ ok: false, exitCode: ExitCode.USAGE, error: `${MISSING[plan.missing]} (missing ${plan.missing})`, missing: plan.missing, edition: id }, true);
    try {
      const { exitCode, envelope } = await runCli([id, ...plan.args]);
      if (!envelope?.ok || exitCode !== 0) {
        const message = (envelope as { error?: { message?: string } } | undefined)?.error?.message ?? "The tailscale command failed.";
        return reply({ ok: false, exitCode: exitCode || ExitCode.GENERIC_ERROR, error: message, edition: id }, true);
      }
      return reply({ ok: true, edition: id, exitCode, ...(plan.write ? { dryRun: plan.args.includes("--dry-run") } : {}), data: envelope.data });
    } catch (error) {
      return reply({ ok: false, exitCode: ExitCode.GENERIC_ERROR, error: error instanceof Error ? error.message : String(error) }, true);
    }
  }) as never);
}
