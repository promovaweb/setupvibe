/**
 * Mockup data for the Settings screen (spec 0082, T008).
 */
import { buildWorld, DEFAULT_SEED, normalizeVariant, type MockupDataContext, type MockupWorldData } from "../lib/world.ts";

export function index(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;

  if (variant === "empty") {
    return {
      world: buildWorld("settings", "/settings", variant, seed, {
        session: { authenticated: true, setupRequired: false, apiEnabled: false, dockerEnabled: false },
        settings: {
          apiEnabled: false,
          dockerEnabled: false,
          palette: "marinho",
          docker: { socketAccessible: true },
          apiKey: { exists: false },
          mcpUrl: { exists: false },
          connection: { secure: true, reason: "loopback" },
        },
      }),
    };
  }

  if (variant === "error") {
    return {
      world: buildWorld("settings", "/settings", variant, seed, {
        errorEndpoints: ["/api/v1/settings"],
      }),
    };
  }

  return {
    world: buildWorld("settings", "/settings", variant, seed),
  };
}
