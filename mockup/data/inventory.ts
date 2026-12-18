/**
 * Mockup data for the Inventory module screen (spec 0082, T008).
 */
import { buildWorld, DEFAULT_SEED, normalizeVariant, type MockupDataContext, type MockupWorldData } from "../lib/world.ts";

export function index(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;

  if (variant === "empty") {
    return {
      world: buildWorld("inventory", "/inventory", variant, seed, {
        inventory: { system: "debian", categories: [] },
        bundles: { system: "debian", bundles: [] },
      }),
    };
  }

  if (variant === "error") {
    return {
      world: buildWorld("inventory", "/inventory", variant, seed, {
        inventory: null,
        bundles: null,
        errorEndpoints: ["/api/v1/inventory", "/api/v1/bundles"],
      }),
    };
  }

  return {
    world: buildWorld("inventory", "/inventory", variant, seed),
  };
}
