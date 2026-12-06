#!/usr/bin/env node
import { existsSync } from "node:fs";
import { readFile, mkdir, writeFile, readdir } from "node:fs/promises";
import { join, relative, resolve } from "node:path";

const START = "<!-- specsfy:database:start -->"; const END = "<!-- specsfy:database:end -->";
const project = resolve(process.argv.includes("--project") ? process.argv[process.argv.indexOf("--project") + 1] : process.cwd());
async function walk(directory) { const files = []; if (!existsSync(directory)) return files; for (const entry of await readdir(directory, { withFileTypes: true })) { if ([".git", "node_modules", "vendor"].includes(entry.name)) continue; const path = join(directory, entry.name); if (entry.isDirectory()) files.push(...await walk(path)); else files.push(path); } return files; }
const structures = [];
const add = (name, kind, source, fields = [], relations = []) => { const found = structures.find((item) => item.name === name && item.source === source); if (found) { found.fields.push(...fields); found.relations.push(...relations); } else structures.push({ name, kind, source, fields, relations }); };
for (const path of await walk(join(project, "database", "migrations"))) if (path.endsWith(".php")) { const text = await readFile(path, "utf8"); for (const match of text.matchAll(/Schema::(?:create|table)\(\s*['"]([^'"]+)/g)) { const fields = [...text.matchAll(/\$table->([A-Za-z_]\w*)\(\s*['"]([^'"]+)/g)].map((item) => `${item[2]}:${item[1]}`); if (text.includes("$table->id()")) fields.unshift("id:id"); add(match[1], "Tabela", relative(project, path).replaceAll("\\", "/"), fields, fields.filter((item) => /:(foreignId|foreignUuid)$/.test(item)).map((item) => item.split(":")[0])); } }
// Laravel for Go: schema.Create/schema.Table(ctx, "tabela", func(table *schema.Blueprint) { table.Tipo("coluna") ... }).
for (const path of await walk(join(project, "database", "migrations"))) if (path.endsWith(".go")) {
  const text = await readFile(path, "utf8");
  const calls = [...text.matchAll(/schema\.(?:Create|Table)\(\s*\w+\s*,\s*"([^"]+)"/g)];
  calls.forEach((match, index) => {
    const body = text.slice(match.index, calls[index + 1]?.index ?? text.length);
    const fields = [...body.matchAll(/\btable\.([A-Z]\w*)\(\s*"([^"]+)"/g)].filter((item) => !["Index", "Unique", "Primary", "DropColumn", "RenameColumn", "Foreign"].includes(item[1])).map((item) => `${item[2]}:${item[1]}`);
    if (/\btable\.ID\(\s*\)/.test(body)) fields.unshift("id:ID");
    if (/\btable\.Timestamps\(\s*\)/.test(body)) fields.push("created_at:Timestamp", "updated_at:Timestamp");
    add(match[1], "Tabela", relative(project, path).replaceAll("\\", "/"), fields, fields.filter((item) => /:(?:ForeignID|ForeignUUID|ForeignUlid)$/.test(item)).map((item) => item.split(":")[0]));
  });
}
for (const path of await walk(project)) if (path.endsWith(".sql") || path.endsWith(".prisma")) { const text = await readFile(path, "utf8"); const source = relative(project, path).replaceAll("\\", "/"); if (path.endsWith(".sql")) for (const match of text.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?["`]?([\w.]+)["`]?\s*\(([\s\S]*?)\);/gi)) add(match[1], "Tabela SQL", source, match[2].split(",").flatMap((line) => { const part = line.match(/^\s*["`]?(\w+)["`]?\s+([\w()]+)/); return part && !["PRIMARY", "FOREIGN", "CONSTRAINT"].includes(part[1].toUpperCase()) ? [`${part[1]}:${part[2]}`] : []; })); else for (const match of text.matchAll(/model\s+(\w+)\s*\{([\s\S]*?)\}/g)) add(match[1], "Model Prisma", source, match[2].split(/\r?\n/).flatMap((line) => { const item = line.match(/^\s*(\w+)\s+([\w[\]?]+)/); return item ? [`${item[1]}:${item[2]}`] : []; })); }
const target = join(project, ".specsfy", "DATABASE.md"); const existing = existsSync(target) ? await readFile(target, "utf8") : ""; const safe = (value) => String(value).replaceAll("|", "\\|").replaceAll("\n", " ");
const sources = [];
const environment = join(project, ".env.example");
if (existsSync(environment)) {
  const connection = (await readFile(environment, "utf8")).match(/^DB_CONNECTION\s*=\s*([A-Za-z0-9_-]+)/m)?.[1]?.toLowerCase();
  const labels = { pgsql: "PostgreSQL", postgres: "PostgreSQL", postgresql: "PostgreSQL", mysql: "MySQL", mariadb: "MariaDB", sqlite: "SQLite", sqlsrv: "SQL Server" };
  const text = await readFile(environment, "utf8");
  // Laravel for Go e Laravel for Rust declaram o banco pelo esquema de DATABASE_URL.
  const scheme = text.match(/^DATABASE_URL\s*=\s*["']?([A-Za-z0-9+_-]+):/m)?.[1]?.toLowerCase();
  if (connection) sources.push(`| Principal | ${labels[connection] ?? connection} | \`.env.example\` (\`DB_CONNECTION\`) |`);
  else if (scheme) sources.push(`| Principal | ${labels[scheme] ?? scheme} | \`.env.example\` (\`DATABASE_URL\`) |`);
}
sources.push(...[...new Set(structures.map((item) => item.source))].map((source) => `| Estrutura | Schema/migration | \`${source}\` |`));
const sourceRows = sources.join("\n") || "| A confirmar | Nenhuma estrutura reconhecida | A confirmar |";
const tableRows = structures.length ? structures.map((item) => `| ${safe(item.name)} | ${safe(item.kind)} | ${safe([...new Set(item.fields)].join(", ") || "A confirmar")} | ${safe([...new Set(item.relations)].join(", ") || "Não detectadas")} | \`${safe(item.source)}\` |`).join("\n") : "| A confirmar | A confirmar | A confirmar | A confirmar | A confirmar |";
const block = `${START}\n| Fonte | Tecnologia/forma | Evidência |\n| --- | --- | --- |\n${sourceRows}\n\n## Estruturas detectadas\n\n| Estrutura | Tipo | Campos | Relações | Fonte |\n| --- | --- | --- | --- | --- |\n${tableRows}\n${END}`;
const updated = existing.includes(START) && existing.includes(END) ? `${existing.split(START)[0]}${block}${existing.split(END).slice(1).join(END)}`.trimEnd() + "\n" : `${(existing.trim() || "# Banco de dados")}\n\n## Inventário detectado\n\n${block}\n`;
if (updated !== existing) { await mkdir(join(project, ".specsfy"), { recursive: true }); await writeFile(target, updated); console.log(target); }
