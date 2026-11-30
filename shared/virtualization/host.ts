/** Dependências do hospedeiro e persistência privada das operações de virtualização. */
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

export interface RunOptions { input?: string; cwd?: string; tty?: boolean; timeout?: number }
/** O diretório injetado permite testes reais de disco sem usar o perfil da pessoa. */
export interface VirtualHost {
  root: string;
  system(): string;
  run(argv: string[], options?: RunOptions): Promise<CmdResult>;
  background(argv: string[]): void;
  which(name: string): boolean;
  capacity(path: string): { kvm: boolean; cpus: number; memoryMiB: number; diskGiB: number };
  processArgs(pid: number): string[] | undefined;
  localPath(path: string): string;
  ownPids(): number[];
  powerdown(path: string, uuid: string): Promise<void>;
  wait(ms: number): Promise<void>;
}

export function decodeOutput(data: ArrayBuffer): string {
  const bytes = Buffer.from(data);
  const wide = (bytes[0] === 255 && bytes[1] === 254) || bytes.subarray(0, 60).includes(0);
  return bytes.toString(wide ? "utf16le" : "utf8").replace(/^\uFEFF/, "");
}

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
        if (!process.stdin.isTTY || !process.stdout.isTTY) throw error.noTty("Esta ação requer um terminal.");
        const proc = Bun.spawn(argv, { ...common, stdin: "inherit", stdout: "inherit", stderr: "inherit" });
        return { code: await proc.exited, stdout: "", stderr: "" };
      }
      const proc = Bun.spawn(argv, { ...common, stdin: options.input === undefined ? "ignore" : new Response(options.input),
        stdout: "pipe", stderr: "pipe", timeout: options.timeout ?? 1_800_000 });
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

export function requireSystem(host: VirtualHost, expected: "windows" | "omarchy") {
  const actual = host.system();
  if (actual !== expected) throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, "Esta operação requer " + expected + ".", { actual, expected });
}

export async function checked(host: VirtualHost, argv: string[], options?: RunOptions) {
  if (!host.which(argv[0]!)) throw error.notFound("Executável ausente: " + argv[0]);
  const r = await host.run(argv, options);
  if (r.code) throw error.config("Falha ao executar " + argv[0], { exit: r.code, diagnostic: (r.stderr || r.stdout).trim().slice(-2000) });
  return r.stdout.trim();
}

export function directory(path: string) {
  mkdirSync(path, { recursive: true, mode: 0o700 });
  if (!lstatSync(path).isDirectory()) throw error.config("Diretório inválido: " + path);
  return path;
}

export function regular(path: string) {
  const st = lstatSync(path);
  if (!st.isFile() || st.nlink !== 1) throw error.config("Esperado arquivo regular de uso exclusivo: " + path);
  return st;
}

export function atomicFile(path: string, data: string) {
  const tmp = path + "." + randomUUID();
  try {
    writeFileSync(tmp, data, { mode: 0o600, flag: "wx" });
    renameSync(tmp, path);
  } finally { rmSync(tmp, { force: true }); }
}

/** O lock SQLite cobre processos e requisições no mesmo processo e cai ao encerrar a conexão. */
export async function exclusive<T>(root: string, work: () => Promise<T>): Promise<T> {
  directory(root);
  const path = join(root, "lock.sqlite");
  if (existsSync(path)) regular(path);
  const db = new Database(path, { create: true });
  try {
    try { db.exec("PRAGMA busy_timeout=0; BEGIN IMMEDIATE"); }
    catch (e) { if ((e as { code?: string }).code !== "SQLITE_BUSY") throw e;
      throw new AppError(ExitCode.LOCKED, "Outra operação de virtualização está em andamento."); }
    return await work();
  } finally { db.close(); }
}
