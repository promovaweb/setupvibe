/**
 * Shared fakes for the API and MCP tests of managed SSH machines (spec 0118,
 * batch 3: AC-029, AC-030, AC-032 to AC-035 and AC-042).
 *
 * Nothing reaches the network, the real `ssh`, `~/.ssh`, the real vault or
 * `~/.setupvibe`: the global `fetch` allows only `127.0.0.1` (the test
 * service), SSH commands go to a fake runner, the Tailscale API is a fake
 * client and time uses a fake clock.
 */
import type { Database } from "bun:sqlite";
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createMachinesCommand, type MachinesCommandDeps } from "../../commands/machines.ts";
import { withEdition, type EditionId } from "../../core/app/edition.ts";
import { AppError } from "../../core/app/errors.ts";
import type { ExitCode } from "../../core/app/exit-codes.ts";
import { parse } from "../../core/cli/parser.ts";
import type { Command } from "../../core/cli/registry.ts";
import { HOME_VARIABLE } from "../../core/config/paths.ts";
import type { CliRun } from "../../mcp/tools.ts";
import { addMachine, addMachineOrigin, setMachineHostFingerprint } from "../../machines/store.ts";
import type { Executor } from "../../service/api/runtime.ts";
import { apiDevice, CREDENTIAL_SECRET, FakeClock, fakeRunner, fakeTailscale, HOST_KEY_B64, HOST_KEY_FP, OTHER_KEY_B64, type FakeHome, type FakeTailscale, type SshCall, type SshHandler } from "../machines-fakes.ts";

export const PRIVATE_KEY_SENTINEL = "-----BEGIN OPENSSH PRIVATE KEY-----\nMA3_PRIVATE_KEY_SECRET_SENTINEL_0118\n-----END OPENSSH PRIVATE KEY-----\n";
export const SUDO_PASSWORD_SENTINEL = "SudoSecretSentinelMA3!";
export const SSH_PASSWORD_SENTINEL = "SshPassSentinelMA3!";
export const PUB_KEY_LINE = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIMa3TestPublicKeyBlob012345678901234567890123 ma3@test";
export const PUB_KEY_FP = "SHA256:MA3TestPublicKeyFingerprint0123456789abcdef";

/** Secret values that must never appear in any API/MCP response, DB row, log or argv. */
export const SECRETS = [
  "MA3_PRIVATE_KEY_SECRET_SENTINEL_0118",
  SUDO_PASSWORD_SENTINEL,
  SSH_PASSWORD_SENTINEL,
  CREDENTIAL_SECRET,
  "tskey-auth-k1-SECRETVALUE1",
  "tskey-auth-k2-SECRETVALUE2",
  "SECRETVALUE1",
  "SECRETVALUE2",
];

export interface MachineMockBehavior {
  sudo?: "root" | "nopasswd" | "password" | "none";
  systemId?: string;
  systemName?: string;
  codename?: string;
  tailscaleInstalled?: boolean;
  tailscaleState?: string;
  tailscaleNodeId?: string;
  tailscaleIp?: string;
  hostKeyB64?: string;
  statusRaw?: string;
}

const DEFAULT_STATUS_OUTPUT = [
  "SV:os_name=Debian GNU/Linux 13 (trixie)",
  "SV:os_id=debian",
  "SV:os_version=13",
  "SV:kernel=6.12.74+deb13+1-amd64",
  "SV:uptime=86400",
  "SV:cpu_cores=4",
  "SV:load=0.25 0.30 0.28",
  "SV:mem_total_kb=8388608",
  "SV:mem_avail_kb=4194304",
  "SV:disk_total_kb=52428800",
  "SV:disk_avail_kb=31457280",
  "SV:updates=2",
  "SV:docker_installed=1",
  "SV:docker_version=29.7.2",
  "SV:swarm=active",
  "SV:ts_installed=0",
  "SV:END",
].join("\n");

/** Full in-process lab for `machines` API and MCP tests. */
export class MachinesLab {
  readonly root: string;
  readonly home: string;
  readonly knownHosts: string;
  readonly keyPrivatePath: string;
  readonly keyPublicPath: string;
  readonly clock = new FakeClock();
  readonly tailscale: FakeTailscale = fakeTailscale();
  readonly runs: Array<{ argv: string[]; stdin?: string }> = [];
  readonly sshCalls: SshCall[] = [];
  readonly behaviors = new Map<string, MachineMockBehavior>();
  readonly fakeHome: FakeHome;
  private savedFetch = globalThis.fetch;
  private savedHome = process.env.HOME;
  private savedSvHome = process.env[HOME_VARIABLE];
  private queue: Promise<unknown> = Promise.resolve();
  private runnerOut: ReturnType<typeof fakeRunner>;

  constructor(prefix = "sv-ma3-lab-") {
    this.root = mkdtempSync(join(tmpdir(), prefix));
    this.home = join(this.root, "home");
    const sshDir = join(this.home, ".ssh");
    mkdirSync(sshDir, { recursive: true, mode: 0o700 });
    this.knownHosts = join(sshDir, "known_hosts");
    writeFileSync(this.knownHosts, "", { mode: 0o600 });

    this.keyPrivatePath = join(sshDir, "id_ed25519");
    this.keyPublicPath = join(sshDir, "id_ed25519.pub");
    writeFileSync(this.keyPrivatePath, PRIVATE_KEY_SENTINEL, { mode: 0o600 });
    writeFileSync(this.keyPublicPath, `${PUB_KEY_LINE}\n`, { mode: 0o644 });

    writeFileSync(
      join(sshDir, "config"),
      [
        "Host app-cfg",
        "  HostName 203.0.113.50",
        "  User ops",
        "  Port 2222",
        `  IdentityFile ${this.keyPrivatePath}`,
        "",
      ].join("\n"),
      { mode: 0o600 },
    );

    this.fakeHome = {
      root: this.root,
      home: this.home,
      knownHosts: this.knownHosts,
      restore: () => {},
    };

    const baseRunner = fakeRunner(this.fakeHome, {
      keyscan: (address, port) => {
        const b = this.behaviors.get(address);
        const keyB64 = b?.hostKeyB64 ?? HOST_KEY_B64;
        const target = port === 22 ? address : `[${address}]:${port}`;
        return { code: 0, stdout: `${target} ssh-ed25519 ${keyB64}\n`, stderr: "" };
      },
      ssh: (call) => this.handleSsh(call),
    });
    this.runnerOut = baseRunner;
  }

  install(svHome?: string): this {
    const localFetch = this.savedFetch;
    globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
      return url.hostname === "127.0.0.1" ? localFetch(input, init) : Promise.reject(new Error(`real network called: ${url.href}`));
    }) as unknown as typeof fetch;
    process.env.HOME = this.home;
    if (svHome) process.env[HOME_VARIABLE] = svHome;
    return this;
  }

  restore(): void {
    globalThis.fetch = this.savedFetch;
    if (this.savedHome === undefined) delete process.env.HOME;
    else process.env.HOME = this.savedHome;
    if (this.savedSvHome === undefined) delete process.env[HOME_VARIABLE];
    else process.env[HOME_VARIABLE] = this.savedSvHome;
    rmSync(this.root, { recursive: true, force: true });
  }

  trustHost(address: string, port = 22, keyB64 = HOST_KEY_B64): void {
    const target = port === 22 ? address : `[${address}]:${port}`;
    const current = readFileSync(this.knownHosts, "utf8");
    writeFileSync(this.knownHosts, `${current}${target} ssh-ed25519 ${keyB64}\n`, { mode: 0o600 });
    chmodSync(this.knownHosts, 0o600);
  }

  deps(): MachinesCommandDeps {
    return {
      home: this.home,
      clock: this.clock,
      now: this.clock.now,
      openTailscale: () => ({
        client: this.tailscale.client,
        meta: { kind: "api-token", tailnet: "tail1234.ts.net", tailnetKnown: true, savedAt: "2026-12-29T10:00:00Z", checkedAt: "2026-12-29T10:00:00Z", scopes: [] },
      }),
      run: async (req) => {
        const [cmd] = req.argv;
        if (cmd === "ssh-keygen" && req.argv.includes("-l")) {
          return { code: 0, stdout: `256 ${PUB_KEY_FP} ma3@test (ED25519)\n`, stderr: "" };
        }
        if (cmd === "ssh-keygen" && req.argv.includes("-y")) {
          return { code: 0, stdout: `${PUB_KEY_LINE}\n`, stderr: "" };
        }
        if (cmd === "ssh-add") {
          return { code: 0, stdout: `256 ${PUB_KEY_FP} ma3@test (ED25519)\n`, stderr: "" };
        }
        if (cmd === "ssh" && req.argv.includes("-G")) {
          return {
            code: 0,
            stdout: [
              "hostname 203.0.113.50",
              "user ops",
              "port 2222",
              `identityfile ${this.keyPrivatePath}`,
            ].join("\n"),
            stderr: "",
          };
        }
        const res = await this.runnerOut.run(req);
        if (this.runnerOut.sshCalls.length > this.sshCalls.length) {
          this.sshCalls.push(this.runnerOut.sshCalls.at(-1)!);
        }
        return res;
      },
    };
  }

  private handleSsh: SshHandler = (call) => {
    const b = this.behaviors.get(call.address) ?? {};
    const stdin = call.req.stdin ?? "";

    // Changed host key check
    if (b.hostKeyB64 && b.hostKeyB64 !== HOST_KEY_B64) {
      return {
        code: 255,
        stdout: "",
        stderr: `@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\n@    WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!     @\n@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\nHost key verification failed.\n`,
      };
    }

    // Install probe (OS + sudo + tailscale)
    if (stdin.includes("sv os_codename") || stdin.includes("SV_SUDO=")) {
      const sudo = b.sudo ?? "nopasswd";
      const osId = b.systemId ?? "debian";
      const osName = b.systemName ?? "Debian GNU/Linux 13 (trixie)";
      const codename = b.codename ?? "trixie";
      const lines = [
        `SV:os_id=${osId}`,
        `SV:os_name=${osName}`,
        `SV:os_codename=${codename}`,
        `SV:hostname=${call.address}`,
        `SV_SUDO=${sudo}`,
        `SV:ts_installed=${b.tailscaleInstalled ? "yes" : "no"}`,
      ];
      if (b.tailscaleInstalled) {
        lines.push("SV:ts_version=1.104.6", "SV:ts_file_form=yes");
      }
      if (b.tailscaleInstalled && b.tailscaleState) {
        lines.push(
          "SV:TS_BEGIN",
          JSON.stringify({ BackendState: b.tailscaleState, Self: { ID: b.tailscaleNodeId ?? "n-node-1", TailscaleIPs: [b.tailscaleIp ?? "100.64.0.10"] } }),
          "SV:TS_END",
        );
      }
      lines.push("SV:END");
      return { code: 0, stdout: `${lines.join("\n")}\n`, stderr: "" };
    }

    // Elevated prefs check
    if (stdin.includes("SV:SUDO_OK")) {
      return { code: 0, stdout: "SV:SUDO_OK\nSV:END\n", stderr: "" };
    }

    // Tailscale status verification script
    if (stdin.includes("SV:TS_STATUS")) {
      const nodeId = b.tailscaleNodeId ?? `n-${call.address.replace(/[^a-z0-9]/gi, "")}`;
      const ip = b.tailscaleIp ?? "100.64.0.42";
      const tsJson = JSON.stringify({ BackendState: "Running", Self: { ID: nodeId, TailscaleIPs: [ip] } });
      return { code: 0, stdout: `SV:TS_STATUS\nSV:TS_BEGIN\n${tsJson}\nSV:TS_END\nSV:END\n`, stderr: "" };
    }

    // Tailscale install script
    if (stdin.includes("SV:phase=up")) {
      const nodeId = b.tailscaleNodeId ?? `n-${call.address.replace(/[^a-z0-9]/gi, "")}`;
      const ip = b.tailscaleIp ?? "100.64.0.42";
      if (!this.tailscale.devices.some((d) => d.nodeId === nodeId)) {
        this.tailscale.devices.push(apiDevice(nodeId, "web-1", ip));
      }
      const tsJson = JSON.stringify({ BackendState: "Running", Self: { ID: nodeId, TailscaleIPs: [ip] } });
      return {
        code: 0,
        stdout: `SV:phase=packages\nSV:phase=daemon\nSV:phase=up\nSV:up_rc=0\nSV:TS_BEGIN\n${tsJson}\nSV:TS_END\nSV:END\n`,
        stderr: "",
      };
    }

    // Status script
    if (stdin.includes("sv os_name") || stdin.includes("sv uptime")) {
      return { code: 0, stdout: `${b.statusRaw ?? DEFAULT_STATUS_OUTPUT}\n`, stderr: "" };
    }

    // Key install / verification
    if (call.remote.includes("true")) {
      return { code: 0, stdout: "", stderr: `debug1: Server accepts key: ${this.keyPrivatePath} ED25519 ${PUB_KEY_FP}\n` };
    }

    return { code: 0, stdout: "installed\n", stderr: "" };
  };

  /** Seeds sample machines into the current service DB for API/MCP tests. */
  seed(): void {
    const d = this.deps();
    this.trustHost("203.0.113.10");
    this.trustHost("203.0.113.11");
    this.trustHost("203.0.113.13", 22, OTHER_KEY_B64);

    addMachine({ name: "web-1", address: "203.0.113.10", user: "deploy", port: 22, keyPath: this.keyPrivatePath, tags: ["prod", "web"] }, d);
    setMachineHostFingerprint("web-1", HOST_KEY_FP, d);
    addMachineOrigin("web-1", "swarm", "node-swarm-01", d);
    addMachineOrigin("web-1", "ansible", "infra/prod/web-1", d);
    addMachineOrigin("web-1", "proxmox", "lab/pve1/101", d);
    addMachineOrigin("web-1", "tailscale", "nWEB1TS", d);
    this.behaviors.set("203.0.113.10", { sudo: "nopasswd", tailscaleNodeId: "nWEB1TS", tailscaleIp: "100.64.0.10" });

    addMachine({ name: "web-sudo", address: "203.0.113.11", user: "deploy", port: 22, keyPath: this.keyPrivatePath, tags: ["prod"] }, d);
    setMachineHostFingerprint("web-sudo", HOST_KEY_FP, d);
    this.behaviors.set("203.0.113.11", { sudo: "password" });

    addMachine({ name: "web-untrusted", address: "203.0.113.12", user: "deploy", port: 22, keyPath: this.keyPrivatePath, tags: ["staging"] }, d);
    this.behaviors.set("203.0.113.12", { sudo: "nopasswd" });

    addMachine({ name: "web-changed", address: "203.0.113.13", user: "deploy", port: 22, keyPath: this.keyPrivatePath, tags: ["staging"] }, d);
    setMachineHostFingerprint("web-changed", HOST_KEY_FP, d);
    this.behaviors.set("203.0.113.13", { sudo: "nopasswd", hostKeyB64: HOST_KEY_B64 });
  }

  /** Runs `[edition, "machines", ...]` in-process with the fake dependencies. */
  cli(argv: string[], stdin?: string): Promise<{ exitCode: number; stdout: string; envelope: CliRun["envelope"] }> {
    this.runs.push({ argv, ...(stdin !== undefined ? { stdin } : {}) });
    const run = async () => {
      const cmdRoot: Command = { name: "setupvibe", description: "test", subcommands: [createMachinesCommand(this.deps())] };
      try {
        const res = (await withEdition(argv[0] as EditionId, async () => {
          const { command, args, options, path } = parse(cmdRoot, argv.slice(1));
          return command.run!({ args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false } as never);
        })) as { code?: number; data?: unknown; text?: unknown };
        const code = res.code ?? 0;
        const envelope = code
          ? { ok: false, error: new AppError(code as ExitCode, String(typeof res.text === "function" ? res.text() : res.text ?? "failed")).toJSON(), ...(res.data !== undefined ? { data: res.data } : {}) }
          : { ok: true, data: res.data };
        const plain = JSON.parse(JSON.stringify(envelope));
        return { exitCode: code, stdout: JSON.stringify(plain), envelope: plain };
      } catch (e) {
        if (!(e instanceof AppError)) throw e;
        const plain = JSON.parse(JSON.stringify({ ok: false, error: e.toJSON() }));
        return { exitCode: e.code as number, stdout: JSON.stringify(plain), envelope: plain };
      }
    };
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }

  /** Service executor over `cli`. */
  executor: Executor = (argv, onLine, stdin) => ({
    done: this.cli(argv, stdin).then(({ exitCode, stdout }) => {
      onLine(stdout);
      return { exitCode, stdout };
    }),
    kill: () => {},
  });

  /** MCP stdio CLI runner over `cli`. */
  runCli = async (args: string[]): Promise<CliRun> => {
    const { exitCode, envelope } = await this.cli([...args, "--json"]);
    return { exitCode, envelope };
  };
}

/** Collects everything stored in the service home, DB and log (skipping sockets). */
export function everythingStored(home: string, db?: Database, log = ""): string {
  const rows = db
    ? (db.query("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>).map(({ name }) =>
        JSON.stringify(db.query(`SELECT * FROM "${name}"`).all()),
      )
    : [];
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (!/\.(sock)$/.test(entry)) files.push(readFileSync(full, "latin1"));
    }
  };
  walk(home);
  return [...rows, log, ...files].join("\n");
}

/** First secret found in a text, or undefined. */
export function leaked(text: string): string | undefined {
  return SECRETS.find((secret) => text.includes(secret));
}
