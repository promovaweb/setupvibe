---
name: specsfy-documentator
description: "Rebuilds technical code documentation in `docs/` and the package inventory in `.specsfy/PACKAGES.md` from existing code, manifests, and lockfiles while preserving human-written content outside generated markers. Use after every `[CODE]` implementation, when `specsfy context monitor` or progress reports missing/stale `docs/` or `PACKAGES.md`, or when asked to rebuild technical code docs. For managing the three Docs area collections (`technical`, `user`, `ebook`), multi-language user guides, coverage checks, and PDF builds use specsfy-docs. Never use to author specs, PROJECT.md, or rules (use specsfy-03-specify or specsfy-setup)."
---

# Rebuild Technical Documentation & Package Inventory

Keep `docs/` (technical code projection) and `.specsfy/PACKAGES.md` as an accurate mirror of the current codebase. This skill rebuilds deterministic code-derived documentation and package inventories; for managing the full **Docs** area in Specsfy 2.0 (three collections: `technical`, `user`, `ebook`; multi-language product docs; `specsfy docs coverage`; and PDF compilation via `specsfy docs build` / `specsfy pdf build`), use **`specsfy-docs`**.

## Mandatory Preparation

Before running this skill, load `specsfy-setup` at the project root. On automatic handoff, run it again before this step. Reuse the confirmed project root and stop if setup reports a blocker.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Write summaries and human-facing notes in the project's configured language (`.specsfy/project.json`, e.g., `pt-BR` or `en`).
- **Interaction mode:** `no-questions`.
  Never ask questions in this skill. Mark any fact not backed by executable sources as `not identified`.

## Done When

- The technical documentation rebuild and `--check` pass without errors.
- `docs/` covers every applicable item in [Mandatory Coverage](#mandatory-coverage) and `.specsfy/PACKAGES.md` lists all packages from manifests and lockfiles.
- Human content outside `specsfy:documentator` markers remains intact.
- When the project uses the Specsfy 2.0 Docs area (`.specsfy/docs.json`), `specsfy docs coverage` is noted and any user-guide/ebook gaps are handed off to `specsfy-docs`.
- The triggering task records the command, result, and updated files.

## Execute

1. Read in parallel: local instructions, `PROJECT.md`, `.specsfy/STACK.md`, `.specsfy/RULES.md`, `.specsfy/DATABASE.md`, `.specsfy/docs.json` (when present), manifests, lockfiles, and existing source code. Before changing published topology, read [references/documentation-standard.md](references/documentation-standard.md).
2. Rebuild technical docs and `.specsfy/PACKAGES.md` (preserving `docs/user/`, `docs/ebook/`, and `docs/dist/` owned by `specsfy-docs`):

   ```bash
   node .agents/skills/specsfy-documentator/scripts/build_documentation.mjs --project <root>
   ```

   (Or via MCP `docs_build` when mapped to the technical code projection.)
3. Inspect generated files and manually fix only inferences not supported by the codebase. Never add architectural choices, relations, or integrations without a local source.
4. Verify the projection matches the current repository state:

   ```bash
   node .agents/skills/specsfy-documentator/scripts/build_documentation.mjs --project <root> --check
   ```

5. If `.specsfy/docs.json` exists or the user also needs user-facing guides, multi-language docs, coverage reports, or PDF output, run `specsfy docs coverage` (`docs_coverage`) and transition to `specsfy-docs` for those collections.
6. Record command, outcome, and updated files in the triggering spec task.

Human-written content stays outside `specsfy:documentator` markers (including in `.specsfy/PACKAGES.md`); everything outside those markers is preserved.

## Mandatory Coverage

In `docs/` (technical collection):
- portal and reading guide;
- architecture, components, and Mermaid UML (`flowchart`, `sequenceDiagram`);
- application and delivered implementation registry;
- database and entities (`erDiagram`);
- test guide and summary;
- frontend, views, Inertia React, and Tailwind 4;
- native, framework, integrated, and third-party libraries/packages with version, source, and repository reference;
- integrations and configuration keys (never secret values);
- explicit decisions and their sources.

In `.specsfy/PACKAGES.md`:
- every npm, Composer, Go, or Cargo package found in manifests and lockfiles (including transitive local lockfile entries);
- package manager, scope, name, version, short purpose, and source;
- explicit notice when local metadata does not prove purpose.

Stack mapping:

| Stack | Sources to map |
| --- | --- |
| `laravel-php` | routes, controllers, models, services, jobs, policies, Blade/Inertia, migrations, Pest/PHPUnit |
| `laravel-go` | `routes/`, `handlers/`, `models/`, `actions/`, `jobs/`, `workflows/`, `listeners/`, `commands/`, `database/migrations/`, `tests/feature/` |
| `laravel-rust` | `src/routes/`, `src/http/handlers/`, `src/models/`, `src/actions/`, `src/jobs/`, `src/workflows/`, `src/listeners/`, `src/console/`, `database/migrations/`, `tests/` |
| Node / React / Inertia | pages, API routes, components, modules, scripts, Vitest/Jest/Playwright |

## Boundaries

- Never copy secrets, `.env` values, production data, or full source files.
- Never document Git-ignored files.
- Never present heuristics as confirmed facts.
- Never overwrite `docs/user/`, `docs/ebook/`, `docs/dist/`, specs, `PROJECT.md`, or human files in `.specsfy/`.
- Operate fully offline: never invent repository URLs when missing from local metadata.
