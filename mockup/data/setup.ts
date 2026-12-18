/**
 * Mockup data for the first-run Setup screen (spec 0082, T008).
 */
import { buildWorld, DEFAULT_SEED, normalizeVariant, type MockupDataContext, type MockupWorldData } from "../lib/world.ts";

export function index(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;

  if (variant === "empty") {
    return {
      world: buildWorld("setup", "/setup", variant, seed, {
        authenticated: false,
        session: { authenticated: false, setupRequired: true, apiEnabled: false, dockerEnabled: false },
      }),
    };
  }

  if (variant === "error") {
    return {
      world: buildWorld("setup", "/setup", variant, seed, {
        authenticated: false,
        session: { authenticated: false, setupRequired: true, apiEnabled: true, dockerEnabled: false },
        setupErrorKey: "err.invalid_setup_code",
      }),
    };
  }

  return {
    world: buildWorld("setup", "/setup", variant, seed, {
      authenticated: false,
      session: { authenticated: false, setupRequired: true, apiEnabled: true, dockerEnabled: true },
    }),
  };
}
