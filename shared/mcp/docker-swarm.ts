/**
 * The two MCP tools of the Docker Swarm resources (spec 0114, FR-009).
 *
 * `docker_swarm` reads nodes, joining, networks, volumes, secrets and configs
 * through the registered `docker` commands; it never passes `--reveal`, so a
 * join token never reaches an agent, and the content of a config comes only
 * with `content: true`. `docker_swarm_action` creates networks, volumes and
 * configs, adds and removes node labels and brings a node back to `active`:
 * the plan by default (`dry_run` true), the change only with `dry_run: false`
 * and `confirm: true`. What changes where the services run or who manages the
 * Swarm, and every secret, is refused with the reason (DEC-007): a person does
 * it in the CLI, in the TUI or in the web interface. The content of a config
 * goes in a temporary file of mode 0600, removed when the command ends.
 */
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { Registrar } from "../core/mcp/server.ts";
import { EDITIONS, type EditionId } from "../core/app/edition.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { PARITY_EDITIONS, SWARM_SURFACES } from "../parity.ts";
import type { CliRun, DockerToolMode } from "./tools.ts";

const READ_RESOURCES = ["nodes", "node", "join", "network", "volume", "secrets", "secret", "configs", "config"] as const;
/** Resources read by one name or id. */
const WITH_REF: readonly string[] = ["node", "network", "volume", "secret", "config"];
const ACTION_RESOURCES = ["node", "network", "volume", "config", "secret", "swarm"] as const;
const ACTIONS = ["availability", "label_add", "label_remove", "create", "promote", "demote", "remove", "rotate"] as const;

/** The reason of each change the MCP leaves to a person, from the parity table (DEC-007). */
const PERSON = Object.fromEntries(SWARM_SURFACES.filter((s) => s.mcpReason).map((s) => [s.command, s.mcpReason!]));
const DRAIN_REASON = "Draining or pausing a node moves its tasks or stops new ones there, and an agent cannot undo it safely: a person does it in the CLI, in the TUI or in the web interface. The MCP only brings a node back to active.";
/** `<resource> <action>` the MCP refuses, with the command whose reason it gives. */
const REFUSED: Readonly<Record<string, string>> = Object.freeze({
  "node promote": "node promote",
  "node demote": "node demote",
  "node remove": "node remove",
  "swarm rotate": "swarm rotate",
  "secret create": "secret create",
  "secret remove": "secret remove",
  "config remove": "config remove",
});

const NAME = z.string().min(1).max(128);
const labels = z.record(z.string(), z.string()).optional().describe("Labels as key and value.");

function answer(body: Record<string, unknown>, isError = false): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(body, null, 2) }], structuredContent: body, ...(isError ? { isError: true } : {}) };
}
const refuse = (error: string, extra: Record<string, unknown> = {}) => answer({ ok: false, exitCode: ExitCode.USAGE, error, ...extra }, true);

/** The answer of one CLI run, as the other tools give it. */
function fromRun(run: CliRun, edition: EditionId): CallToolResult {
  if (!run.envelope?.ok || run.exitCode !== 0) {
    const message = (run.envelope as { error?: { message?: string } | string } | undefined)?.error;
    return answer({ ok: false, exitCode: run.exitCode || ExitCode.GENERIC_ERROR, error: typeof message === "string" ? message : message?.message ?? "The docker command failed.", edition }, true);
  }
  return answer({ ok: true, exitCode: 0, edition, data: run.envelope.data });
}

/** Label options as one `--label=key=value` each, so a value never reads as an option. */
const labelArgs = (pairs: Record<string, string> | undefined) => Object.entries(pairs ?? {}).map(([key, value]) => `--label=${key}=${value}`);

interface ActionInput {
  resource: (typeof ACTION_RESOURCES)[number];
  action: (typeof ACTIONS)[number];
  ref?: string;
  availability?: "active" | "pause" | "drain";
  key?: string;
  value?: string;
  name?: string;
  driver?: string;
  attachable?: boolean;
  internal?: boolean;
  subnet?: string;
  labels?: Record<string, string>;
  content?: string;
  role?: "worker" | "manager";
  dry_run: boolean;
  confirm: boolean;
}

/** CLI words of an action (after the edition), the file it needs, or the refusal. */
export function swarmActionArgs(input: ActionInput): { args: string[]; content?: string } | { refusal: string } {
  const pair = `${input.resource} ${input.action}`;
  if (REFUSED[pair]) return { refusal: PERSON[REFUSED[pair]!]! };
  const need = (field: keyof ActionInput) => (input[field] === undefined || input[field] === "" ? `${pair} needs ${field}.` : undefined);
  switch (pair) {
    case "node availability": {
      const missing = need("ref") ?? need("availability");
      if (missing) return { refusal: missing };
      if (input.availability !== "active") return { refusal: DRAIN_REASON };
      return { args: ["docker", "node", "availability", input.ref!, "active"] };
    }
    case "node label_add": {
      const missing = need("ref") ?? need("key") ?? need("value");
      return missing ? { refusal: missing } : { args: ["docker", "node", "label", "add", input.ref!, `${input.key}=${input.value}`] };
    }
    case "node label_remove": {
      const missing = need("ref") ?? need("key");
      return missing ? { refusal: missing } : { args: ["docker", "node", "label", "remove", input.ref!, input.key!] };
    }
    case "network create": {
      const missing = need("name");
      if (missing) return { refusal: missing };
      return {
        args: [
          "docker", "network", "create", input.name!,
          ...(input.driver ? ["--driver", input.driver] : []),
          ...(input.attachable ? ["--attachable"] : []),
          ...(input.internal ? ["--internal"] : []),
          ...(input.subnet ? ["--subnet", input.subnet] : []),
          ...labelArgs(input.labels),
        ],
      };
    }
    case "volume create": {
      const missing = need("name");
      return missing ? { refusal: missing } : { args: ["docker", "volume", "create", input.name!, ...(input.driver ? ["--driver", input.driver] : []), ...labelArgs(input.labels)] };
    }
    case "config create": {
      const missing = need("name") ?? need("content");
      return missing ? { refusal: missing } : { args: ["docker", "config", "create", input.name!, ...labelArgs(input.labels)], content: input.content! };
    }
    default:
      return { refusal: `${input.resource} does not take ${input.action}. The MCP changes: node availability (active), node label_add, node label_remove, network create, volume create and config create.` };
  }
}

/**
 * Registers `docker_swarm` and `docker_swarm_action` in the four editions with
 * Docker, in the modes `all` (stdio) and `actions` (MCP over HTTP) (DEC-012).
 */
export function registerDockerSwarmTools(
  { server, catalog, defaultEdition }: Registrar,
  runCli: (args: string[]) => Promise<CliRun>,
  resolveEdition: (requested: EditionId | undefined, fallback: EditionId | undefined) => EditionId,
  mode: DockerToolMode,
): void {
  if (mode === "none" || (defaultEdition && !PARITY_EDITIONS.includes(defaultEdition))) return;
  const edition = z.enum(EDITIONS).optional().describe("Edition for this request: remote, server, linux or omarchy.");
  /** The edition of the call, or the refusal outside the editions with Docker. */
  const editionOf = (tool: string, requested: unknown): EditionId | CallToolResult => {
    const id = resolveEdition(requested as EditionId | undefined, defaultEdition);
    if (!PARITY_EDITIONS.includes(id)) return refuse(`${tool} runs only in the remote, server, linux and omarchy editions; the current one is ${id}.`, { edition: id });
    return id;
  };
  const strictHint = (hint: string) => ({ error: (issue: { code?: string; keys?: unknown }) => (issue.code === "unrecognized_keys" ? `This tool does not take ${(issue.keys as string[]).join(", ")}. ${hint}` : undefined) });

  const readInput = {
    edition,
    resource: z.enum(READ_RESOURCES).describe("nodes, node, join, network, volume, secrets, secret, configs or config."),
    ref: z.string().min(1).max(128).optional().describe("node, network, volume, secret, config: hostname, name, full id or unique short id."),
    role: z.enum(["worker", "manager"]).optional().describe("join: the role of the new machine; worker by default."),
    content: z.boolean().optional().describe("config: true to return the content, which may be sensitive; without it only the metadata."),
  };
  const readDescription = "Reads the Docker Swarm resources: nodes with quorum, one node with labels and tasks, how a machine joins (the address, the steps and the command that shows the token in a terminal, never the token), one network or volume with who uses it, the secrets (never a value) and the configs (the content only with content: true). Each resource is the answer of its docker command.";
  catalog.tools.push({ name: "docker_swarm", description: readDescription });
  server.registerTool("docker_swarm", {
    title: "Docker Swarm resources",
    description: readDescription,
    inputSchema: z.strictObject(readInput, strictHint("A join token or the value of a secret is never read by the MCP: a person sees it in a terminal of a manager.")),
    annotations: { readOnlyHint: true },
  }, (async (raw: Record<string, unknown>) => {
    try {
      const id = editionOf("docker_swarm", raw.edition);
      if (typeof id !== "string") return id;
      const resource = raw.resource as (typeof READ_RESOURCES)[number];
      const ref = raw.ref as string | undefined;
      if (WITH_REF.includes(resource) && !ref) return refuse(`${resource} needs ref.`);
      if (!WITH_REF.includes(resource) && ref !== undefined) return refuse(`${resource} does not take ref.`);
      if (raw.role !== undefined && resource !== "join") return refuse(`${resource} does not take role.`);
      if (raw.content !== undefined && resource !== "config") return refuse(`${resource} does not take content.`);
      const args: string[] =
        resource === "nodes" ? ["docker", "nodes"]
        : resource === "secrets" ? ["docker", "secrets"]
        : resource === "configs" ? ["docker", "configs"]
        : resource === "join" ? ["docker", "swarm", "join", (raw.role as string | undefined) ?? "worker"]
        : resource === "config" ? ["docker", "config", "show", ref!, ...(raw.content === true ? [] : ["--no-content"])]
        : ["docker", resource, "show", ref!];
      return fromRun(await runCli([id, ...args]), id);
    } catch (error) {
      return answer({ ok: false, exitCode: ExitCode.GENERIC_ERROR, error: error instanceof Error ? error.message : String(error) }, true);
    }
  }) as never);

  const actionInput = {
    edition,
    resource: z.enum(ACTION_RESOURCES).describe("node, network, volume or config; swarm and secret only answer why they are left to a person."),
    action: z.enum(ACTIONS).describe("node: availability (to active), label_add, label_remove; network, volume, config: create."),
    ref: z.string().min(1).max(128).optional().describe("node: hostname, full id or unique short id."),
    availability: z.enum(["active", "pause", "drain"]).optional().describe("node availability: only active; drain and pause are left to a person."),
    key: z.string().min(1).max(128).optional().describe("label_add, label_remove: the label key."),
    value: z.string().max(256).optional().describe("label_add: the label value."),
    name: NAME.optional().describe("create: the name of the network, volume or config."),
    driver: z.string().min(1).max(64).optional().describe("network create: overlay (default) or bridge; volume create: the driver, local by default."),
    attachable: z.boolean().optional().describe("network create: standalone containers may attach (overlay only)."),
    internal: z.boolean().optional().describe("network create: no external access."),
    subnet: z.string().min(1).max(64).optional().describe("network create: subnet in CIDR notation."),
    labels,
    content: z.string().optional().describe("config create: the content (1 byte to 500 KiB). It goes in a temporary file of mode 0600, removed at the end, and never in the arguments."),
    role: z.enum(["worker", "manager"]).optional().describe("swarm rotate: refused, a person rotates a token."),
    dry_run: z.boolean().default(true).describe("Plan only (default). Show the plan to the user first."),
    confirm: z.boolean().default(false).describe("With dry_run false: the user saw the plan and agrees with the change."),
  };
  const actionDescription = "Changes the Docker Swarm resources an agent may change: creates a network, a volume or a config, adds or removes a node label and brings a node back to active. Returns the plan by default; the change needs dry_run: false and confirm: true. Draining, pausing, promoting, demoting and removing a node, rotating a join token and every secret are refused with the reason: a person does them in the CLI, in the TUI or in the web interface.";
  catalog.tools.push({ name: "docker_swarm_action", description: actionDescription });
  server.registerTool("docker_swarm_action", {
    title: "Change Docker Swarm resources",
    description: actionDescription,
    inputSchema: z.strictObject(actionInput, strictHint("The value of a secret never goes through the MCP.")),
    annotations: { destructiveHint: true },
  }, (async (raw: Record<string, unknown>) => {
    try {
      const id = editionOf("docker_swarm_action", raw.edition);
      if (typeof id !== "string") return id;
      const input = { ...raw, dry_run: raw.dry_run !== false, confirm: raw.confirm === true } as ActionInput;
      const plan = swarmActionArgs(input);
      if ("refusal" in plan) return refuse(plan.refusal, { edition: id });
      if (!input.dry_run && !input.confirm) return refuse(`${input.resource} ${input.action} changes the Swarm and needs confirm: true. Show the dry-run plan to the user and ask first.`, { missing: "confirm", edition: id });
      const tail = input.dry_run ? ["--dry-run"] : ["--yes"];
      if (plan.content === undefined) return fromRun(await runCli([id, ...plan.args, ...tail]), id);
      // The content goes in a file only this user reads, removed when the command ends.
      const dir = mkdtempSync(join(tmpdir(), "setupvibe-swarm-config-"));
      try {
        chmodSync(dir, 0o700);
        const file = join(dir, "content");
        writeFileSync(file, plan.content, { mode: 0o600 });
        return fromRun(await runCli([id, ...plan.args, "--file", file, ...tail]), id);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    } catch (error) {
      return answer({ ok: false, exitCode: ExitCode.GENERIC_ERROR, error: error instanceof Error ? error.message : String(error) }, true);
    }
  }) as never);
}
