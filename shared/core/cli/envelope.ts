/**
 * Final envelope of a `--json` run, read back from its stdout.
 *
 * With `--json` a command may first print NDJSON progress events, one JSON
 * object per line, and always ends with the envelope `{ ok, command, data }`
 * or `{ ok: false, command, error }`, printed indented over several lines
 * (`JSON.stringify(value, null, 2)` in `core/cli/index.ts`). The API
 * operations (spec 0031) and the MCP tools (specs 0008 and 0032) read the
 * result with `lastEnvelope`, so both accept the indented envelope, a
 * single-line one and any events before it.
 */

/** A JSON object with `ok` true or false that is not a progress event. */
export function isEnvelope(value: unknown): value is { ok: boolean; [key: string]: unknown } {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value) && typeof (value as { ok?: unknown }).ok === "boolean" && !("event" in (value as object));
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * The last envelope in a stdout text, or undefined when there is none.
 *
 * The whole text is tried first (an envelope alone). Otherwise each line
 * that opens an object at column 0 is tried from the end, first with the
 * rest of the text (the indented envelope) and then alone (a one-line
 * envelope after events).
 */
export function lastEnvelope(stdout: string): { ok: boolean; [key: string]: unknown } | undefined {
  const text = stdout.trim();
  if (!text) return undefined;
  const whole = parse(text);
  if (isEnvelope(whole)) return whole;
  const lines = text.split("\n");
  const offsets: number[] = [];
  let at = 0;
  for (const line of lines) {
    offsets.push(at);
    at += line.length + 1;
  }
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i]!.startsWith("{")) continue;
    const rest = parse(text.slice(offsets[i]));
    if (isEnvelope(rest)) return rest;
    const single = parse(lines[i]!.trim());
    if (isEnvelope(single)) return single;
  }
  return undefined;
}
