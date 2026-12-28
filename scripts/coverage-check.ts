/**
 * Unit test coverage with a minimum for the whole suite (task 16).
 *
 * Bun's own `coverageThreshold` applies to each file, and the files that run
 * real commands (covered by the container tests and the macOS and Windows
 * runners) sit lower by design. This runs `bun test --coverage`, prints the
 * report and fails when the "All files" line falls below the minimum.
 *
 * Usage: bun run coverage
 */
export const MINIMUM = { lines: 90, functions: 87 };

/** Reads the "All files | functions | lines |" row of the text report. */
export function totals(report: string): { functions: number; lines: number } | undefined {
  const row = report.split("\n").find((l) => l.trimStart().startsWith("All files"));
  if (!row) return undefined;
  const [, functions, lines] = row.split("|").map((c) => Number.parseFloat(c.trim()));
  return Number.isFinite(functions) && Number.isFinite(lines) ? { functions: functions!, lines: lines! } : undefined;
}

/** Resolves once the text was handed to the destination, so a pipe gets it whole. */
function write(stream: NodeJS.WriteStream, text: string): Promise<void> {
  return new Promise((resolve, reject) => stream.write(text, (error) => (error ? reject(error) : resolve())));
}

/**
 * Prints the report and returns the exit code. The caller sets
 * `process.exitCode` instead of calling `process.exit()`, which would drop
 * whatever is still in the buffer when the output is a pipe (CI).
 */
async function main(): Promise<number> {
  // The runners of the CI are several times slower than a workstation, and the default of 5 s failed tests that only took longer.
  const proc = Bun.spawn(["bun", "test", "--timeout", "30000", "--coverage"], { stdout: "pipe", stderr: "pipe", env: process.env });
  const [out, err] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text()]);
  const code = await proc.exited;
  await write(process.stdout, out);
  await write(process.stderr, err);
  if (code !== 0) {
    await write(process.stderr, `✗ bun test --coverage exited with code ${code}\n`);
    return code;
  }
  const t = totals(`${out}\n${err}`);
  if (!t) {
    await write(process.stderr, "✗ No coverage totals in the report.\n");
    return 1;
  }
  const low = (["lines", "functions"] as const).filter((k) => t[k] < MINIMUM[k]);
  if (low.length) {
    await write(process.stderr, `✗ Coverage below the minimum: ${low.map((k) => `${k} ${t[k]}% < ${MINIMUM[k]}%`).join(", ")}\n`);
    return 1;
  }
  await write(
    process.stderr,
    `✓ Coverage: lines ${t.lines}% (minimum ${MINIMUM.lines}%), functions ${t.functions}% (minimum ${MINIMUM.functions}%)\n`,
  );
  return 0;
}

if (import.meta.main) process.exitCode = await main();
