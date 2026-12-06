/** Reads the file name of a run log: `2026-11-12T10-00-00-000Z-install.log` (state/log.ts). */
export interface RunName {
  file: string;
  /** ISO time the run started, or undefined when the name has another shape. */
  at?: string;
  command: string;
}

const NAME = /^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z-(.+?)(?:\.log)?$/;

export function parseRun(file: string): RunName {
  const match = NAME.exec(file);
  if (!match) return { file, command: file.replace(/\.log$/, "") };
  return { file, at: `${match[1]}T${match[2]}:${match[3]}:${match[4]}.${match[5]}Z`, command: match[6]! };
}

/** Runs the strip shows: as many as the TUI. */
export const STRIP = 16;
