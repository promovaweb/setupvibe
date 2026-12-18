/**
 * Mockup data for the Login screen (spec 0082, T008).
 */
import { buildWorld, DEFAULT_SEED, normalizeVariant, type MockupDataContext, type MockupWorldData } from "../lib/world.ts";

export function index(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;

  if (variant === "empty") {
    return {
      world: buildWorld("login", "/login", variant, seed, {
        authenticated: false,
        session: { authenticated: false, setupRequired: false, apiEnabled: false, dockerEnabled: false },
      }),
    };
  }

  if (variant === "error") {
    return {
      world: buildWorld("login", "/login", variant, seed, {
        authenticated: false,
        session: { authenticated: false, setupRequired: false, apiEnabled: true, dockerEnabled: true },
        noticeKey: "login.expired",
      }),
    };
  }

  return {
    world: buildWorld("login", "/login", variant, seed, {
      authenticated: false,
      session: { authenticated: false, setupRequired: false, apiEnabled: true, dockerEnabled: true },
    }),
  };
}
