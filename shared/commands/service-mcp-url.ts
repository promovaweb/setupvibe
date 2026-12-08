/**
 * `service mcp-url` (spec 0032, FR-008): the URL of the MCP over HTTP.
 *
 * Without options it shows the state: on or off, the first 8 characters of
 * the hash, when it was generated and when it was last used. `--rotate`
 * generates a URL (replacing the previous one, which stops working on the
 * next request) and prints it this one time; `--revoke` deletes it and
 * turns the MCP over HTTP off. The digest is never printed and the hash
 * only appears in the output of `--rotate`.
 *
 * It opens service.db by itself, so it works with the service running
 * (WAL). Run it as the user that runs the service (root on the Server
 * edition): 7 when service.db cannot be written, 2 for `--rotate` with
 * `--revoke`, 3 for a schema newer than the binary.
 */
import { accessSync, constants, existsSync } from "node:fs";
import { dirname } from "node:path";
import type { Database } from "bun:sqlite";
import { manifest } from "../core/app/manifest.ts";
import { currentEditionId } from "../core/app/edition.ts";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { blocks, color, section, table } from "../core/cli/format.ts";
import type { Command } from "../core/cli/registry.ts";
import { openServiceDb, serviceDbPath } from "../service/db.ts";
import { effectiveServiceAddress } from "../service/server.ts";
import { mcpUrlStatus, revokeMcpUrl, rotateMcpUrl, type McpUrlStatus } from "../service/mcp-http/token.ts";

function permissionDenied(path: string): AppError {
  return new AppError(ExitCode.PERMISSION, `Cannot write ${path}. Run this command as the user that runs the service (root on the Server edition).`, { path });
}

/** Opens service.db for writing, turning access errors into PERMISSION. */
function openWritable(path: string): Database {
  try {
    if (existsSync(path)) accessSync(path, constants.R_OK | constants.W_OK);
    accessSync(existsSync(path) ? dirname(path) : dirname(dirname(path)), constants.W_OK);
  } catch {
    throw permissionDenied(path);
  }
  try {
    return openServiceDb({ path });
  } catch (error) {
    if (error instanceof AppError) throw error;
    const code = (error as { code?: string }).code ?? "";
    if (/SQLITE_READONLY|SQLITE_CANTOPEN|SQLITE_PERM|EACCES/.test(code)) throw permissionDenied(path);
    throw error;
  }
}

/** Address the URL starts with, on the address in use (spec 0043): the Panel in the tailnet (spec 0054), a Tailscale interface, then the first useful one, then the host. */
async function baseUrl(): Promise<string> {
  // Imported here: service.ts lists this command among its subcommands.
  const { serviceDeps, serviceUrls, withPanelUrl } = await import("./service.ts");
  const { address } = effectiveServiceAddress();
  // The Panel in the tailnet first when Tailscale Serve publishes it (spec 0054).
  const urls = await withPanelUrl(serviceUrls(address, serviceDeps.interfaces()));
  const chosen = urls.find((u) => u.tailscale) ?? urls[0];
  if (chosen) return chosen.url;
  const host = address.host === "0.0.0.0" || address.host === "::" ? "127.0.0.1" : address.host.includes(":") ? `[${address.host}]` : address.host;
  return `http://${host}:${address.port}`;
}

function statusRows(status: McpUrlStatus): Array<[string, string]> {
  return [
    ["MCP over HTTP", status.enabled ? color.ok("on") : "off"],
    ["Prefix", status.prefix ?? "-"],
    ["Generated", status.created_at ?? "-"],
    ["Last used", status.last_used_at ?? "never"],
  ];
}

export const mcpUrlCommand: Command = {
  name: "mcp-url",
  description: "Show, generate (--rotate) or revoke (--revoke) the URL of the MCP over HTTP; the hash appears only when generated.",
  longDescription:
    "The MCP over HTTP answers POST /mcp/<hash> on the service port with the same tools as the MCP over stdio, plus statistics and, with the Docker access on, Docker. The hash in the URL is the only credential: 32 random bytes, stored only as a SHA-256 digest. --rotate prints the new URL once and the old one stops working at once; --revoke turns the MCP over HTTP off. Run it as the user that runs the service (root on the Server edition).",
  options: [
    { name: "--rotate", description: "Generate a new URL and print it once; the previous URL stops working." },
    { name: "--revoke", description: "Delete the URL; every /mcp/ address answers 404 until a new one is generated." },
  ],
  exitCodes: [ExitCode.USAGE, ExitCode.CONFIG, ExitCode.PERMISSION],
  examples: [
    `${manifest.bin} server service mcp-url`,
    `${manifest.bin} server service mcp-url --rotate`,
    `${manifest.bin} linux service mcp-url --revoke --json`,
  ],
  run: async (ctx) => {
    const rotate = ctx.options.rotate === true;
    const revoke = ctx.options.revoke === true;
    if (rotate && revoke) throw new AppError(ExitCode.USAGE, "Use --rotate or --revoke, not both.");
    const id = currentEditionId();
    const path = serviceDbPath();
    if (!rotate && !revoke && !existsSync(path)) {
      const status: McpUrlStatus = { enabled: false, prefix: null, created_at: null, last_used_at: null };
      return { data: status, text: () => blocks(section("MCP over HTTP"), table(statusRows(status))) };
    }
    const db = openWritable(path);
    try {
      if (rotate) {
        const generated = rotateMcpUrl(await baseUrl(), db);
        return {
          data: generated,
          text: () =>
            blocks(
              section("MCP over HTTP"),
              generated.url,
              color.dim("This URL is shown only now and gives control of this machine: keep it like a password. Configure it in the MCP client as an HTTP server."),
              color.dim(`Revoke it with: ${manifest.bin} ${id} service mcp-url --revoke`),
            ),
        };
      }
      if (revoke) {
        const { revoked } = revokeMcpUrl(db);
        const status = mcpUrlStatus(db);
        return { data: { ...status, revoked }, text: revoked ? "✓ MCP URL revoked; the MCP over HTTP is off." : "No MCP URL to revoke; the MCP over HTTP was already off." };
      }
      const status = mcpUrlStatus(db);
      return {
        data: status,
        text: () => blocks(section("MCP over HTTP"), table(statusRows(status)), status.enabled ? "" : color.dim(`Generate a URL with: ${manifest.bin} ${id} service mcp-url --rotate`)),
      };
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (typeof code === "string" && /SQLITE_READONLY|SQLITE_PERM/.test(code)) throw permissionDenied(path);
      throw error;
    } finally {
      db.close();
    }
  },
};
