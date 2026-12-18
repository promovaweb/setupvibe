/**
 * Confere a separação do banco de testes e recusa comandos que podem apagar
 * estruturas ou registros antes que uma skill execute testes ou migrations.
 */

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { parseEnv as parseDotenv } from "node:util";
import { readLaravelManifests } from "./inspect_interface.mjs";

const arguments_ = process.argv.slice(2);
const value = (flag) => {
  const index = arguments_.indexOf(flag);
  return index >= 0 ? arguments_[index + 1] : undefined;
};
const project = resolve(value("--project") ?? ".");
const command = value("--command") ?? "";
const json = arguments_.includes("--json");

const destructiveCommands = [
  /\bmigrate:(?:fresh|refresh|reset|rollback)\b/iu,
  /\bdb:wipe\b/iu,
  /\bschema:drop\b/iu,
  /\bprisma\s+migrate\s+reset\b/iu,
  /\b(?:rails|rake)\s+db:(?:drop|reset|setup)\b/iu,
  /\bmanage\.py\s+flush\b/iu,
  /\bdoctrine(?::|\s+)schema(?::|\s+)drop\b/iu,
  /\bsequelize\s+db:drop\b/iu,
  /\btypeorm\s+schema:drop\b/iu,
  /\bdrizzle-kit\s+drop\b/iu,
  /\bdropDatabase\s*\(/u,
  /\bDROP\s+(?:DATABASE|SCHEMA|TABLE)\b/iu,
  /\bTRUNCATE(?:\s+TABLE)?\b/iu,
  /--force-reset\b/iu,
];
const destructiveMigrationSource = [
  /->drop(?:IfExists|Column|ConstrainedForeignId|Foreign|Index|Primary|Unique)?\s*\(/u,
  /Schema::drop(?:IfExists)?\s*\(/u,
  /\bDROP\s+(?:DATABASE|SCHEMA|TABLE|COLUMN)\b/iu,
  /\bTRUNCATE(?:\s+TABLE)?\b/iu,
];
const destructiveTestTraits = /\b(?:RefreshDatabase|DatabaseMigrations)\b/u;
const testCommands = {
  php: /\b(?:artisan\s+test|pest|phpunit|composer\s+(?:test|ci))\b/iu,
  go: /\bgo\s+test\b/iu,
  rust: /\bcargo\s+(?:test|nextest)\b/iu,
};
const migrationCommands = {
  php: /\b(?:artisan\s+migrate|migrate\s+--)/iu,
  go: /\b(?:laravel|go\s+run\s+\.)\s+migrate\b/iu,
  rust: /\b(?:laravel|cargo\s+run\s+--)\s+migrate\b/iu,
};
const isolationOptions = {
  go: {
    file: "tests/tests.go",
    option: "laraveltest.RefreshDatabase",
    pattern: /\blaraveltest\s*\.\s*RefreshDatabase\b/u,
  },
  rust: {
    file: "src/testing.rs",
    option: ".refresh_database()",
    pattern: /\.\s*refresh_database\s*\(\s*\)/u,
  },
};

const errors = [];
const ignored = [];
const findings = [];

/** Normalização do destino do banco; precisa existir antes da primeira inspeção. */
const DRIVER_ALIASES = { postgres: "pgsql", postgresql: "pgsql", mariadb: "mysql", mysql2: "mysql", sqlite3: "sqlite", mssql: "sqlsrv" };
const DEFAULT_PORTS = { pgsql: "5432", mysql: "3306", sqlsrv: "1433" };
const LOCAL_HOSTS = new Set(["", "localhost", "127.0.0.1", "::1", "[::1]"]);
/** Banco que o Laravel usa quando a URL não define um; os dois lados caem no mesmo padrão. */
const DEFAULT_DATABASE = "(banco padrão do Laravel)";
const ignoredProjectDirectories = new Set(["node_modules", "target", "vendor", "dist"]);
const cargoString = String.raw`"(?:\\.|[^"\\\r\n])*"|'[^'\r\n]*'`;

if (!existsSync(project)) {
  errors.push(`projeto não encontrado: ${project}`);
} else {
  for (const pattern of destructiveCommands) {
    if (pattern.test(command)) {
      ignored.push("o comando informado pode apagar estruturas ou registros");
      break;
    }
  }

  await inspectCommandAlias();

  if (existsSync(join(project, "artisan"))) {
    await inspectLaravelEnvironment();
    if (!command) await inspectLaravelTests("pending");
    else if (isTestCommand(command, "php")) await inspectLaravelTests("ignored");
    if (isMigrationCommand(command, "php")) await inspectLaravelMigrations();
  } else {
    const cargo = await readCargo(project);
    const local = await nativeRunners(project, cargo);
    const projects = local.length ? [{ directory: project, cargo, runners: local }] :
      await Promise.all((await nestedProjects(project, cargo)).map(async (directory) => {
        const cargo = await readCargo(directory);
        return { directory, cargo, runners: await nativeRunners(directory, cargo) };
      }));
    const matches = (runner) => isTestCommand(command, runner) || isMigrationCommand(command, runner);
    const selectRunner = projects.some(({ runners }) => runners.some(matches));
    for (const { directory, cargo, runners } of projects) {
      for (const runner of runners) {
        if (!selectRunner || matches(runner)) await inspectLaravelIsolation(directory, runner, cargo);
      }
    }
  }
}

const status = ignored.length ? "ignored" : errors.length ? "pending" : "safe";
const payload = {
  status,
  project,
  command_checked: Boolean(command),
  errors,
  ignored,
  findings,
};

if (json) {
  console.log(JSON.stringify(payload, null, 2));
} else {
  console.log(`Proteção do banco: ${status.toUpperCase()}`);
  for (const message of errors) console.log(`PENDENTE: ${message}`);
  for (const message of ignored) console.log(`IGNORADO: ${message}`);
}
process.exitCode = status === "safe" ? 0 : status === "ignored" ? 3 : 1;

async function nativeRunners(directory, cargo) {
  const { go } = await readLaravelManifests(directory);
  const rust = ["dependencies", "dev-dependencies", "build-dependencies"].some((section) =>
    cargoDependency(cargo, section) !== undefined);
  return [...(go.laravel ? ["go"] : []), ...(rust ? ["rust"] : [])];
}

async function directoryEntries(directory) {
  try {
    return await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") return [];
    throw error;
  }
}

async function projectDirectories(root) {
  return (await directoryEntries(root))
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith(".") && !ignoredProjectDirectories.has(entry.name))
    .map((entry) => join(root, entry.name));
}

/** Combina projetos até dois níveis de profundidade com os membros do workspace Cargo. */
async function nestedProjects(root, cargo) {
  const children = await projectDirectories(root);
  const nested = new Set([...children, ...(await Promise.all(children.map(projectDirectories))).flat()]);
  for (const member of cargoArray(cargoField(cargo.get("workspace"), "members"))) {
    const wildcard = member.endsWith("/*");
    const path = wildcard ? member.slice(0, -2) : member;
    if (isAbsolute(path) || /[*?\[\]]/u.test(path)) continue;
    const segments = relative(root, resolve(root, path)).split(sep).filter(Boolean);
    let directory = root;
    for (const segment of segments) {
      const child = join(directory, segment);
      if (!(await projectDirectories(directory)).includes(child)) break;
      directory = child;
    }
    if (directory !== resolve(root, path)) continue;
    if (wildcard) {
      for (const child of await projectDirectories(directory)) nested.add(child);
    } else if (directory !== root) {
      nested.add(directory);
    }
  }
  return [...nested].sort();
}

/** Lê as tabelas Cargo necessárias ao gate usando apenas módulos padrão do Node. */
async function readCargo(directory) {
  const source = await readFile(join(directory, "Cargo.toml"), "utf8").catch(() => "");
  const contents = source.replace(
    new RegExp(`"""[^]*?"""|'''[^]*?'''|${cargoString}|#[^\\r\\n]*`, "gu"),
    (token) => token.startsWith("#") || token.startsWith('"""') || token.startsWith("'''") ? "" : token,
  );
  const sections = contents.split(/^[ \t]*\[\[?([^\]\r\n]+)\]\]?[ \t]*\r?$/mu);
  const tables = new Map();
  for (let index = 1; index < sections.length; index += 2) {
    const name = sections[index].split(".").map((part) => unquote(part.trim())).join(".");
    tables.set(name, sections[index + 1]);
  }
  return tables;
}

/** Lê strings, arrays e tabelas inline sem confundir separadores dentro de aspas. */
function cargoField(source, name) {
  if (!source) return undefined;
  const key = `(?:${cargoString}|[\\w-]+)`;
  const value = String.raw`${cargoString}|\[(?:${cargoString}|[^\]"'])*\]|\{(?:${cargoString}|[^}"'])*\}|true\b|false\b`;
  const fields = new RegExp(String.raw`(?:^|[,{])[ \t]*(${key}(?:[ \t]*\.[ \t]*${key})*)[ \t]*=[ \t]*(${value})`, "gmu");
  for (const [, rawKey, rawValue] of source.matchAll(fields)) {
    if (rawKey.split(".").map((part) => unquote(part.trim())).join(".") === name) return rawValue;
  }
  return undefined;
}

function cargoArray(value) {
  if (!value?.startsWith("[")) return [];
  return [...value.matchAll(new RegExp(cargoString, "gu"))].map(([item]) => decodeCargoString(item));
}

function decodeCargoString(value) {
  if (!value?.startsWith('"')) return value && unquote(value);
  try {
    return JSON.parse(value);
  } catch {
    return unquote(value);
  }
}

function cargoDependency(tables, section) {
  const table = tables.get(section);
  const inline = cargoField(table, "laravel-rust");
  const dedicated = tables.get(`${section}.laravel-rust`);
  const field = (name) => cargoField(dedicated ?? inline, name) ?? cargoField(table, `laravel-rust.${name}`);
  const inherits = field("workspace") === "true";
  const features = cargoArray(field("features"));
  if (inline !== undefined || dedicated !== undefined || inherits || features.length) {
    return { inherits, features };
  }
  return undefined;
}

async function cargoEnablesDatabase(directory, cargo) {
  const dependency = cargoDependency(cargo, "dependencies");
  const databaseFeature = (feature) => feature.startsWith("database-");
  if (dependency?.features.some(databaseFeature)) return true;
  if (!dependency?.inherits) return false;

  const explicit = decodeCargoString(cargoField(cargo.get("package"), "workspace"));
  let current = explicit ? resolve(directory, explicit) : directory;
  for (;;) {
    const tables = current === directory ? cargo : await readCargo(current);
    if ([...tables.keys()].some((section) => section === "workspace" || section.startsWith("workspace."))) {
      return cargoDependency(tables, "workspace.dependencies")?.features.some(databaseFeature) ?? false;
    }
    const parent = dirname(current);
    if (explicit || current === parent) return false;
    current = parent;
  }
}

/** Verifica os sinais de banco e a opção de isolamento no projeto selecionado. */
async function inspectLaravelIsolation(directory, runner, cargo) {
  const testingPath = join(directory, ".env.testing");
  const envPath = await isFile(testingPath) ? testingPath : join(directory, ".env");
  const migrations = await directoryEntries(join(directory, "database", "migrations"));
  const extension = runner === "go" ? ".go" : ".rs";
  const hasMigration = migrations.some((entry) => entry.isFile() && entry.name.endsWith(extension) &&
    (runner !== "go" || entry.name !== "migrations.go"));
  const environment = await isFile(envPath) ? parseDotenv(await readFile(envPath, "utf8")) : {};
  if (!environment.DATABASE_URL?.trim() && !process.env.DATABASE_URL?.trim() && !hasMigration &&
    !(runner === "rust" && await cargoEnablesDatabase(directory, cargo))) return;

  const { file, option, pattern } = isolationOptions[runner];
  const sourcePath = join(directory, file);
  const source = await readFile(sourcePath, "utf8").catch(() => "");
  const code = testSourceCode(source, runner === "rust");
  if (!pattern.test(code)) {
    const location = relative(project, sourcePath).split(sep).join("/");
    errors.push(`${location} precisa habilitar ${option} para isolar o banco de testes`);
  }
}

/** Descarta strings e comentários antes de procurar a opção de isolamento. */
function testSourceCode(source, nestedComments) {
  const tokens = /r(#+)"[^]*?"\1|"(?:\\[^]|[^"\\])*"|'(?:\\.|[^'\\\r\n])'|`[^`]*`|\/\*|\/\/[^\r\n]*/gu;
  const comment = /\/\*|\*\//gu;
  let code = "";
  let cursor = 0;
  for (let token = tokens.exec(source); token; token = tokens.exec(source)) {
    code += source.slice(cursor, token.index) + " ";
    if (token[0] === "/*") {
      let depth = 1;
      comment.lastIndex = tokens.lastIndex;
      while (depth > 0) {
        const marker = comment.exec(source);
        if (!marker) {
          tokens.lastIndex = source.length;
          break;
        }
        tokens.lastIndex = comment.lastIndex;
        if (marker[0] === "*/") depth--;
        else if (nestedComments) depth++;
      }
    }
    cursor = tokens.lastIndex;
  }
  return code + source.slice(cursor);
}

async function isFile(path) {
  return (await stat(path).catch(() => undefined))?.isFile() ?? false;
}

/** Exige um destino explícito de teste diferente do banco usado pelo .env. */
async function inspectLaravelEnvironment() {
  const developmentPath = join(project, ".env");
  const testingPath = join(project, ".env.testing");
  if (!existsSync(testingPath)) {
    errors.push("Laravel exige .env.testing antes de executar qualquer teste");
    return;
  }

  const development = existsSync(developmentPath)
    ? parseEnv(await readFile(developmentPath, "utf8"))
    : new Map();
  const testing = parseEnv(await readFile(testingPath, "utf8"));

  if (testing.get("APP_ENV") !== "testing") {
    errors.push(".env.testing precisa declarar APP_ENV=testing");
  }
  if (!testing.get("DB_DATABASE") && !testing.get("DB_URL")) {
    errors.push(
      ".env.testing precisa declarar DB_DATABASE ou DB_URL sem herdar o .env",
    );
    return;
  }
  const testingTarget = databaseTarget(testing, development);
  const developmentTarget = databaseTarget(development);
  if (developmentTarget && testingTarget === developmentTarget) {
    errors.push(".env.testing aponta para o banco de desenvolvimento");
  }
}

/** Recusa traits Laravel que recriam migrations durante a inicialização. */
async function inspectLaravelTests(mode = "pending") {
  const tests = join(project, "tests");
  if (!existsSync(tests)) return;
  const target = mode === "ignored" ? ignored : errors;
  for (const path of await regularFiles(tests)) {
    if (!path.endsWith(".php")) continue;
    const source = await readFile(path, "utf8");
    const location = relative(project, path).split(sep).join("/");
    let inBlockComment = false;
    for (const [index, rawLine] of source.split(/\r?\n/u).entries()) {
      let line = rawLine;
      if (inBlockComment) {
        const end = line.indexOf("*/");
        if (end < 0) continue;
        line = line.slice(end + 2);
        inBlockComment = false;
      }
      line = line.replace(/\/\*[\s\S]*?\*\//gu, " ");
      const blockStart = line.indexOf("/*");
      if (blockStart >= 0) {
        line = line.slice(0, blockStart);
        inBlockComment = true;
      }
      line = line.replace(/(?:\/\/|#)[^\r\n]*/gu, "");
      const match = destructiveTestTraits.exec(line);
      if (match) {
        const trait = match[1] ?? match[0];
        const lineNumber = index + 1;
        findings.push({ file: location, line: lineNumber, trait });
        target.push(
          `${location}:${lineNumber} usa ${trait}, que pode recriar o banco`,
        );
      }
    }
  }
}

/** Confere remoções somente nas migrations que o banco separado ainda não executou. */
async function inspectLaravelMigrations() {
  const migrations = join(project, "database", "migrations");
  if (!existsSync(migrations)) return;
  const destructive = [];
  for (const path of await regularFiles(migrations)) {
    const up = migrationMethod(await readFile(path, "utf8"), "up", "down");
    if (destructiveMigrationSource.some((pattern) => pattern.test(up))) destructive.push(path);
  }
  if (!destructive.length || errors.length || ignored.length) return;
  const environments = [...command.matchAll(/--env(?:=|\s+)([\w-]+)/gu)].map((match) => match[1]);
  if (!environments.length || environments.some((environment) => environment !== "testing") || /--(?:database|path|realpath)\b/u.test(command)) {
    errors.push("a consulta de migrations exige --env=testing e a conexão e os caminhos padrão");
    return;
  }
  if (existsSync(join(project, "bootstrap", "cache", "config.php"))) {
    errors.push("o cache de configuração precisa ser reconciliado com o banco de teste para consultar migrations");
    return;
  }
  // Consulta somente leitura, com argumentos fixos. O texto recebido nunca vira código de shell.
  const status = spawnSync("php", ["artisan", "migrate:status", "--env=testing", "--no-ansi"], {
    cwd: project, encoding: "utf8", timeout: 15_000, maxBuffer: 1_000_000,
  });
  if (status.status !== 0) {
    errors.push("não foi possível consultar o estado das migrations no banco de teste");
    return;
  }
  // Uma consulta sem estados mantém a recusa histórica das migrations destrutivas.
  if (!status.stdout.trim()) {
    ignored.push("a consulta não informou estados; as migrations que podem apagar registros permanecem recusadas");
    return;
  }
  for (const path of destructive) {
    const name = basename(path, ".php");
    const line = status.stdout.split(/\r?\n/u).find((row) => row.trimStart().startsWith(name + " "));
    if (line && /\bRan\s*$/u.test(line)) continue;
    if (line && /\bPending\s*$/u.test(line)) ignored.push(basename(path) + " está pendente e contém uma alteração que pode apagar registros");
    else errors.push("estado da migration não confirmado: " + basename(path));
  }
}

/** Isola o corpo executado pelo avanço da migration e desconsidera o rollback. */
function migrationMethod(source, method, nextMethod) {
  const start = source.search(new RegExp(`public\\s+function\\s+${method}\\s*\\(`, "u"));
  if (start < 0) return source;
  const tail = source.slice(start);
  const next = tail.search(
    new RegExp(`public\\s+function\\s+${nextMethod}\\s*\\(`, "u"),
  );
  return next < 0 ? tail : tail.slice(0, next);
}

/** Lê arquivos pequenos de uma árvore sem seguir links simbólicos. */
async function regularFiles(root) {
  const found = [];
  const pending = [root];
  while (pending.length) {
    const directory = pending.pop();
    if (!directory) continue;
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) pending.push(path);
      else if (entry.isFile() && (await stat(path)).size <= 2_000_000) found.push(path);
    }
  }
  return found.sort();
}

/** Interpreta somente pares chave-valor; valores nunca são incluídos na saída. */
function parseEnv(source) {
  const result = new Map();
  for (const line of source.split(/\r?\n/u)) {
    const match = /^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/u.exec(line);
    if (!match) continue;
    result.set(match[1], unquote(match[2]));
  }
  return result;
}

/** Produz uma identidade comparável sem revelar credenciais ou nomes na saída. */
function databaseTarget(environment, fallback = new Map()) {
  const get = (name) => environment.get(name) ?? fallback.get(name);
  const target = {
    driver: get("DB_CONNECTION") ?? "",
    host: get("DB_HOST") ?? "",
    port: get("DB_PORT") ?? "",
    database: get("DB_DATABASE") ?? "",
  };
  const url = get("DB_URL");
  if (url) {
    // Segue o ConfigurationUrlParser do Laravel: os componentes da URL
    // prevalecem sobre os campos DB_* e os parâmetros da query prevalecem
    // sobre os componentes. Usuário e senha ficam fora da identidade.
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      return `url:${url}`;
    }
    const path = decodeURIComponent(parsed.pathname);
    Object.assign(target, Object.fromEntries(Object.entries({
      driver: parsed.protocol.replace(/:$/u, ""),
      host: decodeURIComponent(parsed.hostname),
      port: parsed.port,
      database: path && path !== "/" ? path.slice(1) : "",
    }).filter(([, value]) => value)));
    for (const key of ["driver", "host", "port", "database"]) {
      const value = parsed.searchParams.get(key);
      if (value) target[key] = value;
    }
    // Sem banco na URL nem nos campos, o Laravel usa o banco padrão da
    // configuração; os dois arquivos nessa condição apontam para o mesmo banco.
    if (!target.database) target.database = DEFAULT_DATABASE;
  }
  if (!target.database) return "";
  const driver = DRIVER_ALIASES[target.driver.toLowerCase()] ?? target.driver.toLowerCase();
  const host = LOCAL_HOSTS.has(target.host.toLowerCase()) ? "localhost" : target.host.toLowerCase();
  return [driver, host, target.port || DEFAULT_PORTS[driver] || "", target.database].join("|");
}

/** Confere o conteúdo do alias de pacote acionado pelo comando informado. */
async function inspectCommandAlias() {
  const aliases = [];
  const composerMatch = /\bcomposer\s+(?:run\s+)?([\w:-]+)/iu.exec(command);
  if (composerMatch && !["install", "update", "require"].includes(composerMatch[1])) {
    aliases.push([join(project, "composer.json"), composerMatch[1]]);
  }
  const packageMatch = /\b(?:npm|pnpm|yarn|bun)(?:\s+run)?\s+([\w:-]+)/iu.exec(command);
  if (packageMatch) aliases.push([join(project, "package.json"), packageMatch[1]]);

  for (const [manifest, name] of aliases) {
    if (!existsSync(manifest)) continue;
    try {
      const parsed = JSON.parse(await readFile(manifest, "utf8"));
      const body = parsed.scripts?.[name];
      const source = Array.isArray(body) ? body.join("\n") : body;
      if (
        typeof source === "string" &&
        destructiveCommands.some((pattern) => pattern.test(source))
      ) {
        ignored.push(`o script ${name} pode apagar estruturas ou registros`);
      }
    } catch {
      errors.push(`não foi possível conferir o script ${name} em ${basename(manifest)}`);
    }
  }
}

function unquote(input) {
  if (
    input.length >= 2 &&
    ((input.startsWith('"') && input.endsWith('"')) ||
      (input.startsWith("'") && input.endsWith("'")))
  ) {
    return input.slice(1, -1);
  }
  return input;
}

/** Reconhece um comando de teste do framework indicado. */
function isTestCommand(input, runner) {
  return testCommands[runner].test(input);
}

/** Reconhece um comando de migration do framework indicado. */
function isMigrationCommand(input, runner) {
  return migrationCommands[runner].test(input);
}
