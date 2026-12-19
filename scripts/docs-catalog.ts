#!/usr/bin/env bun
/**
 * `bun run docs:catalog`: generates or checks the catalog fact blocks and
 * index READMEs for the GitHub documentation (`docs/itens/`, `docs/kits/`,
 * `docs/comandos/README.md`, `docs/en/items/`, `docs/en/kits/`,
 * `docs/en/commands/README.md`).
 *
 *   bun run docs:catalog          # generate or update blocks and READMEs
 *   bun run docs:catalog --check  # exit 1 if any block or README is missing or outdated
 */
import { join } from "node:path";
import { loadCatalogSource, syncCatalogDocs } from "../shared/docs/catalog-pages.ts";

const REPO_ROOT = join(import.meta.dir, "..");
const USAGE = "usage: bun run docs:catalog [--check]";

let check = false;
for (const arg of process.argv.slice(2)) {
  if (arg === "--check") check = true;
  else if (arg === "--help" || arg === "-h") {
    console.log(USAGE);
    process.exit(0);
  } else {
    console.error(`docs:catalog: unknown argument "${arg}"\n${USAGE}`);
    process.exit(2);
  }
}

const source = loadCatalogSource();
const result = syncCatalogDocs(REPO_ROOT, source, { write: !check });

if (check) {
  if (result.ok) {
    console.log(`docs:catalog: OK (${result.itemCount} items, ${result.kitCount} kits in pt-BR and en).`);
    process.exit(0);
  }
  console.error(`docs:catalog: ${result.outdated.length} file(s) missing or outdated:`);
  for (const file of result.outdated.slice(0, 40)) console.error(`  ${file}`);
  if (result.outdated.length > 40) console.error(`  … ${result.outdated.length - 40} more`);
  process.exit(1);
}

console.log(
  `docs:catalog: ${result.created.length} created, ${result.updated.length} updated (${result.itemCount} items, ${result.kitCount} kits in pt-BR and en).`,
);
