/**
 * The paste field of the machine form (spec 0122, FR-006, FR-007, AC-011).
 *
 * `parseSshPaste` reads what a provider sends, `ssh user@host -p port -i key`,
 * `user@host:port`, `ssh://user@host:port`, `-l user` and IPv6 in brackets or
 * bare, and answers the fields it understood. It never runs anything: the
 * text is only split into words. A text with a shell sign (`;`, `&`, `|`,
 * `` ` ``, `$(`, `<`, `>` or a line break) is refused whole, and a value that
 * would not pass the form (port out of range, user or address the store
 * refuses) is refused too, so no field receives an invalid value. Options
 * of `ssh` the form has no field for, and a remote command after the host,
 * are ignored and listed in `ignored`.
 *
 * Pure module, with no Node import: the web and the TUI share it.
 */

export interface SshPaste {
  user: string | null;
  address: string;
  port: number | null;
  keyPath: string | null;
  /** Options and words that were left out, as they were written. */
  ignored: string[];
}

export type SshPasteRefusal = "empty" | "unsafe" | "no-address" | "invalid-user" | "invalid-port" | "invalid-address";

export type SshPasteResult = { ok: true; value: SshPaste } | { ok: false; reason: SshPasteRefusal };

/** The same rules as the store (`store.ts`), repeated here to stay free of Node. */
const USER_PATTERN = /^[a-z_][a-z0-9_.-]{0,31}\$?$/;
const HOST_PATTERN = /^[A-Za-z0-9][A-Za-z0-9.-]{0,252}$/;
const IPV6_PATTERN = /^[0-9a-fA-F:]+(?:%[A-Za-z0-9._-]+)?$/;
const UNSAFE = /[;&|`<>\n\r]|\$\(/;

/** `ssh` options that take a value (ssh(1)); only -p, -i and -l fill a field. */
const WITH_VALUE = new Set(["b", "B", "c", "D", "E", "e", "F", "I", "i", "J", "L", "l", "m", "O", "o", "p", "P", "Q", "R", "S", "W", "w"]);

export function isPasteAddress(raw: string): boolean {
  if (!raw || raw.startsWith("-")) return false;
  if (raw.includes(":")) return IPV6_PATTERN.test(raw);
  return HOST_PATTERN.test(raw) && !raw.includes("..");
}

/** Splits on blanks, keeping single- and double-quoted parts together and without their quotes. */
function words(text: string): string[] {
  const out: string[] = [];
  let current = "";
  let quote: string | null = null;
  let started = false;
  for (const char of text) {
    if (quote) {
      if (char === quote) quote = null;
      else current += char;
    } else if (char === "'" || char === '"') {
      quote = char;
      started = true;
    } else if (/\s/.test(char)) {
      if (started || current) out.push(current);
      current = "";
      started = false;
    } else {
      current += char;
    }
  }
  if (started || current) out.push(current);
  return out;
}

/** Reads `[user@]host[:port]`, `[user@][v6]:port` and `ssh://...`. */
function destination(raw: string): { user: string | null; host: string; port: string | null } {
  let rest = raw.startsWith("ssh://") ? raw.slice("ssh://".length).replace(/\/$/, "") : raw;
  let user: string | null = null;
  const at = rest.lastIndexOf("@");
  if (at >= 0) {
    user = rest.slice(0, at);
    rest = rest.slice(at + 1);
  }
  const bracket = /^\[([^\]]*)\](?::(\d*))?$/.exec(rest);
  if (bracket) return { user, host: bracket[1] ?? "", port: bracket[2] ?? null };
  // One colon is a port; two or more are a bare IPv6 address.
  const colons = rest.split(":").length - 1;
  if (colons === 1) {
    const [host, port] = rest.split(":");
    return { user, host: host ?? "", port: port ?? "" };
  }
  return { user, host: rest, port: null };
}

export function parseSshPaste(text: string): SshPasteResult {
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, reason: "empty" };
  if (UNSAFE.test(trimmed)) return { ok: false, reason: "unsafe" };
  const list = words(trimmed);
  if (list[0] === "ssh") list.shift();

  let user: string | null = null;
  let port: string | null = null;
  let keyPath: string | null = null;
  let target: string | null = null;
  const ignored: string[] = [];

  for (let index = 0; index < list.length; index += 1) {
    const word = list[index]!;
    if (word.startsWith("-") && word.length > 1 && word !== "--") {
      const flag = word[1]!;
      if (WITH_VALUE.has(flag)) {
        const inline = word.slice(2);
        const value = inline || list[index + 1] || "";
        if (!inline) index += 1;
        if (flag === "p") port = value;
        else if (flag === "i") keyPath = value;
        else if (flag === "l") {
          if (!USER_PATTERN.test(value)) return { ok: false, reason: "invalid-user" };
          user = value;
        } else ignored.push(inline ? word : `${word} ${value}`.trim());
      } else {
        ignored.push(word);
      }
      continue;
    }
    if (word === "--") continue;
    if (target === null) target = word;
    else ignored.push(word);
  }

  if (!target) return { ok: false, reason: "no-address" };
  const dest = destination(target);
  if (!dest.host) return { ok: false, reason: "no-address" };
  if (!isPasteAddress(dest.host)) return { ok: false, reason: "invalid-address" };
  const finalUser = dest.user ?? user;
  if (finalUser !== null && !USER_PATTERN.test(finalUser)) return { ok: false, reason: "invalid-user" };
  const finalPort = dest.port ?? port;
  let portNumber: number | null = null;
  if (finalPort !== null) {
    if (!/^[1-9]\d{0,4}$/.test(finalPort) || Number(finalPort) > 65535) return { ok: false, reason: "invalid-port" };
    portNumber = Number(finalPort);
  }
  return { ok: true, value: { user: finalUser, address: dest.host, port: portNumber, keyPath: keyPath || null, ignored } };
}

/** The `ssh` line that matches the filled fields, for the person to test in a terminal; empty without an address. */
export function sshCommandLine(fields: { user: string; address: string; port: number | string; keyPath: string | null }): string {
  const address = fields.address.trim();
  if (!address) return "";
  const user = fields.user.trim();
  const port = String(fields.port).trim();
  return ["ssh", ...(port && port !== "22" ? ["-p", port] : []), ...(fields.keyPath ? ["-i", fields.keyPath] : []), user ? `${user}@${address}` : address].join(" ");
}
