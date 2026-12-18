/**
 * Mockup data for the Dashboard screen (spec 0082, T008).
 */
import { buildWorld, DEFAULT_SEED, normalizeVariant, type MockupDataContext, type MockupWorldData } from "../lib/world.ts";

export function index(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;

  if (variant === "empty") {
    return {
      world: buildWorld("dashboard", "/", variant, seed, {
        stats: null,
        disks: { measured_at: "2026-12-18T12:00:00.000Z", disks: [] },
        history: [],
        overview: {
          at: "2026-12-18T12:00:00.000Z",
          next: { key: "overview.nextNone", target: "inventory" },
          cards: [],
        },
        inventory: { system: "debian", categories: [] },
        doctor: { ok: true, findings: [] },
        logs: { runs: [], events: {} },
        docker: { containers: [], services: [], networks: [], volumes: [], images: [] },
        users: { accounts: [], checklist: [], pending: 0 },
      }),
    };
  }

  if (variant === "error") {
    return {
      world: buildWorld("dashboard", "/", variant, seed, {
        stats: null,
        disks: null,
        overview: null,
        errorEndpoints: ["/api/v1/overview", "/api/v1/stats/live", "/api/v1/disks"],
      }),
    };
  }

  return {
    world: buildWorld("dashboard", "/", variant, seed),
  };
}
