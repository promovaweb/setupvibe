/**
 * Mockup data for the Doctor module screen (spec 0082, T008).
 */
import { buildWorld, DEFAULT_SEED, normalizeVariant, type MockupDataContext, type MockupWorldData } from "../lib/world.ts";

export function index(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;

  if (variant === "empty") {
    return {
      world: buildWorld("doctor", "/doctor", variant, seed, {
        doctor: { ok: true, findings: [] },
      }),
    };
  }

  if (variant === "error") {
    return {
      world: buildWorld("doctor", "/doctor", variant, seed, {
        doctor: null,
        errorEndpoints: ["/api/v1/doctor"],
      }),
    };
  }

  return {
    world: buildWorld("doctor", "/doctor", variant, seed),
  };
}
