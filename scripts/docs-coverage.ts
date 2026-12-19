#!/usr/bin/env bun
/**
 * `bun run docs:coverage`: documentation coverage per edition and language,
 * plus the GitHub documentation rows (`github pt-BR` and `github en`).
 *
 * Prints a table with total, covered and percentage for each edition and for
 * the GitHub docs in Portuguese and in English, and the missing items grouped
 * by file. Exits with 1 when any edition line or, on a full run, any `github`
 * row is below 100%, and with 2 on an invalid argument.
 *
 * Since spec 0083 the `github` rows are required on every full run. With
 * `--edition`, they count only when `--github` is passed or
 * `SETUPVIBE_DOCS_GITHUB=strict` is set.
 *
 *   bun run docs:coverage                  # every edition + github rows (all required)
 *   bun run docs:coverage --edition wsl    # one edition
 *   bun run docs:coverage --edition wsl --github  # one edition + github rows
 *   bun run docs:coverage --json           # reports with the missing items
 *   bun run docs:coverage --limit 0        # only the table
 */
import { DOCS_LANGUAGES, EDITIONS, isEdition, type EditionId } from "../shared/core/app/edition.ts";
import { isComplete, measureCoverage, measureGithubDocs, type CoverageReport } from "../shared/docs/coverage.ts";

interface Args {
  json: boolean;
  github: boolean;
  editions: EditionId[];
  /** Missing items printed per report in the text output. */
  limit: number;
}

const USAGE = [
  "usage: bun run docs:coverage [--edition <id>]... [--github] [--json] [--limit <n>]",
  "",
  "options:",
  "  --edition <id>  measure only the specified edition(s)",
  "  --github        with --edition, also require 100% on the github rows (always required on a full run; also SETUPVIBE_DOCS_GITHUB=strict)",
  "  --json          output JSON reports",
  "  --limit <n>     max missing items printed per report (default 20, 0 for table only)",
].join("\n");

function parseArgs(argv: string[]): Args {
  const args: Args = { json: false, github: false, editions: [], limit: 20 };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    const [flag, inline] = arg.includes("=") ? [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)] : [arg, undefined];
    const value = () => inline ?? argv[++i];
    if (flag === "--json") args.json = true;
    else if (flag === "--github") args.github = true;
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
const strictGithub = args.editions.length === 0 || args.github || process.env.SETUPVIBE_DOCS_GITHUB === "strict";
const editionReports = measureCoverage({ editions: args.editions.length ? args.editions : EDITIONS });
const includeGithub = args.editions.length === 0 || strictGithub;
const githubReports = includeGithub ? DOCS_LANGUAGES.map((language) => measureGithubDocs(language)) : [];
const reports = [...editionReports, ...githubReports];
const complete = strictGithub ? isComplete(reports) : isComplete(editionReports);

if (args.json) {
  console.log(JSON.stringify({ ok: complete, strictGithub, reports }, null, 2));
} else {
  console.log(table(reports));
  const detailReports = strictGithub ? reports : [...editionReports, ...githubReports];
  const text = detailReports.map((report) => details(report, args.limit)).filter(Boolean).join("\n");
  if (text) console.log(text);
  if (complete) {
    const githubIncomplete = githubReports.some((r) => r.missing.length > 0);
    console.log(
      githubIncomplete
        ? "\nDocumentation coverage: 100% in every edition and language (github rows are non-strict; pass --github or SETUPVIBE_DOCS_GITHUB=strict to enforce)."
        : "\nDocumentation coverage: 100% in every edition and language.",
    );
  } else {
    console.log("\nDocumentation coverage is below 100%.");
  }
}

process.exit(complete ? 0 : 1);
