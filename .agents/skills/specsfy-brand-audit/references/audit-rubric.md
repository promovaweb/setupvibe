# Brand Audit Rubric

Origin: Adapted from Brandfy `audit-rubric.md` on 2026-12-10 for Specsfy 2.0.

## Evidence Chain

Every dimension is audited end to end:

```text
definition (.specsfy/brand.json) → source (SVG / template) → export → application → documentation (BRAND.md & PDF)
```

A color approved in JSON can diverge in an SVG fallback; a valid SVG can be
placed on the wrong background; a voice rule can be contradicted by an
onboarding sample. Always open and verify actual files.

## Severity Matrix

| Severity | Condition | Required Action |
| --- | --- | --- |
| `Blocker` | Plausible legal/trademark conflict, missing license/consent, corrupted or raster-embedded logo SVG, severe WCAG contrast failure | Halt Brand sign-off until resolved |
| `Fix` | Mismatch between `.specsfy/brand.json`, SVGs, `BRAND.md`, or PDF; missing required logo variant; unnamed SVG layers; font outside Specsfy's 12 Google Fonts sets; broken relative links | Fix via the owning `specsfy-brand-*` skill before delivery |
| `Improvement` | System works, but coverage or resilience can be strengthened (e.g., extra tone example, tighter print spec) | Schedule in next brand review |
| `Note` | Informational context or confirmed assumption for governance | Record in `.specsfy/brand-audit.md` |

Prioritize findings by **impact × likelihood × reach × reversibility**, not
raw count.

## Minimum Inspection Sample

Open and inspect at least:
1. `.specsfy/brand.json` in full;
2. All 6 SVG files in `brand/logo/` and `brand/logo/manifest.json`;
3. `BRAND.md` and `brand/README.md` (verify all relative links);
4. One sample from each configured channel in `brand/templates/` and
   `brand/applications/`;
5. `brand/manual/brand-manual.pdf` (when built);
6. License and indicative trademark records referenced in `.specsfy/brand.json`.

## Finding Format (`.specsfy/brand-audit.md`)

Every finding must record:
- **ID & Severity** (`Blocker` | `Fix` | `Improvement` | `Note`);
- **Path / Artifact** (exact relative path);
- **Rule Affected** (contract, WCAG, SVG spec, or consistency rule);
- **Evidence** (what was actually observed in the file);
- **Owning Skill & Expected Fix** (which `specsfy-brand-*` skill should fix it);
- **Re-test Step** (how to confirm closure after re-opening the file).
