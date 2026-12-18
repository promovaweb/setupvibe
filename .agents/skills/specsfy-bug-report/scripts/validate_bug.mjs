#!/usr/bin/env node
/**
 * Confere um `bug.md` contra o padrão do bug report (`templates/Bug.md`).
 *
 * Uso:
 *   node validate_bug.mjs <bug> [--project <raiz>] [--stage report|triage] [--json]
 *
 * `<bug>` aceita o número (`3`), o id (`BUG-0003`), o nome da pasta, o caminho
 * da pasta ou o caminho do `bug.md`. Sem `--project`, a raiz é o diretório
 * atual. O estágio `report` (padrão) cobra as seções de quem reporta; o
 * estágio `triage` cobra também `Hipótese de causa` e `Área suspeita`. A
 * linha opcional `Tags: a, b`, logo abaixo do H1, é conferida em todo estágio:
 * uma só, sem tag vazia nem repetida; bug sem tags não tem a linha.
 *
 * Saída: 0 quando o bug segue o padrão, 1 quando há erro, 2 para uso
 * inválido. O script só lê: não grava nada.
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

/** Seções que todo bug report precisa ter preenchidas. */
export const REPORT_SECTIONS = ["Descrição", "Passos para reproduzir", "Esperado", "Obtido", "Frequência", "Impacto", "Critério de correção"];
/** Seções que a triagem acrescenta. */
export const TRIAGE_SECTIONS = ["Hipótese de causa", "Área suspeita"];
/** Seções recomendadas: ausentes viram aviso. */
export const RECOMMENDED_SECTIONS = ["Ambiente", "Evidências"];
/** Começos aceitos para a Frequência. */
export const FREQUENCIES = ["sempre", "às vezes", "as vezes", "uma vez"];
const EMPTY = "_Não informado._";
const ATTACHMENT_EXTENSIONS = /\.(png|jpe?g|gif|webp|log|txt|json)$/iu;
/** Files of the bug folder itself, never attachments. */
const OWN_FILES = new Set(["bug.json", "bug.md"]);

/** Linha de tags do `bug.md`, logo abaixo do H1: `Tags: agenda, fuso`. */
const TAGS_LINE = /^tags:\s*(.*?)\s*$/iu;

/**
 * Divide o Markdown em título (H1), linhas de tags (antes da primeira seção)
 * e seções (H2), na ordem. Cada linha de tags guarda o valor e se veio antes
 * do H1.
 */
export function parseBug(text) {
  let title = null;
  const sections = new Map();
  const tags = [];
  let current = null;
  let fence = false;
  for (const line of text.split(/\r?\n/u)) {
    if (/^\s*(```|~~~)/u.test(line)) fence = !fence;
    if (!fence) {
      const h1 = /^#\s+(.+?)\s*$/u.exec(line);
      if (h1 && title === null) { title = h1[1]; current = null; continue; }
      const h2 = /^##\s+(.+?)\s*$/u.exec(line);
      if (h2) { current = h2[1].trim(); sections.set(current, []); continue; }
      const tagLine = current === null ? TAGS_LINE.exec(line) : null;
      if (tagLine) { tags.push({ value: tagLine[1], beforeTitle: title === null }); continue; }
    }
    if (current) sections.get(current).push(line);
  }
  const body = new Map([...sections].map(([name, lines]) => [name, lines.join("\n").trim()]));
  return { title, tags, sections: body };
}

/**
 * Confere a linha `Tags:`: no máximo uma, logo abaixo do H1, com tags
 * separadas por vírgula, sem tag vazia nem repetida (sem diferenciar
 * maiúsculas). Bug sem tags não tem a linha.
 */
export function checkTags(tags) {
  const errors = [];
  if (tags.length > 1) errors.push("a linha `Tags:` aparece mais de uma vez: junte as tags numa só linha");
  for (const line of tags) {
    if (line.beforeTitle) errors.push("a linha `Tags:` fica logo abaixo do H1, não antes dele");
    if (!line.value.trim()) { errors.push("a linha `Tags:` está vazia: bug sem tags não tem a linha"); continue; }
    const items = line.value.split(",").map((item) => item.trim());
    if (items.some((item) => !item)) errors.push("tag vazia na linha `Tags:`: separe as tags com uma vírgula só");
    const seen = new Set();
    for (const item of items.filter(Boolean)) {
      const key = item.toLocaleLowerCase("pt-BR");
      if (seen.has(key)) errors.push(`tag repetida na linha \`Tags:\`: ${item}`);
      seen.add(key);
    }
  }
  return errors;
}

function filled(value) {
  return Boolean(value && value.trim() && value.trim() !== EMPTY);
}

function sectionOf(sections, name) {
  for (const [key, value] of sections) if (key.toLowerCase() === name.toLowerCase()) return value;
  return undefined;
}

/** Confere o texto de um bug e devolve erros e avisos. */
export function checkBug(text, { stage = "report", attachments = null } = {}) {
  const errors = [];
  const warnings = [];
  const { title, tags, sections } = parseBug(text);
  const heading = title ? /^(BUG-\d{4,})\s+[—-]\s+(.+)$/u.exec(title) : null;
  if (!heading) errors.push("o H1 precisa ser `# BUG-NNNN — <título>`");
  else if (heading[2].length > 80) warnings.push(`título com ${heading[2].length} caracteres: prefira até 80, curto e observável`);
  errors.push(...checkTags(tags));
  const required = stage === "triage" ? [...REPORT_SECTIONS, ...TRIAGE_SECTIONS] : REPORT_SECTIONS;
  for (const name of required) {
    const value = sectionOf(sections, name);
    if (value === undefined) errors.push(`seção ausente: ## ${name}`);
    else if (!filled(value)) errors.push(`seção vazia: ## ${name}`);
  }
  for (const name of RECOMMENDED_SECTIONS) {
    if (!filled(sectionOf(sections, name))) warnings.push(`seção recomendada sem conteúdo: ## ${name}`);
  }
  const steps = sectionOf(sections, "Passos para reproduzir");
  if (filled(steps) && !/^\s*1\.\s+\S/mu.test(steps)) errors.push("os passos para reproduzir precisam ser uma lista numerada que começa em `1.`");
  const frequency = sectionOf(sections, "Frequência");
  if (filled(frequency) && !FREQUENCIES.some((word) => frequency.trim().toLowerCase().startsWith(word))) {
    errors.push("a frequência começa por `Sempre`, `Às vezes` ou `Uma vez`");
  }
  const expected = sectionOf(sections, "Esperado");
  const actual = sectionOf(sections, "Obtido");
  if (filled(expected) && filled(actual) && expected.trim() === actual.trim()) errors.push("Esperado e Obtido têm o mesmo texto");
  if (attachments) {
    const cited = new Set();
    for (const name of ["Evidências", "Anexos"]) {
      const value = sectionOf(sections, name) ?? "";
      for (const match of value.matchAll(/`([^`\s/]+)`|attachments\/([^)\s]+)/gu)) {
        const file = match[1] ?? match[2];
        if (ATTACHMENT_EXTENSIONS.test(file) && !OWN_FILES.has(file)) cited.add(file);
      }
    }
    for (const file of cited) if (!attachments.includes(file)) errors.push(`anexo citado sem arquivo em attachments/: ${file}`);
  }
  return { status: errors.length ? "failed" : "passed", errors, warnings };
}

/** Resolve `<bug>` para o caminho do `bug.md`. */
export function resolveBugFile(root, identifier) {
  const direct = resolve(root, identifier);
  if (existsSync(direct)) {
    if (statSync(direct).isDirectory()) return join(direct, "bug.md");
    return direct;
  }
  const bugs = join(root, "specs", "bugs");
  if (!existsSync(bugs)) return null;
  const number = /^(?:BUG-)?(\d+)$/iu.exec(identifier.trim());
  for (const folder of readdirSync(bugs).sort()) {
    if (folder === identifier) return join(bugs, folder, "bug.md");
    const own = /^BUG-(\d+)/u.exec(folder);
    if (number && own && Number(own[1]) === Number(number[1])) return join(bugs, folder, "bug.md");
  }
  return null;
}

function usage(message) {
  process.stderr.write(`${message}\nUso: validate_bug.mjs <bug> [--project <raiz>] [--stage report|triage] [--json]\n`);
  process.exit(2);
}

/** Ponto de entrada do CLI. */
export function main(args = process.argv.slice(2)) {
  let project = process.cwd();
  let stage = "report";
  let json = false;
  const positionals = [];
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--json") json = true;
    else if (arg === "--project") project = args[++index] ?? usage("--project precisa de um caminho");
    else if (arg === "--stage") stage = args[++index] ?? usage("--stage precisa de report ou triage");
    else if (arg.startsWith("--")) usage(`opção desconhecida: ${arg}`);
    else positionals.push(arg);
  }
  if (positionals.length !== 1) usage("informe um bug");
  if (!["report", "triage"].includes(stage)) usage(`estágio inválido: ${stage}`);
  const root = resolve(project);
  const file = resolveBugFile(root, positionals[0]);
  if (!file || !existsSync(file)) usage(`bug não encontrado: ${positionals[0]}`);
  const dir = dirname(file);
  const attachmentDir = join(dir, "attachments");
  const attachments = existsSync(attachmentDir) ? readdirSync(attachmentDir) : [];
  const result = { bug: basename(dir), path: file, stage, ...checkBug(readFileSync(file, "utf8"), { stage, attachments }) };
  if (json) process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  else {
    process.stdout.write(`${result.status === "passed" ? "PASSED" : "FAILED"}: ${result.bug} (${stage})\n`);
    for (const item of result.errors) process.stdout.write(`  erro: ${item}\n`);
    for (const item of result.warnings) process.stdout.write(`  aviso: ${item}\n`);
  }
  return result.status === "passed" ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main();
