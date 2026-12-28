/** The service with the MCP over HTTP, whose commands run in this process with the machine of the lab (spec 0109). */
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { HOME_VARIABLE } from "../../../core/config/paths";
import { openServiceLog } from "../../../service/log";
import { rotateMcpUrl } from "../../../service/mcp-http/token";
import { Router } from "../../../service/router";
import { startService, type ServiceOptions } from "../../../service/server";
import { FakeLive, freePort } from "../service-api";
import { Lab } from "./harness";

/** Starts the service in a folder of its own, with a lab over the same folder. */
export async function startAnsibleMcp() {
  const saved = process.env[HOME_VARIABLE];
  const home = mkdtempSync(join(tmpdir(), "sv-ansible-mcp-"));
  const lab = new Lab(home);
  const log = openServiceLog({ stdout: false });
  const handle = await startService({
    host: "127.0.0.1", port: freePort(), router: new Router(), handleSignals: false, collector: false, log,
    auth: { announce: () => {}, passwordParams: { memoryCost: 1024, timeCost: 1 } },
    api: { edition: "linux", live: new FakeLive(), executor: lab.executor, dockerSocket: join(home, "docker.sock"), dockerEnabled: () => false },
    mcp: {},
  } as ServiceOptions);
  return {
    lab,
    db: handle.db,
    log: () => readFileSync(log.path, "utf8"),
    async client(): Promise<Client> {
      const client = new Client({ name: "sv-test", version: "1.0.0" });
      await client.connect(new StreamableHTTPClientTransport(new URL(rotateMcpUrl(handle.url, handle.db).url)));
      return client;
    },
    async stop(): Promise<void> {
      await handle.stop();
      lab.close();
      rmSync(home, { recursive: true, force: true });
      if (saved === undefined) delete process.env[HOME_VARIABLE];
      else process.env[HOME_VARIABLE] = saved;
    },
  };
}
