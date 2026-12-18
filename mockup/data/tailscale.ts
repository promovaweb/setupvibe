/**
 * Mockup data for the Tailscale module screen (spec 0082, T008).
 */
import { buildWorld, DEFAULT_SEED, normalizeVariant, type MockupDataContext, type MockupWorldData } from "../lib/world.ts";

export function index(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;

  if (variant === "empty") {
    return {
      world: buildWorld("tailscale", "/tailscale", variant, seed, {
        tailscale: {
          installed: true,
          state: "Stopped",
          version: "1.80.2",
          tailnet: undefined,
          self: undefined,
          health: [],
          peers: [],
          serve: [],
          services: [],
          funnel: { available: false, ports: [], listeners: [] },
        },
      }),
    };
  }

  if (variant === "error") {
    return {
      world: buildWorld("tailscale", "/tailscale", variant, seed, {
        tailscale: null,
        errorEndpoints: ["/api/v1/tailscale", "/api/v1/tailscale/prefs", "/api/v1/tailscale/netcheck"],
      }),
    };
  }

  return {
    world: buildWorld("tailscale", "/tailscale", variant, seed),
  };
}
