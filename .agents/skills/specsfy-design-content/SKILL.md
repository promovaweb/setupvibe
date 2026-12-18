---
name: specsfy-design-content
description: Specialist in content and documentation pages for Specsfy 2.0 using React + Tailwind 4. Designs blogs, articles, guides, and technical documentation with comfortable reading measure (60-75 ch), article headers, themed prose, sticky table of contents, reading progress, self-scrolling tables and code blocks, captioned figures, click-to-load video facades, listings, categories, pagination, and 3-column docs layouts. Use when building documentation portals, knowledge bases, articles, changelogs, or when specsfy-design calls this stage for a content viewspec. Do not use for Astro templates or CRUD dashboards.
---

# Specsfy Design Content

A content or documentation page exists to be read effortlessly. This skill
governs reading measure, vertical rhythm, heading hierarchy, rich prose
elements (tables, code, callouts, images, video embeds), and surrounding
navigation (listings, categories, 3-column docs).

Always write user-facing output and templates in the project's configured
language (`pt-BR` or `en`).

Read [references/reading-and-docs.md](references/reading-and-docs.md) for
article region anatomy, 3-column docs layout, and prose element rules.

## Core Rules

1. **Reading measure rules.** Body copy spans 60–75 characters per line on
   desktop (`sf-measure`, `max-w-[68ch]`) and >= 45 ch on mobile. Long prose
   never stretches across a wide viewport.
2. **Body size >= 16 px with 1.6–1.75 line height** for long-form reading on
   both desktop and mobile.
3. **Prose never animates.** Zero entrance or scroll animations on the reading
   body itself, and zero moving elements behind text. Limit motion to
   surrounding chrome (reading progress bar, TOC active indicator, cover).
4. **Strict heading hierarchy.** One `<h1>` (article/doc title), body starts at
   `<h2>`, descending one level at a time. Every body heading carries an `id`
   anchor for deep links and TOC tracking.
5. **Wide elements scroll inside their own box.** Tables and `<pre>` code
   blocks use `overflow-x-auto` so they never break page width or wrap CLI
   commands awkwardly.
6. **Accessible media.** Images declare `width`, `height`, meaningful `alt`,
   and `<figcaption>` when helpful; video embeds declare title and captions.
7. **Click-to-load video facades.** Embedded videos render a lightweight poster
   and play button first; no third-party player scripts load before user click.
8. **Links distinguish without color alone.** Inline links inside prose are
   underlined (`underline underline-offset-4`).
9. **Content comes from data/files, never hardcoded in JSX.** Markdown, MDX, or
   API/CMS feeds pass content into React components via props.
10. **Categories and pagination are real routes/links**, not ephemeral client
    state. Avoid single-item archive pages.
11. **End every article with one clear next step** (next doc page, related
    guide, or contextual CTA).
12. **Theme tokens only.** Style `@tailwindcss/typography` prose using
    `theme.css` roles (`--foreground`, `--muted-foreground`, `--link`,
    `--border`, `--muted`). Never use Astro.

## Steps

### 1. Inspect Viewspec and Real Content Samples

Read `## Content` in the viewspec and test against at least three real content
samples: shortest, longest, and element-richest (tables, code, callouts, media).

### 2. Configure Reading Base

Install/compose React reading primitives (`prose`, `article-header`,
`table-of-contents`, `reading-progress`, `code-block` with copy button) aligned
to `theme.css` and `editorial` type scale (`data/type-scale.json`).

### 3. Compose Article, Docs, or Listing Layout

- **Article:** breadcrumb, article header (title, summary, author, date,
  reading time), prose body (`sf-measure`), sticky TOC, author bio, related
  items, next-step CTA.
- **Documentation (3-column):** left sidebar navigation (drawer on mobile),
  centered prose column (`sf-measure`) with prev/next footer links, right
  sticky "On this page" TOC, plus keyboard-accessible index search (`Cmd/Ctrl+K`).
- **Listing / Archive:** featured entry, clean card grid, real category links,
  pagination, and empty state.

### 4. Verify Across Samples and Viewports

Test shortest, longest, and element-rich documents on 390 px and 1440 px. Mark
assigned checklist items in the viewspec and hand off to downstream specialists.

## Output

Report in the project language: reading measure and type scale used, fragments
and component sources, prose elements verified (tables, code, media, embeds),
mobile behavior, tested sample documents, and handoff notes.
