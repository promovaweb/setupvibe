/**
 * MCP tools of the one Tailscale credential (spec 0117, FR-011 and DEC-009),
 * in the four editions with the `tailscale` command (Remote, Server, Linux and
 * Omarchy), over stdio and over HTTP.
 *
 * `tailscale_network` reads, through the same commands as the API:
 *
 * | resource | command |
 * | --- | --- |
 * | `credential` | `tailscale credential show` (never the value) |
 * | `devices` | `tailscale devices` |
 * | `device` | `tailscale device show <device>` |
 * | `policy` | `tailscale network prepare --dry-run` (the plan, nothing written) |
 * | `key` | `tailscale key create --dry-run` (the plan and the command, no key) |
 * | `enroll` | the record of the last entry by `enroll --after`, without the key |
 *
 * `tailscale_network_action` only approves a machine: without `confirm: true`
 * it answers the plan and nothing is sent; with it, `tailscale device approve
 * <device> --yes` runs. No tool receives or returns the credential or an entry
 * key, and none writes the policy, enters this machine, creates a key,
 * removes a machine, changes the key expiry or removes the credential: each
 * of those may cut the access of the tailnet or hand it to the context of an
 * agent, so a person does them in the CLI, the TUI or the web.
 */
import { z } from "zod";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { EditionId } from "../core/app/edition.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Registrar } from "../core/mcp/server.ts";
import { PARITY_EDITIONS } from "../parity.ts";
import { readEnrollRecord } from "../tailscale/enroll-record.ts";
import type { CliRun } from "./tools.ts";

const RESOURCES = ["credential", "devices", "device", "policy", "key", "enroll"] as const;
/** A machine of the tailnet: a name or an ID, never an option. */
const DEVICE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,252}$/;

const editionField = z.enum(PARITY_EDITIONS as [EditionId, ...EditionId[]]).optional().describe("Edition for this request: remote, server, linux or omarchy.");
const deviceField = z.string().regex(DEVICE).describe("Name or ID of the machine in the tailnet, as tailscale_network devices lists it.");

/** Words after the edition of each read. */
function readArgs(resource: (typeof RESOURCES)[number], device: string | undefined): string[] {
  switch (resource) {
    case "credential": return ["tailscale", "credential", "show"];
    case "devices": return ["tailscale", "devices"];
    case "device": return ["tailscale", "device", "show", device!];
    case "policy": return ["tailscale", "network", "prepare", "--dry-run"];
    case "key": return ["tailscale", "key", "create", "--dry-run"];
    case "enroll": return [];
  }
}

function reply(body: Record<string, unknown>, isError = false): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(body, null, 2) }], structuredContent: body, ...(isError ? { isError: true } : {}) };
}

const refused = (error: string, edition?: EditionId) => reply({ ok: false, exitCode: ExitCode.USAGE, error, ...(edition ? { edition } : {}) }, true);

/** Runs one command and answers its data, or its error. */
async function answer(runCli: (args: string[]) => Promise<CliRun>, edition: EditionId, args: string[], extra: Record<string, unknown> = {}): Promise<CallToolResult> {
  try {
    const { exitCode, envelope } = await runCli([edition, ...args]);
    if (!envelope?.ok || exitCode !== 0) {
      const message = (envelope as { error?: { message?: string } } | undefined)?.error?.message ?? "The tailscale command failed.";
      return reply({ ok: false, exitCode: exitCode || ExitCode.GENERIC_ERROR, error: message, edition }, true);
    }
    return reply({ ok: true, edition, exitCode, ...extra, data: envelope.data });
  } catch (error) {
    return reply({ ok: false, exitCode: ExitCode.GENERIC_ERROR, error: error instanceof Error ? error.message : String(error) }, true);
  }
}

/** Registers `tailscale_network` and `tailscale_network_action` in the four editions with the service. */
export function registerTailscaleNetwork(
  { server, catalog, defaultEdition }: Registrar,
  runCli: (args: string[]) => Promise<CliRun>,
  resolveEdition: (requested: EditionId | undefined, fallback: EditionId | undefined) => EditionId,
): void {
  if (defaultEdition && !PARITY_EDITIONS.includes(defaultEdition)) return;
  const edition = (requested: EditionId | undefined): EditionId | CallToolResult => {
    const id = resolveEdition(requested, defaultEdition);
    return PARITY_EDITIONS.includes(id) ? id : refused(`The Tailscale credential tools run only in the remote, server, linux and omarchy editions; the current one is ${id}.`, id);
  };

  const readDescription = "Reads the tailnet through the one Tailscale credential stored by a person, never its value: resource credential (kind, tailnet, permissions and expiry), devices (the machines with tags, owner, connection, key expiry, update and approval), device (one machine, with addresses, system and client version), policy (the plan of the tag:setupvibe tag, with the difference, nothing written), key (the plan and the terminal command that shows an entry key; no key is created) or enroll (the result of the last entry of this machine in the background). Without a credential the reads answer available: false and the reason. Approving a machine goes through tailscale_network_action.";
  const readInput = z.object({ edition: editionField, resource: z.enum(RESOURCES).describe("What to read: credential, devices, device, policy, key or enroll."), device: deviceField.optional().describe("device: name or ID of the machine.") });
  catalog.tools.push({ name: "tailscale_network", description: readDescription });
  server.registerTool("tailscale_network", { title: "Tailscale network", description: readDescription, inputSchema: readInput.shape, annotations: { readOnlyHint: true } }, (async (raw: unknown) => {
    const parsed = readInput.safeParse(raw);
    if (!parsed.success) return refused("Invalid input: " + parsed.error.issues.map((i) => (i.path.join(".") || "input") + " " + i.message).join("; "));
    const id = edition(parsed.data.edition);
    if (typeof id !== "string") return id;
    const { resource, device } = parsed.data;
    if (resource === "device" && device === undefined) return refused("resource device needs the field device, with the name or the ID of the machine.", id);
    if (resource === "enroll") return reply({ ok: true, edition: id, exitCode: 0, data: readEnrollRecord() });
    return answer(runCli, id, readArgs(resource, device));
  }) as never);

  const actionDescription = "Approves a machine of the tailnet that waits for approval, with the one Tailscale credential. Without confirm: true it answers the plan and nothing is sent; show it to the user and send confirm: true to approve. Writing the policy, entering this machine, creating an entry key, the key expiry, removing a machine and removing the credential are not here: a person does them in the CLI, the TUI or the web interface.";
  const actionInput = z.object({
    edition: editionField,
    action: z.enum(["approve"]).describe("approve: approve the machine."),
    device: deviceField,
    confirm: z.boolean().default(false).describe("The user saw the plan and allows it. Without it, only the plan is answered."),
  });
  catalog.tools.push({ name: "tailscale_network_action", description: actionDescription });
  server.registerTool("tailscale_network_action", { title: "Tailscale network action", description: actionDescription, inputSchema: actionInput.shape, annotations: { destructiveHint: false } }, (async (raw: unknown) => {
    const parsed = actionInput.safeParse(raw);
    if (!parsed.success) return refused("Invalid input: " + parsed.error.issues.map((i) => (i.path.join(".") || "input") + " " + i.message).join("; "));
    const id = edition(parsed.data.edition);
    if (typeof id !== "string") return id;
    const { device, confirm } = parsed.data;
    const args = ["tailscale", "device", "approve", device, confirm ? "--yes" : "--dry-run"];
    return answer(runCli, id, args, { dryRun: !confirm });
  }) as never);
}
