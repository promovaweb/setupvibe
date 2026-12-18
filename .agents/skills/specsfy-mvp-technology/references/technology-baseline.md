# Specsfy 2.0 Technology Baseline

Origin: Adapted from MVPfy `mvpfy-technology/references/technology-baseline.md`
(2026-12-10) and aligned with Specsfy 2.0 decisions (`DECISIONS.md`).

## Supported Server Stacks (Full Parity)

| Stack ID | Runtime & Framework | When to prefer |
| --- | --- | --- |
| `laravel-php` | Laravel (PHP) | Fastest ecosystem for SaaS conventions, queues, mail, and Teams support |
| `laravel-go` | Laravel for Go | Single compiled binary, high concurrency, low memory footprint |
| `laravel-rust` | Laravel for Rust | Strict type/memory safety, predictable low-latency workloads |

All three stacks share identical Specsfy 2.0 contracts, gates, and `M01` specs.

## Interface Standard

- **Framework:** Inertia React + Tailwind 4 (mandatory for Specsfy 2.0 mockups
  and web UI).
- **Theme:** Tailwind 4 `theme.css` generated from the **Brand** and
  **Interface / Theme** areas (OKLCH 50–950 scale, contrast-checked roles,
  Google Fonts typography scale).
- **Component Libraries:** Prefer free, permissively licensed React + Tailwind
  component systems with recorded origin before building custom primitives:
  - **shadcn/ui** (accessible primitives);
  - **ReUI** and **Kokonut UI** (ready-made blocks and patterns);
  - **Magic UI**, **Aceternity UI (free)**, **Origin UI** (specialized free
    components when license permits).

## Lean Infrastructure Baseline

- **Compute:** Single VPS with clear staging and production environments.
- **Database:** PostgreSQL (shared schema with logical tenant isolation by
  default for multitenant MVPs).
- **Files:** S3-compatible object storage when user uploads exist.
- **Email & Jobs:** Transactional email provider + background queues /
  scheduled jobs only when required by v1.0 features.
- **Operations:** Automated daily backups, structured logs, uptime/error
  monitoring, and secrets stored in `.env` / global Specsfy vault
  (`~/.specsfy/`).
- **Avoid in v1.0:** Microservices, Kubernetes, multi-region active-active, or
  multiple database engines without proven demand.

## Scaling Triggers

Document concrete thresholds that justify evolving the baseline (e.g., CPU
sustained above 70%, queue latency over 60 seconds, regulatory requirement for
dedicated tenant databases, or AI spend exceeding 20% of revenue).
