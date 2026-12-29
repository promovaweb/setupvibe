/**
 * Runs of the operations of the API (spec 0031, FR-007).
 *
 * A run is the SetupVibe binary itself, started without a shell with an argv
 * built from the catalog (`setupvibe <edition> <command> ... --json`), stdin
 * closed and stdout read line by line: each NDJSON event becomes an
 * operation event, and the last JSON envelope becomes the result. Only one
 * operation runs at a time, and none starts while a terminal run holds
 * `run.lock` (409 `locked` with `details.running`). Cancelling sends SIGINT,
 * the same as Ctrl+C in the terminal; the command ends with exit 130.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { closeSync, writeSync } from "node:fs";
import { ACTOR_ENV_VARIABLE } from "../../../ansible/playbooks.ts";
import { selfArgv } from "../../../commands/auto.ts";
import { SUDO_FD_ENV } from "../../../exec/sudo-secret.ts";
import { isEnvelope as isFinalEnvelope, lastEnvelope as finalEnvelope } from "../../../core/cli/envelope.ts";
import type { ExecHandle, Executor } from "../runtime.ts";

/** Actor of the operation currently being spawned by the service (spec 0110). */
export const operationActor = new AsyncLocalStorage<string>();

/**
 * Executor that spawns `base` (the binary itself by default) with the argv.
 * `stdin`, when given, is written to the process and closed: the password
 * of `user create --password-stdin` (FR-011) travels only this way, in
 * memory. `sudoSecret` (spec 0036) goes on a pipe of its own, fd 3 of the
 * child, announced by `SETUPVIBE_SUDO_FD=3` (the number only): written once
 * and closed here, read once and closed by the child. It never touches argv,
 * the environment or a file, and both secrets fit in the same operation.
 */
export function createSpawnExecutor(base: () => string[] = () => selfArgv()): Executor {
  return (argv, onLine, stdin, sudoSecret) => {
    const input = stdin === undefined ? "ignore" : new TextEncoder().encode(stdin);
    const actor = operationActor.getStore();
    const env: Record<string, string | undefined> = { ...process.env, NO_COLOR: "1" };
    delete env[SUDO_FD_ENV];
    if (actor !== undefined) env[ACTOR_ENV_VARIABLE] = actor;
    else delete env[ACTOR_ENV_VARIABLE];
    if (sudoSecret !== undefined) env[SUDO_FD_ENV] = "3";
    const child = sudoSecret === undefined
      ? Bun.spawn([...base(), ...argv], { stdin: input, stdout: "pipe", stderr: "ignore", env })
      : Bun.spawn([...base(), ...argv], { stdio: [input, "pipe", "ignore", "pipe"], env });
    if (sudoSecret !== undefined) {
      const fd = (child as unknown as { stdio: unknown[] }).stdio[3];
      if (typeof fd === "number") {
        try {
          writeSync(fd, `${sudoSecret}\n`);
        } catch {
          // The child already ended: it runs without the password and stops with 13.
        } finally {
          closeSync(fd);
        }
      }
    }
    let stdout = "";
    const read = (async () => {
      const decoder = new TextDecoder();
      let pending = "";
      for await (const chunk of child.stdout) {
        const text = decoder.decode(chunk, { stream: true });
        stdout += text;
        pending += text;
        let at: number;
        while ((at = pending.indexOf("\n")) >= 0) {
          const line = pending.slice(0, at).trim();
          pending = pending.slice(at + 1);
          if (line) onLine(line);
        }
      }
      if (pending.trim()) onLine(pending.trim());
    })();
    return {
      done: Promise.all([child.exited, read]).then(([exitCode]) => ({ exitCode, stdout })),
      kill: (signal) => child.kill(signal),
    };
  };
}

/** Default executor: spawns the binary itself. */
export const spawnExecutor: Executor = createSpawnExecutor();

/** Parses one stdout line; undefined when it is not JSON. */
export function parseLine(line: string): Record<string, unknown> | undefined {
  try {
    const value = JSON.parse(line);
    return value && typeof value === "object" && !Array.isArray(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

/** Is this parsed line the final envelope (`{ ok, ... }`) rather than an event? */
export function isEnvelope(value: Record<string, unknown>): boolean {
  return isFinalEnvelope(value);
}

/**
 * The last envelope in a stdout text: the shared reader of
 * `core/cli/envelope.ts`, which accepts the indented envelope the CLI prints.
 */
export function lastEnvelope(stdout: string): Record<string, unknown> | undefined {
  return finalEnvelope(stdout);
}

/** The one running operation of the service. */
export class RunSlot {
  private current?: { id: string; command: string; handle: ExecHandle; done: Promise<unknown> };

  running(): { id: string; command: string } | undefined {
    return this.current ? { id: this.current.id, command: this.current.command } : undefined;
  }

  take(id: string, command: string, handle: ExecHandle, done: Promise<unknown>): void {
    this.current = { id, command, handle, done };
    void done.finally(() => {
      if (this.current?.id === id) this.current = undefined;
    });
  }

  /** Sends SIGINT to the run `id`; returns its end, or undefined when it is not the running one. */
  cancel(id: string): Promise<unknown> | undefined {
    if (this.current?.id !== id) return undefined;
    this.current.handle.kill("SIGINT");
    return this.current.done;
  }

  /** Stops the running command (service stop). */
  stop(): void {
    this.current?.handle.kill("SIGINT");
  }
}
