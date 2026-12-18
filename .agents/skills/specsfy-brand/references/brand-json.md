# `.specsfy/brand.json` Schema Reference

`.specsfy/brand.json` is the canonical structured source of truth for the
**Brand** area in Specsfy 2.0. Both the Specsfy UI panel (Brand area, vector
logo editor, Theme handoff, PDF manual engine) and the `specsfy-brand-*` skills
read and update this file.

## Design Principles

- **Single structured source:** All structured brand decisions live in
  `.specsfy/brand.json`. Narrative prose and visual examples are rendered into
  `BRAND.md` and `brand/manual/`.
- **Evidence-first:** Separate confirmed `fact` / `decision` entries from
  `hypothesis` / `unknown` entries. Never promote an unconfirmed MVP guess to
  `approved`.
- **Theme bridge:** `identity.palette` provides the exact seed values for
  Specsfy's OKLCH 50–950 Theme generator, and `identity.typography.pairingId`
  references one of the 12 curated pairings in
  `specsfy/skills/specsfy-design-system/data/fonts.json`.
- **Project-local:** All asset paths are relative to the project root (e.g.,
  `brand/logo/horizontal.svg`, `brand/manual/brand-manual.pdf`).

## Top-Level Structure

```json
{
  "schemaVersion": "2.0.0",
  "projectLanguage": "pt-BR",
  "status": "draft",
  "updatedAt": "2026-12-10T12:00:00Z",
  "mvpSource": {
    "imported": true,
    "path": ".specsfy/mvp.json",
    "importedAt": "2026-12-10T12:00:00Z"
  },
  "governance": {
    "owner": "Founder / Brand Lead",
    "approver": "Founder",
    "reviewCadence": "quarterly",
    "lastApprovedAt": null
  },
  "strategy": {
    "status": "draft",
    "origin": "",
    "purpose": "",
    "mission": "",
    "vision": {
      "statement": "",
      "horizon": "",
      "signals": []
    },
    "values": [
      {
        "name": "",
        "expectedBehavior": "",
        "incompatibleBehavior": "",
        "example": ""
      }
    ],
    "principles": [],
    "audiences": [
      {
        "id": "aud-1",
        "name": "",
        "priority": "primary",
        "context": "",
        "trigger": "",
        "alternatives": [],
        "evidenceLevel": "hypothesis"
      }
    ],
    "positioning": {
      "category": "",
      "promise": "",
      "differentiator": "",
      "reasonsToBelieve": [],
      "refusals": []
    },
    "personality": [
      {
        "trait": "",
        "antiTrait": "",
        "behavior": ""
      }
    ]
  },
  "naming": {
    "status": "draft",
    "brandName": "",
    "legalName": "",
    "pronunciation": "",
    "meaning": "",
    "tagline": "",
    "slogan": {
      "enabled": false,
      "primary": "",
      "role": "clarify-category",
      "campaignAlternatives": [],
      "prohibitedUses": []
    },
    "indicativeChecks": [
      {
        "candidate": "",
        "date": "2026-12-10",
        "registry": "INPI",
        "niceClasses": ["42"],
        "query": "",
        "result": "no-exact-match",
        "domainChecked": "",
        "handlesChecked": [],
        "legalDisclaimer": "Indicative search only; not legal advice."
      }
    ],
    "eliminatedCandidates": [
      {
        "name": "",
        "reason": ""
      }
    ]
  },
  "voice": {
    "status": "draft",
    "principles": [
      {
        "attribute": "",
        "limit": "",
        "intent": "",
        "mechanism": "",
        "example": "",
        "counterexample": ""
      }
    ],
    "grammar": {
      "person": "first-person-plural",
      "formality": "balanced",
      "humor": "restrained",
      "sentenceRhythm": ""
    },
    "messages": {
      "core": "",
      "supporting": []
    },
    "vocabulary": {
      "preferred": [],
      "avoided": [],
      "spellingRules": []
    },
    "toneMatrix": [
      {
        "situation": "discovery",
        "readerNeed": "",
        "adjustment": "",
        "example": "",
        "counterexample": ""
      }
    ]
  },
  "identity": {
    "status": "draft",
    "visualDirection": {
      "centralIdea": "",
      "principles": [],
      "photography": "",
      "illustration": "",
      "iconography": "",
      "motion": ""
    },
    "palette": {
      "origin": {
        "source": "research",
        "rationale": ""
      },
      "harmony": {
        "scheme": "complementary",
        "baseHue": 220
      },
      "seeds": {
        "primary": { "hex": "#2563EB", "oklch": "oklch(0.55 0.21 262)" },
        "accent": { "hex": "#D97706", "oklch": "oklch(0.68 0.16 70)" },
        "neutral": { "hex": "#64748B", "oklch": "oklch(0.55 0.03 257)" }
      },
      "themeHandoff": {
        "target": "specsfy-design-system",
        "wcagLevel": "AA",
        "modes": ["light", "dark"]
      }
    },
    "typography": {
      "catalogPath": "specsfy/skills/specsfy-design-system/data/fonts.json",
      "pairingId": "",
      "displayFont": "",
      "bodyFont": "",
      "monoFont": "",
      "rationale": "",
      "license": "OFL-1.1"
    }
  },
  "logo": {
    "status": "draft",
    "concept": "",
    "themeVariables": {
      "--brand-primary": "#2563EB",
      "--brand-accent": "#D97706",
      "--brand-fg": "#0F172A",
      "--brand-bg": "#FFFFFF"
    },
    "layers": ["layer-symbol", "layer-wordmark", "layer-tagline"],
    "clearSpace": {
      "unit": "x-height of symbol",
      "minimumMultiplier": 1
    },
    "minimumSize": {
      "digitalPx": { "horizontal": 120, "vertical": 80, "symbol": 24, "favicon": 16 },
      "printMm": { "horizontal": 30, "vertical": 20, "symbol": 8 }
    },
    "prohibitedUses": [],
    "variants": [
      {
        "id": "horizontal",
        "path": "brand/logo/horizontal.svg",
        "viewBox": "0 0 320 80",
        "background": "light",
        "sha256": ""
      }
    ]
  },
  "applications": {
    "status": "draft",
    "channels": [],
    "templates": [
      {
        "id": "instagram-carousel-cover",
        "channel": "instagram",
        "path": "brand/templates/instagram-carousel-cover.svg",
        "dimensions": "1080x1350",
        "safeZonePx": 96,
        "logoVariant": "horizontal"
      }
    ],
    "exports": []
  },
  "manual": {
    "status": "draft",
    "markdownPath": "BRAND.md",
    "indexPath": "brand/README.md",
    "pdfPath": "brand/manual/brand-manual.pdf",
    "lastBuiltAt": null
  },
  "audit": {
    "status": "pending",
    "reportPath": ".specsfy/brand-audit.md",
    "lastRunAt": null,
    "summary": {
      "blockers": 0,
      "fixes": 0,
      "improvements": 0,
      "notes": 0
    }
  },
  "unknowns": [
    {
      "id": "unk-1",
      "area": "naming",
      "question": "",
      "owner": "",
      "nextStep": ""
    }
  ]
}
```

## Field Rules

| Field | Rule |
| --- | --- |
| `status` (top-level & per-section) | One of `draft`, `review`, `approved`, `skipped`. |
| `identity.palette.harmony.scheme` | One of `monochromatic`, `analogous`, `complementary`, `split-complementary`, `triadic`, `tetradic`. |
| `identity.palette.origin.source` | One of `research`, `user-preference`, `existing-brand`. Never `agent-choice`. |
| `identity.typography.pairingId` | Must match an ID from `specsfy/skills/specsfy-design-system/data/fonts.json`. |
| `logo.variants[].id` | Standard set: `horizontal`, `vertical`, `symbol`, `monochrome-dark`, `monochrome-light`, `favicon`. |
| `unknowns` | Any unanswered critical question remains explicit here with `owner` and `nextStep`. |

## Directory Layout in the User Project

```text
<project-root>/
├── BRAND.md                     # Canonical editable brand manual
├── .specsfy/
│   ├── brand.json               # Canonical structured brand data
│   ├── brand-audit.md           # Latest brand audit report
│   └── questions/               # Recorded Q&A from questions_ask
└── brand/
    ├── README.md                # Short operational index of brand files
    ├── logo/
    │   ├── horizontal.svg
    │   ├── vertical.svg
    │   ├── symbol.svg
    │   ├── monochrome-dark.svg
    │   ├── monochrome-light.svg
    │   ├── favicon.svg
    │   └── manifest.json
    ├── manual/
    │   └── brand-manual.pdf     # Built by `specsfy brand manual --pdf`
    ├── templates/               # Editable SVG templates for channels
    ├── applications/            # Exported channel pieces & mockups
    └── archive/                 # Superseded assets kept for traceability
```
