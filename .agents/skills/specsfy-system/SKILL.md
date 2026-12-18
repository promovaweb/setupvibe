---
name: specsfy-system
description: "Inspects and exercises the Specsfy 2.0 System area across Laravel PHP, Laravel for Go, and Laravel for Rust using `specsfy system *` (MCP `system_*`): OpenAPI and API route catalog, HTTP endpoint testing against `app` or `mockup` with masked history, queues and scheduled jobs, external integrations and webhooks, environment key presence (strictly without reading or exposing secret values), and access/policies/gates/roles. Never reads `.env` values or logs sensitive headers; do not use to modify database schemas or write application code."
---

# Inspect and Exercise the System (System Area)

Operate the **System** area across all three Specsfy 2.0 server stacks (`laravel-php`, `laravel-go`, `laravel-rust`) through `specsfy system *` commands and their matching MCP tools.

## Mandatory Preparation

Verify the project root via `specsfy-setup` when not already confirmed in the session.

## Language & Interaction Mode

- **Skill language:** English.
- **Output language:** Write inspection reports, diagnostics, questions, and summaries in the project's configured language (`.specsfy/project.json`, e.g., `pt-BR` or `en`).
- **Interaction mode:** `questions`.
- **Question protocol:** Prefer MCP `questions_ask` (`specsfy questions ask`), falling back to the Numbered Questions Contract when MCP is unavailable. Ask only when target environment (`app` vs. `mockup`), request payload, or confirmation for a non-idempotent HTTP call is ambiguous.

## Security Invariants (Non-Negotiable)

- **Never read, display, log, or return values of `.env` or `.env.testing`.** `specsfy system env` checks **key presence only** against `.env.example`.
- **Never record or echo sensitive headers** (`Authorization`, `Cookie`, `Set-Cookie`, `X-API-Key`, `X-Auth-Token`, `X-CSRF-Token`, or any header containing `token`, `secret`, `key`, `auth`, `pass`). The binary masks them to `***` before saving to `.specsfy/api-history/`.
- **Never send mutating requests (`POST`, `PUT`, `PATCH`, `DELETE`) against a production URL.** Test only against the local `mockup` or `app` server configured in `.specsfy/servers.json` (or an explicitly confirmed local `--base-url`).

## Commands & MCP Tools

| Action | CLI Command | MCP Tool |
| --- | --- | --- |
| List API routes / generate OpenAPI | `specsfy system api [--generate] [--openapi <path>] [--method <HTTP>] [--tag <tag>]` | `system_api` |
| Execute HTTP endpoint test | `specsfy system api-test --method <HTTP> --path <path> [--target app\|mockup] [--base-url <url>] [--headers <json>] [--query <json>] [--body <json>] [--timeout <ms>]` | `system_api_test` |
| Inspect or clear API test history | `specsfy system api-history [--limit <n>] [--id <id>] [--clear]` | `system_api_history` |
| Inspect queues, jobs, and schedules | `specsfy system queues [--probe]` | `system_queues` |
| Inspect external integrations & webhooks | `specsfy system integrations` | `system_integrations` |
| Check env key presence (no values) | `specsfy system env` | `system_env` |
| Inspect policies, gates, roles, middleware | `specsfy system access` | `system_access` |
| Inspect database schema cache | `specsfy database show` / `specsfy database check` | `database_show`, `database_check` |

## Workflows

### 1. API Catalog & Endpoint Testing

1. Run `specsfy system api` (`system_api`, adding `--generate` to refresh OpenAPI when needed) to inspect routes, auth requirements, parameters, and example payloads.
2. To verify an endpoint, run `specsfy system api-test` (`system_api_test`) against `--target mockup` (during Act II) or `--target app` (during Act IV / verification).
3. Review status code, latency, response body, and masked history via `specsfy system api-history` (`system_api_history`).
4. Cross-check API coverage in tests by handing off to `specsfy-testing` (`specsfy testing contract`).

### 2. Queues, Integrations, Environment, and Access Audit

- **Queues & jobs:** Run `specsfy system queues` (add `--probe` only when verifying live queue connectivity) and compare against `JOB-NNN` entries in `spec.json#contract.jobs`.
- **Integrations & webhooks:** Run `specsfy system integrations` to review detected external services, webhook routes, and required vs. missing env keys.
- **Environment:** Run `specsfy system env` to report missing or extra keys in `.env` and `.env.testing` relative to `.env.example` without ever reading values.
- **Access & permissions:** Run `specsfy system access` to audit policies, gates, roles, and auth middleware against `spec.json#contract.permissions`.

## Boundaries

- Never open or print `.env`, `.env.testing`, or `~/.specsfy/` vault secrets.
- Never execute mutating HTTP requests against external/production hosts.
- Never alter code or specs directly from this skill; route contract gaps to `specsfy-update-spec` and implementation fixes to `specsfy-06-implement` or `specsfy-bug-report`.
