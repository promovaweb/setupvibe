/** Formata data e carimbo local no fuso de `.specsfy/settings.json` (ou do sistema). */

import { readFile } from "node:fs/promises";
import { join } from "node:path";

async function resolveProjectTimeZone(root) {
  if (root) {
    try {
      const raw = await readFile(join(root, ".specsfy", "settings.json"), "utf8");
      const parsed = JSON.parse(raw);
      const candidate = parsed?.time?.timezone;
      if (typeof candidate === "string" && candidate.trim()) {
        const tz = candidate.trim();
        new Intl.DateTimeFormat("en-US", { timeZone: tz });
        return tz;
      }
    } catch {
      // Sem settings.json, JSON inválido ou fuso inválido: usa o fuso do sistema.
    }
  }
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/**
 * Devolve data (`YYYY-MM-DD`), carimbo para nome de arquivo (`YYYY-MM-DD-HHMMSS`)
 * no fuso configurado do projeto (ou do sistema) e instante ISO UTC (`isoUtc`).
 */
export async function projectLocalTime(root, now = new Date()) {
  const timeZone = await resolveProjectTimeZone(root);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  const stamp = `${date}-${parts.hour}${parts.minute}${parts.second}`;
  const isoUtc = now.toISOString().replace(/\.\d{3}Z$/u, "Z");
  return { date, stamp, isoUtc, timeZone };
}
