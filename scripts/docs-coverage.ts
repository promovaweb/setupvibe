#!/usr/bin/env bun
/**
 * `bun run docs:coverage`: documentation coverage per edition and language.
 *
 * Prints a table with total, covered and percentage for each edition in
 * Portuguese and in English, and the missing items grouped by file. Exits
 * with 1 when any line is below 100%, with 2 on an invalid argument.
 *
 *   bun run docs:coverage                  # every edition
 *   bun run docs:coverage --edition wsl    # one edition
 *   bun run docs:coverage --json           # reports with the missing items
 *   bun run docs:coverage --limit 0        # only the table
 */
import { EDITIONS, isEdition, type EditionId } from "../shared/core/app/edition.ts";
import { isComplete, measureCoverage, type CoverageReport } from "../shared/docs/coverage.ts";

interface Args {
  json: boolean;
  editions: EditionId[];
  /** Missing items printed per report in the text output. */
  limit: number;
}

const USAGE = "usage: bun run docs:coverage [--edition <id>]... [--json] [--limit <n>]";

function parseArgs(argv: string[]): Args {
  const args: Args = { json: false, editions: [], limit: 20 };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    const [flag, inline] = arg.includes("=") ? [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)] : [arg, undefined];
    const value = () => inline ?? argv[++i];
    if (flag === "--json") args.json = true;
    else if (flag === "--edition") {
      const id = value();
      if (!isEdition(id)) fail(`unknown edition "${id ?? ""}"; use one of ${EDITIONS.join(", ")}`);
      args.editions.push(id);
    } else if (flag === "--limit") {
      const limit = Number(value());
      if (!Number.isInteger(limit) || limit < 0) fail("--limit takes a whole number from 0");
      args.limit = limit;
    } else if (flag === "--help" || flag === "-h") {
      console.log(USAGE);
      process.exit(0);
    } else fail(`unknown argument "${arg}"`);
  }
  return args;
}

function fail(message: string): never {
  console.error(`docs:coverage: ${message}\n${USAGE}`);
  process.exit(2);
}

function table(reports: readonly CoverageReport[]): string {
  const rows = reports.map((r) => [r.edition, r.language, String(r.total), String(r.covered), String(r.missing.length), `${r.percent.toFixed(1)}%`]);
  const header = ["edition", "language", "total", "covered", "missing", "coverage"];
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((row) => row[i]!.length)));
  const line = (cells: string[]) => cells.map((cell, i) => (i < 2 ? cell.padEnd(widths[i]!) : cell.padStart(widths[i]!))).join("  ");
  return [line(header), widths.map((w) => "-".repeat(w)).join("  "), ...rows.map(line)].join("\n");
}

function details(report: CoverageReport, limit: number): string {
  if (report.missing.length === 0 || limit === 0) return "";
  const byFile = new Map<string, string[]>();
  for (const item of report.missing.slice(0, limit)) {
    const list = byFile.get(item.file) ?? [];
    list.push(`    ${item.kind}: ${item.item}`);
    byFile.set(item.file, list);
  }
  const more = report.missing.length > limit ? `\n  … ${report.missing.length - limit} more (use --json or --limit)` : "";
  return [`\n${report.edition} (${report.language}): ${report.missing.length} missing`, ...[...byFile].map(([file, items]) => `  ${file}\n${items.join("\n")}`)].join("\n") + more;
}

const args = parseArgs(process.argv.slice(2));
const reports = measureCoverage({ editions: args.editions.length ? args.editions : EDITIONS });
const complete = isComplete(reports);

if (args.json) {
  console.log(JSON.stringify({ ok: complete, reports }, null, 2));
} else {
  console.log(table(reports));
  const text = reports.map((report) => details(report, args.limit)).filter(Boolean).join("\n");
  if (text) console.log(text);
  console.log(complete ? "\nDocumentation coverage: 100% in every edition and language." : "\nDocumentation coverage is below 100%.");
}

process.exit(complete ? 0 : 1);
