/**
 * `mcp` command: starts the Model Context Protocol server over stdio.
 *
 * The process then speaks JSON-RPC on stdin/stdout, so nothing else may be
 * written to stdout. Diagnostics go to stderr. The command only returns when
 * the client closes the transport.
 *
 * `--list --http` describes the catalog of the MCP over HTTP of the service
 * (spec 0032): the stdio tools plus the statistics and Docker tools, the
 * Docker ones marked with `requires: "docker"`.
 */
import { manifest } from "../../app/manifest.ts";
import { ExitCode } from "../../app/exit-codes.ts";
import { AppError } from "../../app/errors.ts";
import type { Command } from "../registry.ts";
import type { BuildServerOptions } from "../../mcp/server.ts";
import { mcpInstallCommand } from "../../../commands/mcp-install.ts";

export const mcpCommand: Command = {
  name: "mcp",
  description: "Start the MCP server (stdio) with tools, resources and prompts for agents.",
  longDescription:
    `Configure in the MCP client: { "command": "${manifest.bin}", "args": ["mcp"] }.\n` +
    `Run "${manifest.bin} mcp --list" to see the registered tools, resources and prompts.\n` +
    `No tool returns the value of a credential.`,
  options: [
    { name: "--list", description: "Instead of starting the server, list registered tools, resources and prompts and exit." },
    { name: "--http", description: "With --list, describe the MCP over HTTP of the service instead: the stdio tools plus the statistics and Docker tools (the Docker ones need the Docker access on)." },
  ],
  exitCodes: [ExitCode.USAGE, ExitCode.MCP],
  subcommands: [mcpInstallCommand],
  examples: [`${manifest.bin} mcp`, `${manifest.bin} mcp --list --json`, `${manifest.bin} mcp --list --http`, `${manifest.bin} mcp install`],
  run: async (ctx) => {
    const { describeServer, startStdioServer } = await import("../../mcp/server.ts");
    if (ctx.options.http === true && ctx.options.list !== true) {
      throw new AppError(ExitCode.USAGE, `--http only works with --list: the MCP over HTTP runs inside the service. Generate its URL with: ${manifest.bin} <edition> service mcp-url --rotate`);
    }
    if (ctx.options.list === true) {
      let extraTools: BuildServerOptions["extraTools"];
      let dockerTools: BuildServerOptions["dockerTools"];
      if (ctx.options.http === true) {
        const { registerServiceTools } = await import("../../../service/mcp-http/tools.ts");
        // Only the catalog is read: the tools are never called here.
        extraTools = (r) => registerServiceTools(r, {} as Parameters<typeof registerServiceTools>[1], { docker: true });
        dockerTools = "actions";
      }
      const d = describeServer(ctx.mcpEdition, { extraTools, dockerTools });
      return {
        data: d,
        text: () =>
          [
            `MCP server ${d.name} v${d.version}`,
            "",
            "Tools:",
            ...d.tools.map((t) => `  ${t.name}  ${t.description}${t.requires ? `  (requires ${t.requires})` : ""}`),
            "",
            "Resources:",
            ...d.resources.map((r) => `  ${r.uri}  ${r.description}`),
            "",
            "Prompts:",
            ...d.prompts.map((p) => `  ${p.name}  ${p.description}`),
          ].join("\n"),
      };
    }
    await startStdioServer(ctx.mcpEdition);
    return { data: { closed: true }, text: "" };
  },
};
