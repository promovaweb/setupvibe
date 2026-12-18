# Reading Typography and Documentation Layout

## 3-Column Documentation Layout (React + Tailwind 4)

| Column | Desktop (`1440 px`) | Tablet (`820 px`) | Mobile (`390 px`) |
| --- | --- | --- | --- |
| Left nav tree | Sticky `w-64`, collapsible groups, active highlight | Slide-over Sheet drawer | Slide-over Sheet drawer |
| Center prose | `sf-measure` (`max-w-[68ch]`), centered, `text-base leading-[1.7]` | Full width with `--gutter` padding | Full width with `--gutter` padding |
| Right TOC | Sticky `w-56`, active heading tracked via IntersectionObserver | Collapsible inline disclosure above body | Collapsible inline disclosure above body |

## Prose Element Contracts

- **Headings:** top margin `2x` bottom margin (`mt-10 mb-4` for `h2`,
  `mt-8 mb-3` for `h3`); anchor link visible on hover/focus.
- **Code blocks:** monospace (`--sf-font-mono`), `overflow-x-auto`, subtle
  `bg-muted` container with `border-border`, optional filename header, and
  accessible copy button with `aria-live="polite"` confirmation.
- **Tables:** wrapped in `<div className="overflow-x-auto">`, `text-sm`,
  `sf-figure` for numeric columns, clear `border-border` row dividers.
- **Callouts (Note, Tip, Warning, Caution):** soft status tokens (`bg-info-soft`,
  `border-info-line`, `bg-warning-soft`, `border-warning-line`) paired with
  icon and explicit title—never color alone.
- **Blockquotes:** left `border-l-2 border-primary/50 pl-4 italic text-muted-foreground`.
- **Video embeds:** static poster + play `<button aria-label="Play video: ...">`;
  mount `<iframe>` only after click.
