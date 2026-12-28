/**
 * What an operation looks like in the API. It lives apart from `index.ts`
 * because the route files describe their answers with it while they load, and
 * `index.ts` imports the routes: in the same file, whoever loaded the
 * operations first found it not initialized yet.
 */
import { z } from "zod";

export const operationSchema = z.object({
  id: z.string(),
  mode: z.enum(["plan", "run"]),
  status: z.string(),
  command: z.array(z.string()),
  args: z.array(z.string()),
  options: z.record(z.string(), z.union([z.string(), z.literal(true)])),
  actor: z.string(),
  plan_id: z.string().nullable(),
  plan: z.unknown(),
  result: z.unknown(),
  exit_code: z.number().nullable(),
  created_at: z.string(),
  started_at: z.string().nullable(),
  finished_at: z.string().nullable(),
  expires_at: z.string().nullable(),
  events: z.array(z.object({ seq: z.number(), at: z.string(), event: z.unknown() })).optional(),
});
