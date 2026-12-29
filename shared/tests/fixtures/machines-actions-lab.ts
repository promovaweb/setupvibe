/**
 * Lab of the machine actions for the API and MCP tests (spec 0119, batch 2:
 * AC-003, AC-007, AC-023 to AC-026 and AC-032).
 *
 * Extends the lab of spec 0118 (`machines-service.ts`) with the answers of
 * the action scripts (package update, remote init, reboot), a fake Swarm
 * list, a fake boot id, a fake `ansible-inventory` and an Ansible project in
 * the temporary home. Every SSH request is counted in `sshRequests`; none
 * reaches the real `ssh`, the network, `~/.ssh` or `~/.setupvibe`.
 *
 * `actorExecutor` hands the actor of the operation to the command the way
 * the spawn executor of the service does (`SETUPVIBE_OPERATION_ACTOR`), so
 * the origin of each history row is the one of the real service.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { addProject } from "../../ansible/projects.ts";
import { ACTOR_ENV_VARIABLE } from "../../ansible/playbooks.ts";
import type { MachinesCommandDeps } from "../../commands/machines.ts";
import type { NodesListResult, SwarmNodeSummary } from "../../docker/nodes.ts";
import { addMachine, setMachineHostFingerprint } from "../../machines/store.ts";
import { operationActor } from "../../service/api/operations/runner.ts";
import type { Executor } from "../../service/api/runtime.ts";
import { HOST_KEY_FP } from "../machines-fakes.ts";
import { MachinesLab, PUB_KEY_LINE } from "./machines-service.ts";

/** A line of the full output of a command: it may never leave the machine (NFR-001). */
export const FULL_OUTPUT_SENTINEL = "FullOutputLineSentinelMB2";
/** A file whose first line looks like a public key but carries a secret. */
export const FAKE_KEY_SECRET = "NotAKeyButASecretMB2";

export function swarmNode(id: string, hostname: string, addr: string, role: "manager" | "worker"): SwarmNodeSummary {
  return {
    id,
    short_id: id.slice(0, 12),
    hostname,
    role,
    availability: "active",
    state: "ready",
    engine_version: "29.7.2",
    addr,
    leader: false,
    reachability: role === "manager" ? "reachable" : null,
    local: false,
    version: 1,
    labels: {},
    created_at: null,
  } as SwarmNodeSummary;
}

export class ActionsLab extends MachinesLab {
  /** Every SSH request of a command, answered or not by the fake. */
  readonly sshRequests: Array<{ argv: string[]; stdin?: string }> = [];
  /** Nodes of the Swarm of this machine; null when it cannot be read. */
  swarm: SwarmNodeSummary[] | null = null;
  readonly projectDir: string;
  readonly notAKeyPath: string;
  readonly pubWithSpace: string;

  constructor() {
    super("sv-mb2-lab-");
    this.projectDir = join(this.root, "infra");
    this.notAKeyPath = join(this.home, ".ssh", "notes.pub");
    this.pubWithSpace = join(this.home, ".ssh", "my key.pub");
    writeFileSync(this.notAKeyPath, `ssh-rsa A ${FAKE_KEY_SECRET} and more\n`, { mode: 0o644 });
    writeFileSync(this.pubWithSpace, `${PUB_KEY_LINE}\n`, { mode: 0o644 });
  }

  override deps(): MachinesCommandDeps {
    const base = super.deps();
    const inner = base.run!;
    return {
      ...base,
      localAddresses: () => ["10.255.255.1"],
      localBootId: () => "local-boot-mb2",
      listSwarmNodes: async (): Promise<NodesListResult> => {
        if (!this.swarm) throw new Error("Swarm not readable in the lab.");
        return { available: true, swarm_state: "active", reason: null, managers: [], nodes: this.swarm, summary: {} } as unknown as NodesListResult;
      },
      ansibleDeps: {
        which: (program: string) => (program === "ansible-inventory" ? "/usr/bin/ansible-inventory" : null),
        exec: async () => ({ code: 0, stdout: JSON.stringify({ _meta: { hostvars: {} }, all: { children: ["web"] }, web: { hosts: ["app-2"] } }), stderr: "" }),
      },
      run: async (req) => {
        const stdin = req.stdin ?? "";
        if (req.argv[0] === "ssh" && !req.argv.includes("-G")) this.sshRequests.push({ argv: req.argv, ...(req.stdin !== undefined ? { stdin } : {}) });
        if (req.argv[0] === "ssh" && stdin.includes("DPkg::Lock::Timeout=600 update")) {
          return { code: 0, stdout: `Reading package lists...\n${FULL_OUTPUT_SENTINEL}\n3 upgraded, 0 newly installed, 0 to remove\nSV:upgraded=3\nSV:reboot_required=yes\nSV:END\n`, stderr: "" };
        }
        if (req.argv[0] === "ssh" && stdin.includes("setupvibe_version")) {
          return { code: 0, stdout: "SV:os_id=debian\nSV:os_version=13\nSV:os_name=Debian GNU/Linux 13 (trixie)\nSV_SUDO=nopasswd\nSV:curl=yes\nSV:setupvibe_version=\nSV:END\n", stderr: "" };
        }
        if (req.argv[0] === "ssh" && stdin.includes("SV:JSON_BEGIN")) {
          return { code: 0, stdout: `${FULL_OUTPUT_SENTINEL}\nSV:JSON_BEGIN\n{"ok":true,"data":{"user":"dev"}}\nSV:JSON_END\nSV:END\n`, stderr: "" };
        }
        if (req.argv[0] === "ssh" && stdin.includes("systemctl reboot")) {
          return { code: 255, stdout: "SV:boot=remote-boot-1\n", stderr: "Connection to 203.0.113.14 closed by remote host.\n" };
        }
        return inner(req);
      },
    } as MachinesCommandDeps;
  }

  /** The machines of spec 0118 plus app-2, a trusted Debian worker without sudo password, and the Ansible project infra. */
  override seed(): void {
    super.seed();
    const d = this.deps();
    this.trustHost("203.0.113.14");
    addMachine({ name: "app-2", address: "203.0.113.14", user: "deploy", port: 22, keyPath: this.keyPrivatePath, tags: ["app"] }, d);
    setMachineHostFingerprint("app-2", HOST_KEY_FP, d);
    this.behaviors.set("203.0.113.14", { sudo: "nopasswd" });
    mkdirSync(join(this.projectDir, "inventory", "prod"), { recursive: true });
    writeFileSync(join(this.projectDir, "inventory", "prod", "hosts.yml"), "all:\n  children:\n    web:\n      hosts: {}\n", "utf8");
    addProject({ path: this.projectDir, name: "infra" }, { now: () => new Date("2026-12-29T12:00:00Z") });
  }

  /** The executor of the service over the lab, with the actor in the environment as the spawn executor sets it. */
  actorExecutor: Executor = (argv, onLine, stdin) => {
    const actor = operationActor.getStore();
    return {
      done: (async () => {
        const saved = process.env[ACTOR_ENV_VARIABLE];
        if (actor !== undefined) process.env[ACTOR_ENV_VARIABLE] = actor;
        else delete process.env[ACTOR_ENV_VARIABLE];
        try {
          const { exitCode, stdout } = await this.cli(argv, stdin);
          onLine(stdout);
          return { exitCode, stdout };
        } finally {
          if (saved === undefined) delete process.env[ACTOR_ENV_VARIABLE];
          else process.env[ACTOR_ENV_VARIABLE] = saved;
        }
      })(),
      kill: () => {},
    };
  };
}
