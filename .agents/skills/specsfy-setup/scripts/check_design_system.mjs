#!/usr/bin/env node
/**
 * Confere o `DESIGNSYSTEM.MD` de um projeto contra a base do Specsfy.
 *
 * Uso:
 *   node check_design_system.mjs [--project <raiz>] [--file <arquivo>] [--template <arquivo>] [--json]
 *
 * Sem `--file`, lê `<raiz>/DESIGNSYSTEM.MD`. Sem `--template`, compara com
 * `.specsfy/templates/custom/DESIGNSYSTEM.MD` ou, na falta dele, com
 * `.specsfy/templates/DESIGNSYSTEM.MD`; sem nenhum dos dois, a comparação com
 * a base fica de fora.
 *
 * Erros (status `FAIL`): seção obrigatória ausente, bloco `Tema do projeto`
 * ausente, campo do tema ausente, vazio ou com `A preencher`.
 * Aviso de reconciliação (`reconcile: true`): a base registrada em
 * `Classificação` é anterior à do template, ou o template tem seções que o
 * projeto ainda não tem. A reconciliação é feita pela skill `specsfy-setup`.
 *
 * Saída: 0 quando passa, 1 quando há erro, 2 para uso inválido. O script só
 * lê: não grava nada.
 */

import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

/** Seções que todo design system de projeto precisa ter. */
export const REQUIRED_SECTIONS = [
  "Classificação",
  "Política de direção",
  "Tema do projeto",
  "Componentes e exemplos adotados",
  "CRUD canônico",
  "Estados e mensagens",
  "Revisão visual obrigatória",
  "Exceções da entrega",
  "Histórico",
];

/** Campos do bloco `Tema do projeto`, preenchidos no setup. */
export const THEME_FIELDS = [
  "Marca",
  "Tipo de produto",
  "Clima",
  "Cor base",
  "Harmonia",
  "Primária no claro",
  "Primária no escuro",
  "Neutros",
  "Estados",
  "Fonte de títulos",
  "Fonte de texto",
  "Fonte mono",
  "Raio base",
  "Densidade",
  "Modo",
  "Arquivo de tokens",
];

const PENDING = /^(a preencher|pendente|tbd|todo|)$/iu;

/** Lê as seções H2 (fora de blocos de código) e suas linhas. */
export function parseDesignSystem(text) {
  const sections = new Map();
  let current = null;
  let fence = false;
  for (const line of text.split(/\r?\n/u)) {
    if (/^\s*(```|~~~)/u.test(line)) fence = !fence;
    if (!fence) {
      const h2 = /^##\s+(.+?)\s*$/u.exec(line);
      if (h2) { current = h2[1].trim(); sections.set(current, []); continue; }
    }
    if (current) sections.get(current).push(line);
  }
  return { sections };
}

/** Primeira tabela de uma seção como mapa da primeira coluna para as demais. */
function tableRows(lines) {
  const rows = new Map();
  for (const line of lines) {
    if (!/^\s*\|/u.test(line)) { if (rows.size) break; continue; }
    const cells = line.trim().replace(/^\||\|$/gu, "").split("|").map((cell) => cell.trim());
    if (cells.every((cell) => /^:?-{3,}:?$/u.test(cell))) continue;
    if (!rows.has(cells[0])) rows.set(cells[0], cells.slice(1));
  }
  return rows;
}

/** Valor de uma linha de `Classificação`, como `Base do Specsfy`. */
function classification(sections, field) {
  const lines = sections.get("Classificação");
  return lines ? tableRows(lines).get(field)?.[0] : undefined;
}

/** Compara duas versões SemVer simples; negativo quando `a` é anterior. */
function compareVersions(a, b) {
  const pa = String(a).split(".").map(Number);
  const pb = String(b).split(".").map(Number);
  for (let i = 0; i < 3; i += 1) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff) return diff;
  }
  return 0;
}

/**
 * Confere o texto. `template`, opcional, é o texto do template gerenciado,
 * usado para apontar a reconciliação.
 */
export function checkDesignSystem(text, { template } = {}) {
  const errors = [];
  const warnings = [];
  const { sections } = parseDesignSystem(text);
  for (const name of REQUIRED_SECTIONS) if (!sections.has(name)) errors.push(`seção ausente: ${name}`);
  const theme = {};
  if (sections.has("Tema do projeto")) {
    const rows = tableRows(sections.get("Tema do projeto"));
    for (const field of THEME_FIELDS) {
      const cells = rows.get(field);
      if (!cells) { errors.push(`tema: campo ausente: ${field}`); continue; }
      const value = cells[0] ?? "";
      theme[field] = value;
      if (PENDING.test(value)) errors.push(`tema: campo sem valor: ${field}`);
      else if (cells.length > 1 && PENDING.test(cells[1] ?? "")) warnings.push(`tema: origem não registrada: ${field}`);
    }
  }
  const base = classification(sections, "Base do Specsfy") ?? null;
  const designfy = classification(sections, "Designfy de referência") ?? null;
  let reconcile = false;
  let templateBase = null;
  const missingFromTemplate = [];
  if (template) {
    const parsed = parseDesignSystem(template).sections;
    templateBase = classification(parsed, "Base do Specsfy") ?? null;
    if (templateBase && (!base || compareVersions(base, templateBase) < 0)) {
      reconcile = true;
      warnings.push(`base ${base ?? "não registrada"} anterior à do template ${templateBase}`);
    }
    for (const name of parsed.keys()) if (!sections.has(name)) missingFromTemplate.push(name);
    if (missingFromTemplate.length) {
      reconcile = true;
      warnings.push(`seções do template ausentes no projeto: ${missingFromTemplate.join(", ")}`);
    }
  }
  return { status: errors.length ? "FAIL" : "PASS", errors, warnings, reconcile, base, templateBase, designfy, theme, missingFromTemplate };
}

function option(args, name) {
  const index = args.indexOf(`--${name}`);
  if (index < 0) return undefined;
  const value = args[index + 1];
  if (!value || value.startsWith("--")) throw new Error(`--${name} precisa de um valor`);
  return value;
}

/** Ponto de entrada da linha de comando. */
export function main(args = process.argv.slice(2)) {
  let project, file, templatePath;
  try {
    project = resolve(option(args, "project") ?? ".");
    file = resolve(option(args, "file") ?? join(project, "DESIGNSYSTEM.MD"));
    templatePath = option(args, "template");
  } catch (error) {
    console.error(error.message);
    return 2;
  }
  if (!existsSync(file)) {
    const result = { status: "FAIL", errors: [`arquivo ausente: ${file}`], warnings: [], reconcile: false };
    if (args.includes("--json")) console.log(JSON.stringify(result, null, 2));
    else console.log(`FAIL ${file}\n- ${result.errors[0]}`);
    return 1;
  }
  if (!templatePath) {
    templatePath = [join(project, ".specsfy/templates/custom/DESIGNSYSTEM.MD"), join(project, ".specsfy/templates/DESIGNSYSTEM.MD")].find((path) => existsSync(path));
  }
  const template = templatePath && existsSync(templatePath) ? readFileSync(templatePath, "utf8") : undefined;
  const result = { file, template: template ? resolve(templatePath) : null, ...checkDesignSystem(readFileSync(file, "utf8"), { template }) };
  if (args.includes("--json")) console.log(JSON.stringify(result, null, 2));
  else {
    console.log(`${result.status} ${file}`);
    for (const error of result.errors) console.log(`- erro: ${error}`);
    for (const warning of result.warnings) console.log(`- aviso: ${warning}`);
    if (result.reconcile) console.log("RECONCILE: rode a skill specsfy-setup para trazer a base nova sem tocar no tema.");
  }
  return result.status === "PASS" ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main();
