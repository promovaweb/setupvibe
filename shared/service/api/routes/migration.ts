/**
 * Read of the Migration screen (spec 0048): `GET /api/v1/migration`
 * answers `migrationStatus()` of the running edition, the same read of the
 * TUI and of the MCP tool `migration_status`. It is open on every edition:
 * where the edition has no `migrate` command the answer says so
 * (`reason: "no-capability"`), and the web shows "nothing to migrate". The
 * run itself is the `migrate` operation of `POST /api/v1/operations`.
 */
import { z } from "zod";
import { withEdition } from "../../../core/app/edition.ts";
import { migrationStatus } from "../../../legacy/migration.ts";
import type { ApiRoute } from "../runtime.ts";

const status = z.object({
  available: z.boolean(),
  reason: z.enum(["available", "no-capability", "migrated", "not-found"]),
  edition: z.string(),
  target: z.string(),
  v1: z.object({ found: z.boolean(), edition: z.string().optional(), traces: z.array(z.string()) }),
  files: z.array(z.object({ id: z.string(), path: z.string(), action: z.string(), local: z.string().optional(), moved: z.number() })),
  moved: z.object({ zshrc: z.array(z.string()), tmux: z.array(z.string()) }),
  duplicates: z.array(z.object({ id: z.string(), path: z.string(), removable: z.boolean() })),
  linuxbrew: z.boolean(),
  migrated: z.object({ at: z.string(), edition: z.string().nullable() }).optional(),
  command: z.string(),
});

export const migrationRoutes: ApiRoute[] = [
  {
    method: "GET",
    path: "/api/v1/migration",
    summary: "What SetupVibe 1 left on this machine and whether the migration is possible (spec 0048).",
    tag: "modules",
    data: status,
    handler: ({ runtime }) => withEdition(runtime.edition, () => migrationStatus({ edition: runtime.edition })),
  },
];
