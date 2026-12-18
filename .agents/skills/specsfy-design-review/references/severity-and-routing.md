# Severity Classification and Specialist Routing

## Severity Levels

| Severity | Criteria | Gate Impact |
| --- | --- | --- |
| `high` | Horizontal overflow (`overflowX: true`), console/page JS error, WCAG AA contrast failure, broken/overlapping text or controls, missing required state, placeholder/lorem copy, inaccessible primary action | Blocks closing |
| `medium` | Inconsistent density or spacing, misaligned columns/numbers, missing `tabular-nums`, suboptimal mobile table adaptation, unpolished empty state copy | Fix or record explicit waiver |
| `low` | Minor visual polish, subtle alignment or copy tightening | Acknowledge and optionally fix |

## Specialist Routing

| Defect Category | Route To |
| --- | --- |
| Token mismatch, contrast failure, literal colors, wrong font/radius | `specsfy-design-system` |
| Missing state, wrong CRUD/table/form pattern, URL state missing | `specsfy-design-screens` |
| Prose measure, heading hierarchy, TOC, code/table overflow in docs | `specsfy-design-content` |
| Broken variant, missing Switch/primitive, unadapted registry component | `specsfy-design-components` |
| Missing reduced-motion state, janky layout animation, `transition-all` | `specsfy-design-motion` |
| Horizontal scroll, broken 390/820/1920 layout, small touch targets | `specsfy-design-responsive` |
| Focus trap, missing label/alt, keyboard failure, axe violation | `specsfy-design-accessibility` |

## Craft Finish Checklist

- Single clear visual hierarchy and one primary CTA per screen.
- Clean 1px `border-border` surfaces without nested cards inside cards.
- Tabular monospace figures (`sf-figure`) right-aligned in tables and KPIs.
- No orphaned grid items on desktop, no cramped wrapping on 390 px.
- Light and dark modes both feel intentional and balanced.
