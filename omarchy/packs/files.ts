import {
  closeSync, constants as F, fchmodSync, fstatSync, fsyncSync, lstatSync, mkdirSync,
  openSync, readFileSync, readlinkSync, realpathSync, renameSync, rmdirSync, unlinkSync, writeFileSync,
} from "node:fs";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { dirname, isAbsolute, resolve } from "node:path";
import { AppError, error } from "../../shared/core/app/errors.ts";
import { ExitCode } from "../../shared/core/app/exit-codes.ts";

const directory = F.O_RDONLY | F.O_DIRECTORY | F.O_NOFOLLOW;

export function fsCode(cause: unknown) {
  return (cause as NodeJS.ErrnoException)?.code;
}

/** The kernel releases this directory lock even if the process is killed. */
export function withHome<T>(home: string, exclusive: boolean, execute: (fd: number) => T): T {
  if (!isAbsolute(home) || resolve(home) === "/" || realpathSync(home) !== resolve(home)) {
    throw error.config("Home must be an absolute directory without symbolic links.");
  }
  const fd = openSync(home, directory);
  try {
    const lock = spawnSync("/usr/bin/flock", [exclusive ? "-xn" : "-sn", "3"], {
      stdio: ["ignore", "ignore", "pipe", fd],
    });
    if (lock.status === 1) throw new AppError(ExitCode.LOCKED, "Another operation is using the pack in this home.");
    if (lock.status !== 0) throw error.config("Check the /usr/bin/flock utility from util-linux.");
    return execute(fd);
  } finally {
    closeSync(fd);
  }
}

/** Open one directory at a time without following symlinks. */
function withParent<T>(home: number, relativePath: string, create: boolean, operate: (path: string, parent: number) => T): T | undefined {
  const parts = relativePath.split("/");
  if (parts.some(p => !p || p === "." || p === "..")) throw error.config("Invalid path in manifest.");
  const leaf = parts.pop()!;
  let current = home;
  try {
    for (const part of parts) {
      const path = `/proc/self/fd/${current}/${part}`;
      if (create) {
        try { mkdirSync(path, { mode: 0o700 }); fsyncSync(current); }
        catch (e) { if (fsCode(e) !== "EEXIST") throw e; }
      }
      let child: number;
      try { child = openSync(path, directory); }
      catch (e) {
        if (!create && fsCode(e) === "ENOENT") return undefined;
        throw e;
      }
      if (current !== home) closeSync(current);
      current = child;
    }
    return operate(`/proc/self/fd/${current}/${leaf}`, current);
  } finally {
    if (current !== home) closeSync(current);
  }
}

export type FileData = { bytes: Buffer; mode: number };

export function parentDirectoryExists(home: number, file: string) {
  return withParent(home, file, false, () => true) === true;
}

export function cleanParentDirectory(home: number, file: string) {
  withParent(home, dirname(file), false, (folder, parent) => {
    try { rmdirSync(folder); fsyncSync(parent); }
    catch (e) { if (!["ENOENT", "ENOTEMPTY", "EEXIST"].includes(fsCode(e) ?? "")) throw e; }
  });
}

export function readLink(home: number, file: string) {
  return withParent(home, file, false, path => {
    try { return readlinkSync(path); }
    catch (e) { if (!["ENOENT", "EINVAL"].includes(fsCode(e) ?? "")) throw e; }
  });
}

export function read(home: number, relativePath: string, limit: number): FileData | null {
  return withParent(home, relativePath, false, path => {
    const info = lstatSync(path, { throwIfNoEntry: false });
    if (!info) return null;
    if (!info.isFile()) throw error.config(`Incompatible destination: ${relativePath}`);
    const fd = openSync(path, F.O_RDONLY | F.O_NOFOLLOW | F.O_NONBLOCK);
    try {
      const stat = fstatSync(fd);
      if (!stat.isFile() || stat.nlink !== 1 || stat.size > limit || (stat.mode & 0o7000)) {
        throw error.config(`Incompatible type, size or permissions: ${relativePath}`);
      }
      return { bytes: readFileSync(fd), mode: stat.mode & 0o777 };
    } finally {
      closeSync(fd);
    }
  }) ?? null;
}

export function write(home: number, relativePath: string, file: FileData | null) {
  withParent(home, relativePath, file !== null, (path, parent) => {
    if (file === null) {
      unlinkSync(path);
    } else {
      const temporary = `/proc/self/fd/${parent}/.setupvibe-${randomUUID()}.tmp`;
      const fd = openSync(temporary, "wx", 0o600);
      try {
        writeFileSync(fd, file.bytes);
        fchmodSync(fd, file.mode);
        fsyncSync(fd);
        renameSync(temporary, path);
      } finally {
        closeSync(fd);
        try { unlinkSync(temporary); } catch (e) { if (fsCode(e) !== "ENOENT") throw e; }
      }
    }
    fsyncSync(parent);
  });
}
