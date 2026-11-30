import { expect, test } from "bun:test";
import { realRunner, type Cmd, type Runner } from "../exec/runner.ts";
import { clientPath } from "../tailscale/client.ts";
import { collect, runNetcheck } from "../tailscale/status.ts";

const app = "/Applications/Tailscale.app";
const binary = app + "/Contents/MacOS/Tailscale";

test("TUI consulta o bundle aberto em modo CLI para status, Serve, mapa e netcheck", async () => {
  const calls: Cmd[] = [];
  let open = false;
  let exitCode = 0;
  const runner: Runner = { dryRun: false, async exec(cmd) {
    calls.push(cmd);
    if (cmd.argv[0] === "/usr/bin/lsappinfo") {
      expect(cmd.argv).toEqual(["/usr/bin/lsappinfo", "find", "bundlepath=" + app]);
      return { code: 0, stdout: open ? "ASN:0x0-0xabcdef:" : "", stderr: "" };
    }
    const replies: Record<string, string> = {
      "status --json": '{"BackendState":"Running"}',
      "serve status --json": '{}',
      "debug derp-map": '{"Regions":{"1":{"RegionID":1,"RegionName":"Teste","RegionCode":"tst"}}}',
      "netcheck --format=json": '{"UDP":true,"PreferredDERP":1}',
    };
    return { code: exitCode, stdout: replies[cmd.argv.slice(1).join(" ")]!, stderr: "" };
  } };
  const client = { path: binary, runner };
  expect(await collect(client)).toMatchObject({ installed: true, state: "", error: expect.stringContaining("sessão") });
  expect(await runNetcheck(client)).toBeUndefined();
  expect(calls.splice(0).map(c => c.argv[0])).toEqual(["/usr/bin/lsappinfo", "/usr/bin/lsappinfo"]);

  open = true;
  expect((await collect(client)).state).toBe("Running");
  expect(await runNetcheck(client)).toMatchObject({ udp: true, preferred: "Teste (tst)" });
  const queries = calls.filter(c => c.argv[0] !== "/usr/bin/lsappinfo");
  expect(queries.map(c => c.argv)).toEqual([
    [binary, "status", "--json"], [binary, "serve", "status", "--json"],
    [binary, "debug", "derp-map"], [binary, "netcheck", "--format=json"],
  ]);
  expect(queries.map(c => c.env)).toEqual(queries.map(() => ({ TAILSCALE_BE_CLI: "1" })));
  expect(queries.map(c => c.timeoutMs)).toEqual([5000, 5000, 5000, 20_000]);

  exitCode = 124;
  expect(await collect(client)).toMatchObject({ state: "", error: expect.any(String) });
  expect(await runNetcheck(client)).toBeUndefined();
});

test("resolução macOS prefere o bundle ao launcher e preserva o CLI independente", () => {
  expect(clientPath(name => name === binary ? binary : "/usr/local/bin/tailscale", true)).toBe(binary);
  const cli = "/opt/homebrew/Cellar/tailscale/1.0/bin/tailscale";
  expect(clientPath(name => name === "tailscale" ? cli : null, true)).toBe(cli);
  expect(clientPath(() => null, true)).toBeNull();
});

test.skipIf(process.platform === "win32")("runner preserva código e saída do pai com pipes herdados por um filho vivo", async () => {
  const started = Date.now();
  const result = await realRunner().exec({
    argv: ["/bin/sh", "-c", "sleep 3 & echo $!; echo saida; echo erro >&2; exit 7"], timeoutMs: 2000,
  });
  const [pid, output] = result.stdout.trim().split("\n");
  expect(result.code).toBe(7);
  expect(output).toBe("saida");
  expect(result.stderr.trim()).toBe("erro");
  expect(Date.now() - started).toBeLessThan(1800);
  expect(() => process.kill(Number(pid), 0)).not.toThrow();
});

test.skipIf(process.platform === "win32")("runner respeita o prazo de um comando que ignora SIGTERM", async () => {
  const started = Date.now();
  const result = await realRunner().exec({
    argv: ["/bin/sh", "-c", "trap '' TERM; echo iniciou; sleep 3; exit 0"], timeoutMs: 400,
  });
  expect(result.code).toBe(124);
  expect(result.stdout.trim()).toBe("iniciou");
  expect(result.stderr).toContain("400 ms");
  expect(Date.now() - started).toBeLessThan(2000);
});
