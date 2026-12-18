/**
 * Mockup data for the Machine module screen (spec 0082, T008).
 */
import * as sample from "../../web/tests/modules/fixtures.ts";
import { buildWorld, DEFAULT_SEED, normalizeVariant, sampleStatsItems, type MockupDataContext, type MockupWorldData } from "../lib/world.ts";

export function index(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;

  if (variant === "empty") {
    const baseMachine = sample.machine();
    return {
      world: buildWorld("machine", "/machine", variant, seed, {
        machine: {
          info: { ...baseMachine.info, disks: [], interfaces: [] },
          live: null,
        },
        history: [],
        forecast: {
          metric: "cpu",
          status: "insufficient_data",
          method: "none",
          horizon_hours: 48,
          available_hours: 2,
          min_hours: 6,
          slope_per_day: 0,
          points: [],
        },
        statsItems: sampleStatsItems(true),
      }),
    };
  }

  if (variant === "error") {
    return {
      world: buildWorld("machine", "/machine", variant, seed, {
        machine: null,
        history: [],
        forecast: null,
        errorEndpoints: ["/api/v1/machine", "/api/v1/stats/history", "/api/v1/stats/forecast"],
      }),
    };
  }

  return {
    world: buildWorld("machine", "/machine", variant, seed),
  };
}
