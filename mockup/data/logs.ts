/**
 * Mockup data for the Logs module screen (spec 0082, T008).
 */
import { buildWorld, DEFAULT_SEED, normalizeVariant, type MockupDataContext, type MockupWorldData } from "../lib/world.ts";

export function index(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;

  if (variant === "empty") {
    return {
      world: buildWorld("logs", "/logs", variant, seed, {
        logs: { runs: [], events: {} },
      }),
    };
  }

  if (variant === "error") {
    return {
      world: buildWorld("logs", "/logs", variant, seed, {
        logs: null,
        errorEndpoints: ["/api/v1/logs"],
      }),
    };
  }

  return {
    world: buildWorld("logs", "/logs", variant, seed),
  };
}
