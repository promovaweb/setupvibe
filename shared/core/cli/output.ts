/**
 * Final output of the CLI. Each call writes the whole text to the descriptor
 * before returning: the stream API of process.stdout is asynchronous on a
 * pipe, and process.exit drops what the reader has not taken yet, so the
 * 90 KB of --opencli arrived cut at 64 KiB. Tests replace the two functions.
 */
import { writeSync } from "node:fs";

function writeAll(fd: 1 | 2, text: string): boolean {
  const data = Buffer.from(text);
  let offset = 0;
  while (offset < data.length) {
    try {
      offset += writeSync(fd, data, offset);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      // A full non-blocking pipe asks to try again; a closed reader ends the output.
      if (code === "EAGAIN") { Bun.sleepSync(1); continue; }
      if (code === "EPIPE") return false;
      throw err;
    }
  }
  return true;
}

export const output = {
  stdout: (text: string): boolean => writeAll(1, text),
  stderr: (text: string): boolean => writeAll(2, text),
};
