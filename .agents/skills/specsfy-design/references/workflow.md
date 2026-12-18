# Design Orchestration Workflow

## Routing by Screen Kind

| `kind` | Surface | Primary Specialist | Default Specialist Order |
| --- | --- | --- | --- |
| `dashboard` | `webapp` | `specsfy-design-screens` | `specsfy-design-system` -> `specsfy-design-screens` -> `specsfy-design-components` -> `specsfy-design-motion` -> `specsfy-design-responsive` -> `specsfy-design-accessibility` -> `specsfy-design-review` |
| `table` | `webapp` | `specsfy-design-screens` | same as `dashboard` |
| `form` | `webapp` | `specsfy-design-screens` | same as `dashboard` |
| `crud` | `webapp` | `specsfy-design-screens` | same as `dashboard` |
| `detail` | `webapp` | `specsfy-design-screens` | same as `dashboard` |
| `settings` | `webapp` | `specsfy-design-screens` | same as `dashboard` |
| `auth` | `webapp` | `specsfy-design-screens` | same as `dashboard` |
| `docs-page` | `content` | `specsfy-design-content` | `specsfy-design-system` -> `specsfy-design-content` -> `specsfy-design-components` -> `specsfy-design-motion` -> `specsfy-design-responsive` -> `specsfy-design-accessibility` -> `specsfy-design-review` |
| `blog-post` | `content` | `specsfy-design-content` | same as `docs-page` |
| `blog-index` | `content` | `specsfy-design-content` | same as `docs-page` |

## Integration with Specsfy 2.0 Acts

- **Act I (Define):** Spec defines entities, `BR-NNN` rules, permissions,
  navigation, and initial screen intent.
- **Act II (Mockup):** `specsfy-design` builds the interactive React + Tailwind 4
  mockup using fake data generated from the logical data model, simulated rules,
  a role switcher, and the project `theme.css`. Tasks tagged `[DESIGN]` track UI
  work inside the spec.
- **Act III (Plan) & Act IV (Deliver):** Approved mockup screens and components
  are wired to real endpoints (Inertia React + Laravel PHP / Go / Rust) without
  altering approved visual contracts unless reopened via `specsfy-update-spec`.

## CLI & MCP Command Mapping

| Action | CLI Command | MCP Tool |
| --- | --- | --- |
| Project status | `specsfy status --json` | `project_status` |
| Read guide | `specsfy viewspec guide --json` | `viewspec_guide` |
| Validate viewspecs | `specsfy viewspec validate` | `viewspec_validate` |
| Show theme | `specsfy theme show --json` | `theme_show` |
| Check contrast & roles | `specsfy theme check --json` | `theme_check` |
| List catalog fragments | `specsfy catalog list --kind <kind> --json` | `catalog_list` |
| List/add components | `specsfy components list --json` | `components_list` |
| Capture screenshots | `specsfy capture run <url> --viewport mobile,desktop` | `capture_run` |
