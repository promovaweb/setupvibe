/**
 * Mockup data for the Migrate module screen (spec 0082, T008).
 */
import { buildWorld, DEFAULT_SEED, normalizeVariant, NOTHING_TO_MIGRATE, sampleMigration, type MockupDataContext, type MockupWorldData } from "../lib/world.ts";

export function index(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;

  if (variant === "empty") {
    return {
      world: buildWorld("migrate", "/migrate", variant, seed, {
        migration: NOTHING_TO_MIGRATE,
      }),
    };
  }

  if (variant === "error") {
    return {
      world: buildWorld("migrate", "/migrate", variant, seed, {
        migration: null,
        errorEndpoints: ["/api/v1/migration"],
      }),
    };
  }

  return {
    world: buildWorld("migrate", "/migrate", variant, seed, {
      migration: sampleMigration(),
    }),
  };
}
