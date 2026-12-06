#!/usr/bin/env node
/** Audita se cada AC possui resultado de QA na matriz de rastreabilidade. */

import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";

function parse(argv) {
  const values = { json: false, positional: [] };
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === "--json") { values.json = true; continue; }
    if (argv[index]?.startsWith("--")) { values[argv[index].slice(2)] = argv[index + 1]; index += 1; continue; }
    values.positional.push(argv[index]);
  }
  if (values.positional.length !== 2) throw new Error("informe spec e raiz");
  return values;
}
/** Divide uma linha de tabela Markdown só nos pipes sem escape e preserva `\|` dentro da célula. */
function tableCells(line) {
  const cells = []; let value = ""; let slashes = 0;
  for (const character of line.trim()) {
    if (character === "|" && slashes % 2 === 0) { cells.push(value.trim()); value = ""; }
    else value += character;
    slashes = character === "\\" ? slashes + 1 : 0;
  }
  cells.push(value.trim());
  return cells.slice(1, -1);
}
function traceSection(text) {
  const start = /^###\s+12\.\s+Plano de testes e rastreabilidade\s*$\n/mu.exec(text);
  if (!start || start.index === undefined) return "";
  const bodyStart = start.index + start[0].length;
  const next = /^###\s+13\./mu.exec(text.slice(bodyStart));
  return text.slice(bodyStart, next?.index === undefined ? text.length : bodyStart + next.index);
}
/**
 * Evidência aceita: `Passed` em qualquer ponto (forma do template) ou a
 * célula começando por um equivalente em português (`Aprovado`, `Aprovada`,
 * `Passou`), com ou sem `✓`. `Pending`, `Failed` e texto livre não passam.
 */
function acceptedEvidence(evidence) {
  const value = String(evidence ?? "").trim();
  return /\bPassed\b/iu.test(value) || /^(?:✓\s*)?(?:aprovad[oa]|passou)(?![\p{L}])/iu.test(value);
}

async function analyze(text, attestationPath) {
  const criteria = [...new Set([...text.matchAll(/^####\s+(AC-\d{3,})\b/gmu)].map((match) => match[1]))].sort();
  const rows = {};
  for (const line of traceSection(text).split(/\r?\n/u)) {
    if (!line.trimStart().startsWith("|") || /^\s*\|\s*-/u.test(line)) continue;
    const cells = tableCells(line);
    if (cells.length < 5 || cells[0].toLocaleLowerCase("pt-BR") === "requisito") continue;
    for (const criterion of cells[1].match(/\bAC-\d{3,}\b/gu) ?? []) rows[criterion] ??= { level: cells[2], command: cells[3], evidence: cells[4] };
  }
  const missing = criteria.filter((criterion) => !rows[criterion] || !acceptedEvidence(rows[criterion].evidence));
  const errors = [];
  const hints = missing.map((criterion) => rows[criterion]
    ? `${criterion}: a coluna Evidência da seção 12 diz "${rows[criterion].evidence}"; ela precisa trazer Passed (ou começar por Aprovado, Aprovada ou Passou) seguido do comando e do resultado.`
    : `${criterion}: nenhuma linha da tabela da seção 12 cita este cenário na coluna Cenário BDD.`);
  let attested = false;
  if (attestationPath) {
    attested = true;
    let attestation = {};
    try { attestation = JSON.parse(await readFile(attestationPath, "utf8")); } catch (error) { errors.push(`atestação inválida: ${error instanceof Error ? error.message : String(error)}`); }
    const slug = /^\|\s*Slug\s*\|\s*(\S+)\s*\|\s*$/imu.exec(text)?.[1] ?? "";
    const name = `acceptance:${slug}`;
    if (attestation.schema_version !== 2) errors.push("atestação exige schema_version 2");
    if (attestation.result !== "passed") errors.push("atestação não possui result passed");
    const matches = Array.isArray(attestation.checks) ? attestation.checks.filter((check) => check && typeof check === "object" && check.name === name) : [];
    if (matches.length !== 1) errors.push(`${name}: check atestado ausente ou duplicado`);
    else {
      const check = matches[0];
      if (check.status !== "passed" || check.code !== 0) errors.push(`${name}: check atestado não passou`);
      let detail = {};
      try { detail = JSON.parse(String(check.detail ?? "")); } catch { errors.push(`${name}: detail não contém JSON válido`); }
      if (detail.result !== "passed" || detail.missing || !Array.isArray(detail.criteria) || [...detail.criteria].sort().join(",") !== criteria.join(",")) errors.push(`${name}: cobertura atestada dos ACs diverge`);
    }
  }
  return { schema_version: 1, result: !missing.length && !errors.length ? "passed" : "failed", criteria, results: rows, missing: [...new Set(errors.length && !missing.length ? criteria : missing)].sort(), attested, errors, hints };
}
try {
  const args = parse(process.argv.slice(2));
  const spec = resolve(args.positional[0]); const root = resolve(args.positional[1]);
  if (!(await stat(spec)).isFile() || !(await stat(root)).isDirectory()) throw new Error("spec ou raiz inexistente.");
  const payload = await analyze(await readFile(spec, "utf8"), args.attestation ? resolve(args.attestation) : undefined);
  if (args.json) console.log(JSON.stringify(payload, null, 2));
  else { console.log(`QA: ${payload.result.toUpperCase()}`); if (payload.missing.length) console.log(`AC SEM RESULTADO: ${payload.missing.join(", ")}`); payload.hints.forEach((hint) => console.log(`DICA: ${hint}`)); payload.errors.forEach((error) => console.log(`ERRO: ${error}`)); }
  process.exitCode = payload.result === "passed" ? 0 : 1;
} catch (error) { console.error(`ERRO: ${error instanceof Error ? error.message : String(error)}`); process.exitCode = 2; }
