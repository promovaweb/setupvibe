import "../../main.ts";
import { expect, test } from "bun:test";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir, userInfo } from "node:os";
import { join } from "node:path";
import { withEdition } from "../core/app/edition.ts";
import { remoteInitCommand } from "../commands/remote-init.ts";
import { remoteTailscaleCommand } from "../commands/remote-tailscale.ts";
import { detectSystem } from "../system/detect.ts";
import type { Command, Context, Options } from "../core/cli/registry.ts";

function invoke(command: Command, options: Options = {}) {
  const ctx: Context = { path: [command.name], args: [], json: true, interactive: false, stdout() {}, stderr() {}, options };
  return withEdition("remote", async () => command.run!(ctx));
}

// SPECSFY: SPEC-0017 AC-011 US-004 FR-004
test.skipIf(process.platform === "win32")("Serve confirma o estado observado e preserva rotas em conflito", async () => {
  const dir = mkdtempSync(join(tmpdir(), "sv-serve-"));
  const previous = process.env.PATH;
  const write = (file: string, value: unknown) => writeFileSync(join(dir, file), JSON.stringify(value));
  const server = "dev.example.test:443";
  const config = { Web: { [server]: { Handlers: { "/app": { Proxy: "http://127.0.0.1:3000" } } } } };
  const state = (status: string) => write("status", { BackendState: status, Self: { DNSName: "dev.example.test." } });
  const command = (name: string) => remoteTailscaleCommand.subcommands!.find(c => c.name === name)!;
  const serve = (name: string) => command("serve").subcommands!.find(c => c.name === name)!;
  try {
    process.env.PATH = dir;
    expect((await invoke(command("status"))).code).toBe(6);
    expect((await invoke(command("netcheck"))).code).toBe(5);
    // Leitura e escrita seguem o protocolo do cliente local, sem rede ou sudo.
    writeFileSync(join(dir, "tailscale"), `#!/bin/sh
cd "$(dirname "$0")" || exit 1
case "$1 $2" in
  "status --json") cat status ;;
  "serve status") cat config ;;
  "serve --bg") test ! -f refuse || exit 1; cp after config ;;
  "debug derp-map") echo '{}' ;;
  "netcheck --format=json") echo '{"UDP":true,"IPv4":true}' ;;
  *) exit 1 ;;
esac
`, { mode: 0o755 });
    process.env.PATH = dir + ":" + previous;
    write("config", {});
    state("NeedsLogin");
    expect((await invoke(command("status"))).data).toMatchObject({ installed: true, state: "NeedsLogin" });
    expect((await invoke(command("login"))).data).toMatchObject({ state: "NeedsLogin" });
    state("NeedsMachineAuth");
    expect((await invoke(command("login"))).data).toMatchObject({ state: "NeedsMachineAuth" });
    expect((await invoke(command("netcheck"))).data).toBeTruthy();
    expect((await invoke(serve("list"))).data).toMatchObject({ routes: [] });
    const options = { path: "/app", port: "3000" };
    await expect(invoke(serve("add"), options)).rejects.toThrow("Conecte");
    await expect(invoke(serve("add"))).rejects.toThrow("--port");
    await expect(invoke(serve("remove"))).rejects.toThrow("--path");
    expect((await invoke(serve("add"), { ...options, http: true, "dry-run": true })).data).toMatchObject({ argv: expect.arrayContaining(["--http=80"]) });
    state("Running");
    write("after", config);
    expect((await invoke(serve("add"), options)).data).toMatchObject({ url: "https://dev.example.test/app", enabled: true });
    expect((await invoke(serve("add"), options)).data).toMatchObject({ enabled: true });
    await expect(invoke(serve("add"), { ...options, port: "3001" })).rejects.toThrow("outro destino");
    await expect(invoke(serve("remove"), options)).rejects.toThrow("diverge");
    write("after", {});
    expect((await invoke(serve("remove"), options)).data).toMatchObject({ enabled: false });
    write("config", { AllowFunnel: { [server]: true } });
    await expect(invoke(serve("add"), options)).rejects.toThrow("Funnel");
    write("config", {});
    write("refuse", true);
    await expect(invoke(serve("add"), options)).rejects.toThrow("recusou");
  } finally {
    if (previous === undefined) delete process.env.PATH; else process.env.PATH = previous;
    rmSync(dir, { recursive: true, force: true });
  }
});

test.skipIf(process.platform !== "linux")("prévia Remote por arquivo valida respostas e não cria a conta", async () => {
  const system = detectSystem(["debian", "ubuntu", "wsl"]);
  if (system.unsupportedReason || !system.headless) return;
  const dir = mkdtempSync(join(tmpdir(), "sv-remote-answers-"));
  const config = join(dir, "answers.json");
  try {
    await expect(invoke(remoteInitCommand, { config, "dry-run": true })).rejects.toThrow("answers");
    writeFileSync(config, JSON.stringify({ password: "exemplo" }));
    await expect(invoke(remoteInitCommand, { config, "dry-run": true })).rejects.toThrow("answers");
    const login = process.getuid?.() === 0 ? "svqapreview" : userInfo().username;
    writeFileSync(config, JSON.stringify({ user: login }));
    expect((await invoke(remoteInitCommand, { config, "dry-run": true })).data).toMatchObject({ dryRun: true, user: login, packages: { toInstall: expect.any(Array) } });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
