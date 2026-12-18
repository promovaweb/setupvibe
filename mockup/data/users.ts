/**
 * Mockup data for the Users module screen (spec 0082, T008).
 */
import { buildWorld, DEFAULT_SEED, normalizeVariant, type MockupDataContext, type MockupWorldData } from "../lib/world.ts";

export function index(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;

  if (variant === "empty") {
    return {
      world: buildWorld("users", "/users", variant, seed, {
        users: { accounts: [], checklist: [], pending: 0 },
        accountDetails: {},
      }),
    };
  }

  if (variant === "error") {
    return {
      world: buildWorld("users", "/users", variant, seed, {
        users: null,
        errorEndpoints: ["/api/v1/users"],
      }),
    };
  }

  return {
    world: buildWorld("users", "/users", variant, seed),
  };
}
