/**
 * Embedded MCP server.
 *
 * Builds an `McpServer` with the tools, resources and prompts from `tools/`,
 * `resources/` and `prompts.ts`, and connects it to the stdio transport. The
 * same assembly feeds `mcp --list`, which describes what is registered
 * without opening the transport. To add a tool, create `tools/<name>.ts`
 * following the stub in `template/tool/` and register it in `registerAll`.
 *
 * `buildServer` takes options for the MCP over HTTP of the service (spec
 * 0032): `runCli` replaces the subprocess that the command tools run
 * (`registerSetupVibeTools` and the edition operations), `extraTools`
 * registers more tools after the stdio ones, and `wrapTool` runs every tool
 * call inside a wrapper (log and progress). Without options it builds the
 * stdio server exactly as before.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { EditionId } from "../app/edition.ts";
import { manifest } from "../app/manifest.ts";
import { error } from "../app/errors.ts";
import { registerBaseTools } from "./tools/base.ts";
import { registerConfigTools } from "./tools/config.ts";
import { registerResources } from "./resources/base.ts";
import { registerPrompts } from "./prompts.ts";
import { registerSetupVibeTools, type CliRun, type DockerToolMode } from "../../mcp/tools.ts";

/** Metadata collected during registration, for `mcp --list`. */
export interface Catalog {
  name: string;
  version: string;
  /** `requires` names what a tool needs beyond the server (the MCP over HTTP lists the Docker tools with "docker"). */
  tools: Array<{ name: string; description: string; requires?: string }>;
  resources: Array<{ uri: string; name: string; description: string }>;
  prompts: Array<{ name: string; description: string }>;
}

/** Registrar that accumulates metadata while registering on the server. */
export interface Registrar {
  server: McpServer;
  catalog: Catalog;
  defaultEdition?: EditionId;
}

/** Wrapper of one tool call: `run` calls the tool; `extra` is what the SDK handed the callback. */
export type ToolWrapper = (name: string, run: () => Promise<unknown>, extra: unknown) => Promise<unknown>;

/** Options of `buildServer`; none of them is used by the stdio server. */
export interface BuildServerOptions {
  defaultEdition?: EditionId;
  /** Runs the CLI for the command tools; the `--json` subprocess by default. */
  runCli?: (args: string[]) => Promise<CliRun>;
  /** Registers more tools after the stdio ones. */
  extraTools?: (registrar: Registrar) => void;
  /** Wraps every tool call. */
  wrapTool?: ToolWrapper;
  /** Docker tools of the stdio catalog to register (spec 0087). */
  dockerTools?: DockerToolMode;
}

/** Builds the MCP server with its tools, resources and prompts. */
export function buildServer(options: BuildServerOptions = {}): Registrar {
  const { defaultEdition, runCli, extraTools, wrapTool, dockerTools } = options;
  const server = new McpServer(
    { name: manifest.bin, version: manifest.version },
    {
      instructions:
        `${manifest.title}: ${manifest.description} ` +
        `Use the "skill" tool or the ${manifest.bin}://skill/cli resource to read the full documentation before calling other tools. ` +
        `No tool returns credential values.`,
    },
  );
  const catalog: Catalog = { name: manifest.bin, version: manifest.version, tools: [], resources: [], prompts: [] };
  if (wrapTool) {
    // Every callback gets its arguments and, last, the extra of the SDK.
    const register = server.registerTool.bind(server) as (...args: unknown[]) => unknown;
    (server as { registerTool: unknown }).registerTool = (name: string, config: unknown, callback: (...args: unknown[]) => unknown) =>
      register(name, config, (...args: unknown[]) => wrapTool(name, async () => callback(...args), args.at(-1)));
  }
  const registrar: Registrar = { server, catalog, defaultEdition };
  registerAll(registrar, runCli, dockerTools);
  extraTools?.(registrar);
  return registrar;
}

function registerAll(r: Registrar, runCli?: (args: string[]) => Promise<CliRun>, dockerTools?: DockerToolMode): void {
  registerBaseTools(r);
  registerConfigTools(r);
  // undefined keeps the default subprocess runner.
  registerSetupVibeTools(r, runCli, { docker: dockerTools });
  registerResources(r);
  registerPrompts(r);
}

/**
 * Describes the server without opening a transport. `extraTools` adds the
 * tools of another catalog (`mcp --list --http`).
 */
export function describeServer(defaultEdition?: EditionId, options: Pick<BuildServerOptions, "extraTools" | "dockerTools"> = {}): Catalog {
  return buildServer({ defaultEdition, extraTools: options.extraTools, dockerTools: options.dockerTools }).catalog;
}

/** Starts the server on stdio and waits for the transport to close. */
export async function startStdioServer(defaultEdition?: EditionId): Promise<void> {
  const { server } = buildServer({ defaultEdition });
  const transport = new StdioServerTransport();
  try {
    await server.connect(transport);
  } catch (e) {
    throw error.mcp(`Failed to start the MCP server: ${e instanceof Error ? e.message : String(e)}`);
  }
  process.stderr.write(`${manifest.bin} mcp: stdio server running (pid ${process.pid})\n`);
  await new Promise<void>((resolve) => {
    transport.onclose = () => resolve();
    process.stdin.on("end", () => resolve());
  });
}
