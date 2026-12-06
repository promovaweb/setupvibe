#!/usr/bin/env node
/** Resume a stack de interface e as superfícies atuais sem alterar o projeto. */
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const ignored = new Set([".git", "node_modules", "dist", "build", ".next", ".astro", "coverage"]);

/** Dependências de package.json que entram no STACK.md: pacote, camada e tecnologia. */
export const STACK_PACKAGES = [["next", "Framework", "Next.js"], ["astro", "Framework", "Astro"], ["react", "Biblioteca", "React"], ["@inertiajs/react", "Front-end", "Inertia"], ["@inertiajs/vue3", "Front-end", "Inertia"], ["tailwindcss", "Estilo", "Tailwind CSS"], ["vite-plus", "Build", "Vite Plus"], ["vite", "Build", "Vite"], ["storybook", "Componentes", "Storybook"], ["@faker-js/faker", "Dados falsos", "Faker"], ["typescript", "Linguagem", "TypeScript"], ["vitest", "Testes", "Vitest"], ["prisma", "Persistência", "Prisma"], ["@prisma/client", "Persistência", "Prisma Client"], ["drizzle-orm", "Persistência", "Drizzle ORM"]];
export const DRIVER_LABELS = { sqlite: "SQLite", postgres: "PostgreSQL", pgsql: "PostgreSQL", mysql: "MySQL", mariadb: "MariaDB", sqlsrv: "SQL Server" };
/** Drivers de banco do Laravel for Go importados nos arquivos Go da raiz, de bootstrap/ e de config/. */
export async function goDatabaseDrivers(directory) {
  const found = new Map();
  for (const folder of ["", "bootstrap", "config"]) {
    const base = join(directory, folder);
    if (!existsSync(base)) continue;
    for (const entry of await readdir(base, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith(".go")) continue;
      const text = await readFile(join(base, entry.name), "utf8").catch(() => "");
      for (const match of text.matchAll(/"go\.laravel\.com\/db\/(\w+)"/gu)) if (!found.has(match[1])) found.set(match[1], (folder ? `${folder}/` : "") + entry.name);
    }
  }
  return [...found];
}
/** Lê os manifests Go e Rust para a descoberta de stack, interface e banco. */
export async function readLaravelManifests(project) {
  const [go, rust] = await Promise.all([
    readFile(join(project, "go.mod"), "utf8").catch(() => undefined),
    readFile(join(project, "Cargo.toml"), "utf8").catch(() => undefined),
  ]);
  return {
    go: { exists: go !== undefined, laravel: requiresLaravel(go ?? "") },
    rust: { exists: rust !== undefined, laravel: dependsOnLaravel(rust ?? "") },
  };
}

/** Procura o módulo Laravel somente em diretivas require. */
function requiresLaravel(source) {
  let grouped = false;
  for (const raw of source.split(/\r?\n/u)) {
    const line = raw.replace(/\/\/.*$/u, "").trim();
    if (line === ")") grouped = false;
    else if (/^require\s+\($/u.test(line)) grouped = true;
    else {
      const directive = grouped ? line : /^require\s+(.+)$/u.exec(line)?.[1];
      if (directive && /^(?:go\.laravel\.com|"go\.laravel\.com")\s+\S+$/u.test(directive)) return true;
    }
  }
  return false;
}

/** Reconhece a chave da crate nas tabelas de dependências do Cargo. */
function dependsOnLaravel(source) {
  const sections = /^(?:dependencies|dev-dependencies|build-dependencies|workspace\s*\.\s*dependencies)$/u;
  const dependency = /^(?:laravel-rust|"laravel-rust"|'laravel-rust')\s*=/u;
  let inDependencies = false;
  for (const raw of source.split(/\r?\n/u)) {
    const line = raw.trim();
    if (line.startsWith("[")) {
      const section = /^\[\s*([^\]]+?)\s*\]\s*(?:#.*)?$/u.exec(line)?.[1] ?? "";
      inDependencies = sections.test(section);
    } else if (inDependencies && dependency.test(line)) {
      return true;
    }
  }
  return false;
}

async function json(path) {
  try {
    const value = JSON.parse(await readFile(path, "utf8"));
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

/** Lista arquivos de uma superfície do projeto com limite de 80 por raiz. */
async function files(project, path, listed = []) {
  if (!existsSync(path) || listed.length >= 80) return listed;
  for (const entry of await readdir(path, { withFileTypes: true })) {
    if (ignored.has(entry.name) || listed.length >= 80) continue;
    const target = join(path, entry.name);
    if (entry.isDirectory()) await files(project, target, listed);
    else listed.push(relative(project, target).replaceAll("\\", "/"));
  }
  return listed;
}

/** Combina as superfícies existentes sem repetir caminhos. */
async function filesFrom(project, roots) {
  const listed = [];
  for (const candidateRoot of roots) {
    for (const file of await files(project, join(project, candidateRoot))) {
      if (!listed.includes(file)) listed.push(file);
    }
  }
  return listed;
}

/** Reúne manifests e arquivos de interface para a saída do script. */
async function inspectInterface(project) {
  const packageJson = await json(join(project, "package.json"));
  const composer = await json(join(project, "composer.json"));
  const packages = { ...(packageJson.dependencies ?? {}), ...(packageJson.devDependencies ?? {}) };
  const composerPackages = { ...(composer.require ?? {}), ...(composer["require-dev"] ?? {}) };
  const { go, rust } = await readLaravelManifests(project);
  /** Seleciona as dependências declaradas de interface. */
  const selected = (names) => names.filter((name) => name in packages || name in composerPackages);
  /** Confere se a superfície existe na raiz informada. */
  const has = (path) => existsSync(join(project, path));
  const routeRoots = ["src/app", "src/pages", "app", "pages", "resources/js/Pages", "resources/js/pages", "routes"];
  const componentRoots = ["src/components", "components", "resources/js/Components", "resources/js/components", "app/components"];
  const frameworks = selected(["laravel/framework", "next", "astro", "react", "vue", "svelte", "@inertiajs/react", "@inertiajs/vue3"]);
  if (go.laravel) frameworks.push("go.laravel.com");
  if (rust.laravel) frameworks.push("laravel-rust");

  return {
    project,
    frameworks,
    routing: selected(["next", "react-router-dom", "@inertiajs/react", "@inertiajs/vue3"]).concat(
      ["routes/web.php", "routes/web.go", "src/routes/web.rs"].filter(has),
    ),
    styling: selected(["tailwindcss", "@tailwindcss/vite", "styled-components", "@emotion/react", "sass"]).concat(["tailwind.config.js", "tailwind.config.ts", "components.json"].filter(has)),
    components: selected(["@radix-ui/react-dialog", "@base-ui-components/react", "class-variance-authority", "@headlessui/react"]).concat(has("components.json") ? ["shadcn/ui"] : []),
    forms: selected(["react-hook-form", "@tanstack/react-form", "formik", "zod", "yup"]),
    tests: selected(["vitest", "@playwright/test", "cypress", "@testing-library/react", "pestphp/pest"]),
    current_routes: await filesFrom(project, routeRoots),
    current_components: await filesFrom(project, componentRoots),
  };
}

if (import.meta.main ?? (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)) {
  const args = process.argv.slice(2);
  const project = resolve(args.includes("--project") ? args[args.indexOf("--project") + 1] : process.cwd());
  console.log(JSON.stringify(await inspectInterface(project), null, 2));
}
