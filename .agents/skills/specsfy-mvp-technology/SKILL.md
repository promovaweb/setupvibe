---
name: specsfy-mvp-technology
description: Recommends the server stack (Laravel PHP, Laravel for Go, or Laravel for Rust), Inertia React + Tailwind 4 frontend with free component systems, VPS infrastructure, data storage, security, and optional AI architecture for the MVP. Use during the MVP phase or when refining sections 24, 25, and 26 of .specsfy/mvp.json and MVP.md. Do not use to inspect existing codebases (specsfy-setup) or write migrations and application code (specsfy-06-implement).
---

# Specsfy MVP: Technology

Select the leanest technical foundation that delivers version 1.0 cleanly on
Specsfy 2.0's supported stacks, without premature infrastructure complexity.

## Language and Data Source

- Read `.specsfy/project.json` and detect `language` (`pt-BR` or `en`; default
  `pt-BR`). Write all questions, recommendations, and recorded text in the
  project language.
- Read `.specsfy/mvp.json`, `.specsfy/STACK.md`, and any existing codebase
  inspection output first. If the project already has code, record the detected
  stack instead of asking from scratch.
- Persist updates to `.specsfy/mvp.json` under `sections.technology`,
  `sections.infrastructure`, and `sections.ai`, tagging choices as `confirmed`,
  `recommended`, `hypothesis`, or `pending`. Delegate Markdown rendering to
  `specsfy-mvp-document`.

## Interaction Protocol

- **Primary (MCP):** Call the MCP tool `questions_ask` when available
  (persisted in `.specsfy/questions/`).
- **Fallback (Terminal):** Use the numbered question contract from
  `.specsfy/Spec.md` (one question per turn, three or more numbered options
  plus write-another-answer, generate-other-options, and advance).
- Limit this area to at most **one essential closed question** during the
  initial MVP interview (server stack choice when not yet set, plus expected
  initial volume or mandatory external integrations).

## Supported Stacks (Specsfy 2.0 Parity)

- **Server (full parity):** **Laravel PHP**, **Laravel for Go**, or **Laravel
  for Rust**. Choose according to the team's preference, performance profile,
  and existing codebase.
- **Interface (standard):** **Inertia React + Tailwind 4**.
- **UI Components:** Source components from free React + Tailwind libraries
  with permissive licenses and recorded provenance — **shadcn/ui**
  (primitives), **ReUI**, **Kokonut UI**, and other free React + Tailwind
  systems (e.g., Magic UI, Aceternity UI free, Origin UI) — adapted to the
  project's Tailwind 4 `theme.css` (configured in the **Interface / Theme**
  area). Check these libraries before creating custom components from scratch.

## Workflow

1. Confirm or detect the server stack (`laravel-php`, `laravel-go`, or
   `laravel-rust`) and record Inertia React + Tailwind 4 as the interface layer.
   If an existing codebase uses another stack, record what was found and note
   the impact on Specsfy's Inertia React mockup pipeline.
2. Translate `tenancy` from `.specsfy/mvp.json` into concrete data boundaries,
   authentication, authorization, and provisioning notes (including Laravel
   Teams evaluation when Laravel PHP is chosen).
3. Define lean infrastructure in `sections.infrastructure`: VPS, PostgreSQL,
   S3-compatible storage, transactional email, queues/scheduled jobs only when
   needed, backups, logs, monitoring, environments, and monthly cost inputs
   (feeding `specsfy-mvp-pricing`). Avoid microservices, Kubernetes, or
   multiple databases without proven demand.
4. Populate `sections.ai` only when a concrete product feature requires AI;
   otherwise mark as `not_applicable` for v1.0. When used, specify provider,
   inputs, outputs, cost per action, privacy rules, and fallback behavior.
5. Record explicit scaling triggers (what metric justifies upgrading the
   initial setup) and return covered fields and gaps to `specsfy-00-mvp`.

## Reference

Read [references/technology-baseline.md](references/technology-baseline.md) for
the stack matrix, UI component library policy, and scaling triggers.

## Boundaries

- Do not write application code, migrations, or Docker/CI files here.
- Do not recommend paid/closed UI kits or non-React frontend frameworks as the
  default Specsfy 2.0 interface.
- Do not invent cost numbers without flagging them as `hypothesis` or
  `recommended`.
