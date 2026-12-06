/**
 * Host dependencies and private persistence for the virtualization operations.
 *
 * The WSL provider (Windows) and the QEMU provider (Omarchy) reach the host
 * only through `VirtualHost`, so tests inject a temporary root, fake process
 * tables and recorded commands without touching the person's profile.
 */
import { Database } from "bun:sqlite";
import { accessSync, constants, existsSync, lstatSync, readdirSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync, statfsSync } from "node:fs";
import { availableParallelism, freemem } from "node:os";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { baseDir } from "../core/config/paths.ts";
import { detectSystem } from "../system/detect.ts";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { requestPowerdown } from "./qmp.ts";
import type { CmdResult } from "../exec/runner.ts";

/** Options of one host command. `tty` hands the terminal to the child process. */
export interface RunOptions { input?: string; cwd?: string; tty?: boolean; timeout?: number }

/** Injected host. The `root` folder lets tests use real disks without the person's profile. */
export interface VirtualHost {
  /** Private state folder, `~/.setupvibe/virtualization` by default. */
  root: string;
  /** Detected system id (`windows`, `omarchy`) or a refusal description. */
  system(): string;
  run(argv: string[], options?: RunOptions): Promise<CmdResult>;
  /** Starts a detached process that outlives SetupVibe. */
  background(argv: string[]): void;
  which(name: string): boolean;
  capacity(path: string): { kvm: boolean; cpus: number; memoryMiB: number; diskGiB: number };
  /** Command line of a process, or `undefined` when it no longer exists. */
  processArgs(pid: number): string[] | undefined;
  /** Maps a Windows path to the local file system (identity outside tests). */
  localPath(path: string): string;
  /** PIDs owned by the current user. */
  ownPids(): number[];
  /** ACPI powerdown through the QMP socket after checking the guest UUID. */
  powerdown(path: string, uuid: string): Promise<void>;
  wait(ms: number): Promise<void>;
}

/** Decodes `wsl.exe` output, which may come as UTF-16LE with or without a BOM. */
export function decodeOutput(data: ArrayBuffer): string {
  const bytes = Buffer.from(data);
  const wide = (bytes[0] === 255 && bytes[1] === 254) || bytes.subarray(0, 60).includes(0);
  return bytes.toString(wide ? "utf16le" : "utf8").replace(/^﻿/, "");
}

/** Real host used by the CLI, the TUI and the MCP server. */
export function virtualHost(): VirtualHost {
  return {
    root: resolve(baseDir(), "virtualization"),
    system() {
      const system = detectSystem(["windows", "omarchy"]);
      return system.unsupportedReason ? system.id + " (" + system.unsupportedReason + ")" : system.system!;
    },
    async run(argv, options = {}) {
      const common = { cwd: options.cwd, env: { ...process.env, WSL_UTF8: "1" } };
      if (options.tty) {
        if (!process.stdin.isTTY || !process.stdout.isTTY) throw error.noTty("This action requires an interactive terminal.");
        const proc = Bun.spawn(argv, { ...common, stdin: "inherit", stdout: "inherit", stderr: "inherit" });
        return { code: await proc.exited, stdout: "", stderr: "" };
      }
      const proc = Bun.spawn(argv, { ...common, stdin: options.input === undefined ? "ignore" : new Response(options.input),
        stdout: "pipe", stderr: "pipe", timeout: options.timeout ?? 1_800_000 });
      // Drain both pipes while waiting, so a verbose child never blocks on a full buffer.
      const [code, out, err] = await Promise.all([proc.exited, new Response(proc.stdout).arrayBuffer(), new Response(proc.stderr).arrayBuffer()]);
      return { code, stdout: decodeOutput(out), stderr: decodeOutput(err) };
    },
    background(argv) {
      const proc = Bun.spawn(argv, { detached: true, stdin: "ignore", stdout: "ignore", stderr: "ignore" });
      proc.unref();
    },
    which: name => Boolean(Bun.which(name)),
    capacity(path) {
      let kvm = false;
      try { accessSync("/dev/kvm", constants.R_OK | constants.W_OK); kvm = true; } catch {}
      const info = statfsSync(path);
      return { kvm, cpus: availableParallelism(), memoryMiB: Math.floor(freemem() / 2 ** 20), diskGiB: Math.floor(info.bavail * info.bsize / 2 ** 30) };
    },
    processArgs(pid) {
      try { return readFileSync("/proc/" + pid + "/cmdline", "utf8").split("\0").filter(Boolean); }
      catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e; }
    },
    localPath: path => path,
    ownPids: () => readdirSync("/proc").filter(p => /^\d+$/.test(p) &&
      lstatSync("/proc/" + p, { throwIfNoEntry: false })?.uid === process.getuid?.()).map(Number),
    powerdown: requestPowerdown,
    wait: ms => Bun.sleep(ms),
  };
}

/** Refuses with UNSUPPORTED_SYSTEM (11) when the provider does not match the host. */
export function requireSystem(host: VirtualHost, expected: "windows" | "omarchy") {
  const actual = host.system();
  if (actual !== expected) throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, "This operation requires " + expected + ".", { actual, expected });
}

/** Runs a host command and throws NOT_FOUND (6) or CONFIG (3) instead of returning a failure. */
export async function checked(host: VirtualHost, argv: string[], options?: RunOptions) {
  if (!host.which(argv[0]!)) throw error.notFound("Missing executable: " + argv[0]);
  const r = await host.run(argv, options);
  if (r.code) throw error.config("Command failed: " + argv[0], { exit: r.code, diagnostic: (r.stderr || r.stdout).trim().slice(-2000) });
  return r.stdout.trim();
}

/** Creates (0700) or checks a private folder and refuses links and files in its place. */
export function directory(path: string) {
  mkdirSync(path, { recursive: true, mode: 0o700 });
  if (!lstatSync(path).isDirectory()) throw error.config("Invalid folder: " + path);
  return path;
}

/** Accepts only a regular file with a single hard link, so no other path shares its bytes. */
export function regular(path: string) {
  const st = lstatSync(path);
  if (!st.isFile() || st.nlink !== 1) throw error.config("Expected a regular file for exclusive use: " + path);
  return st;
}

/** Writes a 0600 file through a temporary sibling and an atomic rename. */
export function atomicFile(path: string, data: string) {
  const tmp = path + "." + randomUUID();
  try {
    writeFileSync(tmp, data, { mode: 0o600, flag: "wx" });
    renameSync(tmp, path);
  } finally { rmSync(tmp, { force: true }); }
}

/**
 * Exclusive lock for every virtualization write. The SQLite lock covers other
 * processes and concurrent requests in the same process, and it drops when the
 * connection closes, even after a crash. A busy lock throws LOCKED (30).
 */
export async function exclusive<T>(root: string, work: () => Promise<T>): Promise<T> {
  directory(root);
  const path = join(root, "lock.sqlite");
  if (existsSync(path)) regular(path);
  const db = new Database(path, { create: true });
  try {
    try { db.exec("PRAGMA busy_timeout=0; BEGIN IMMEDIATE"); }
    catch (e) { if ((e as { code?: string }).code !== "SQLITE_BUSY") throw e;
      throw new AppError(ExitCode.LOCKED, "Another virtualization operation is running."); }
    return await work();
  } finally { db.close(); }
}

/** One step of a virtualization plan. The dry run prints it; the execution follows it. */
export interface PlanStep { id: string; description: string; argv?: string[] }

/** Common shape of every `--dry-run` preview. Nothing is written while it is built. */
export function preview(provider: "wsl" | "qemu", action: string, target: string | null, steps: PlanStep[], extra: Record<string, unknown> = {}) {
  return { dryRun: true as const, provider, action, target, steps, ...extra };
}
