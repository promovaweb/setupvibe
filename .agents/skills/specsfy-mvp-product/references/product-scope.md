# Product Scope Matrix and Feature Format

Origin: Adapted from MVPfy `mvpfy-product/references/product-scope.md` and
`mvpfy-brand/references/brand-direction.md` (2026-12-10) for Specsfy 2.0.

## Scope Classification Matrix

| Class | Meaning in version 1.0 | Where it goes |
| --- | --- | --- |
| `essential` | Delivers the core promise end to end | `modules` + numbered `MVP-NNN` |
| `operational` | Supports account, access, safety, or basic operation | `modules` + numbered `MVP-NNN` |
| `later` | Can wait until real usage validates the core | `out_of_mvp` with revisit trigger |
| `out` | Does not serve the priority problem | `out_of_mvp` with exclusion reason |

For each v1.0 feature, capture:

- `id`: `MVP-NNN` (three digits, stable after import);
- `title`: short subject noun phrase (2–4 words, no verb or number);
- `outcome`: observable result for a specific role (not a table or UI widget);
- `status`: `planned`, `partial`, or `existing`;
- `kind`: `software` or `business` (`[business]` / `[negócio]`);
- `class`: `essential` or `operational`;
- `authorized_roles`: roles allowed to perform it;
- `key_rule`: primary business rule or constraint.

## Identity in Words (Section 10 Handoff)

Keep section 10 (`identity_in_words` / marker `<!-- specsfy:mvp:brand -->`)
strictly verbal and provisional:

- working name (marked provisional until checked);
- product category;
- one-sentence positioning;
- personality and tone cues (3–5 words);
- slogan candidates (provisional);
- explicit handoff note: visual identity, logo, color palette, typography, and
  brand manual belong to the **Brand** area (`specsfy-brand-*`).
