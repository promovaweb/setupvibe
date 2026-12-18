# System Screen Archetypes and Conventions

## Core Archetypes

| Archetype | Structure | Key Requirements |
| --- | --- | --- |
| **App Shell** | Collapsible dark/themed sidebar (`--sidebar-width`), top bar (`--header-height`) with breadcrumbs & user/role menu, fluid main workspace (`sf-fluid`) | Keyboard shortcut for sidebar toggle; drawer on mobile; active route highlighted with `sidebar-primary` |
| **Data Table / List** | PageHeader + toolbar (search, filters, view toggle) + ReUI/TanStack DataGrid + bulk action bar + pagination | Sortable columns, URL-synced filters, Switch row selection, right-aligned `sf-figure` numbers, row click opens detail, row action menu stops propagation |
| **Form / Wizard** | PageHeader + sectioned 2-column layout (section explanation left, fields right) + sticky footer actions | `react-hook-form` + `zod`, inline validation on blur/submit, dirty-leave guard, preserved input on error |
| **Dashboard** | PageHeader (period selector + primary CTA) + KPI summary strip (`sf-figure`) + charts (`chart-1`..`chart-5`) + actionable recent list | Independent loading/error per widget; chart data table alternative for accessibility; consistent series colors across screens |
| **CRUD Detail** | PageHeader (breadcrumb, title, status badge, primary & overflow actions) + structured detail lists + related tabs | Clear status badge (color + icon + text), destructive actions inside overflow menu with confirmation dialog |
| **Settings** | Vertical section nav + grouped preference cards with explicit save or instant-save switches | Group by domain (Account, Security, Team, Billing); immediate feedback toast |
| **Auth** | Centered card (`max-w-md`), brand mark, minimal fields, clear error alert, password visibility toggle | Works cleanly at 390 px without horizontal scroll; 16 px inputs to prevent mobile zoom |

## UI Copy & Locale Formatting

- **Buttons:** verb + object ("Create order", "Export CSV").
- **Errors:** explain how to fix ("Enter a valid 14-digit tax ID").
- **Empty states:** explain what belongs here + offer the starting action.
- **Destructive confirmations:** state action, object, and irreversibility.
- **Formatting:** always use `Intl.NumberFormat`, `Intl.DateTimeFormat`, and
  `Intl.RelativeTimeFormat` with the project locale. Never hand-format currency
  or dates.
- **Truncation:** single line with ellipsis + full text in tooltip or detail
  view; never truncate numbers, amounts, or status badges.
