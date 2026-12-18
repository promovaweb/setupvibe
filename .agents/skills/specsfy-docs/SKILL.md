---
name: specsfy-docs
description: "Maintains the Specsfy 2.0 Docs area across its three independent collections (`technical` in `docs/`, `user` in `docs/user/`, and `ebook` in `docs/ebook/`), multi-language product documentation, documentation coverage audits (`specsfy docs coverage`), and themed PDF compilation (`specsfy docs build` / `specsfy pdf build`). Use when creating, editing, reorganizing, translating, auditing coverage of, or building PDFs for project documentation. For deterministic code/package inventory rebuilds in `.specsfy/PACKAGES.md`, coordinate with specsfy-documentator. Never use to author specs or invent unverified technical behavior."
---

# Maintain Project Documentation (Docs Area)

Manage all three documentation collections inside the user's project, configured in `.specsfy/docs.json` (`schema: "specsfy.docs/1"`):

| Collection | Default folder | Purpose |
| --- | --- | --- |
| `technical` | `docs/` | Technical documentation derived from specs and code (auto-ignores `docs/user/`, `docs/ebook/`, `docs/dist/`). |
| `user` | `docs/user/` | End-user guide in clear, everyday language. |
| `ebook` | `docs/ebook/` | Structured ebook with numbered chapter folders (`NN-slug/CHAPTER.md`) and `book.json`. |

Compiled PDFs are written to `docs/dist/` and tracked in `.specsfy/docs.json#builds`.

## Mandatory Preparation

Verify the project root via `specsfy-setup` when not already confirmed in the session.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Write summaries and questions in the project's configured language (`.specsfy/project.json`). Write documentation pages in the target **product language** (`--language <lang>` from `.specsfy/project.json#productLanguages`, defaulting to the primary product language).
- **Interaction mode:** `questions`.
- **Question protocol:** Prefer MCP `questions_ask` (`specsfy questions ask`), falling back to the Numbered Questions Contract only when MCP is unavailable.

## Commands & MCP Tools

| Action | CLI Command | MCP Tool |
| --- | --- | --- |
| List documentation tree | `specsfy docs tree [--collection technical\|user\|ebook] [--language <lang>]` | `docs_tree` |
| Read a page | `specsfy docs show --collection <col> --path <file> [--language <lang>]` | `docs_show` |
| Write a page atomically | `specsfy docs write --collection <col> --path <file> (--content "<md>" \| --file <path>) [--language <lang>]` | `docs_write` |
| Create page or ebook chapter | `specsfy docs new --collection <col> --slug <slug> [--title "<text>"] [--dir <subdir>] [--language <lang>]` | `docs_new` |
| Move or rename page/chapter | `specsfy docs move --collection <col> --from <path> --to <path> [--target-collection <col>]` | `docs_move` |
| Delete page/chapter | `specsfy docs delete --collection <col> --path <file>` | `docs_delete` |
| Reorder ebook chapters | `specsfy docs order --chapters <c1,c2,...> [--renumber]` | `docs_order` |
| Audit documentation coverage | `specsfy docs coverage` | `docs_coverage` |
| Build themed PDF or list builds | `specsfy docs build [--collection user\|ebook] [--version <semver>] [--html-only] [--list]` | `docs_pdf_build` |
| Generic PDF build | `specsfy pdf build --source <dir> --output <file> [options]` | `pdf_build` |

## Workflows

### 1. Audit Coverage & Close Gaps

1. Run `specsfy docs coverage` (`docs_coverage`) to cross-check existing pages against:
   - completed specs (`specs/done/` or status `complete`/`done`);
   - discovered CLI/stack commands (`docs/opencli.json`, `src/cli/commands/`, `app/Console/Commands/`, `commands/`, `src/console/`);
   - UI screens (`mockup/routes.json` and `spec.json#contract.viewspec.screens`);
   - missing translations across all configured `productLanguages`.
2. Present the coverage percentage and structured list of `missing` and `untranslated` items.
3. Fill gaps using `specsfy docs new` and `specsfy docs write`, deriving facts strictly from delivered specs, code, and brand/theme files.
4. When deterministic code maps or `.specsfy/PACKAGES.md` are stale, coordinate with `specsfy-documentator`.

### 2. Author User Guides & Ebooks

- **User collection (`docs/user/`):** Write in everyday, jargon-free language tailored to end users, explaining concepts with concrete examples and referencing only local images (never remote `http://` / `https://` URLs, which the PDF compiler rejects).
- **Ebook collection (`docs/ebook/`):** Always create, move, delete, and reorder chapters through `specsfy docs new|move|delete|order` so `NN-slug/CHAPTER.md` and `book.json` stay synchronized.
- **Multi-language projects:** When `productLanguages` lists multiple locales (e.g., `["pt-BR", "en"]`), pass `--language <lang>` so pages live under `<collection>/<lang>/` and keep relative paths aligned across languages.

### 3. Build Themed PDFs

1. Verify all referenced images are local files inside the project root.
2. Run `specsfy docs build --collection user|ebook [--version <semver>]` (`docs_pdf_build`). The built-in PDF engine automatically applies the project's theme (`theme.css` → `.specsfy/brand.json` → neutral editorial fallback) and brand logo (`brand/logo/`).
3. Use `--html-only` for fast self-contained HTML preview without Chromium, or `--list` to inspect prior builds in `docs/dist/`.
4. If Chromium / `playwright-core` is missing, report the exact install command printed by the binary without installing globally.

## Boundaries

- Never invent product behavior, endpoints, or configuration options not supported by specs or code.
- Never include secrets, `.env` values, or remote image URLs in documentation.
- Never hand-edit `.specsfy/docs.json` or `book.json` when a `specsfy docs *` command handles it.
- Always confirm with the user before deleting pages or chapters (`specsfy docs delete`).
