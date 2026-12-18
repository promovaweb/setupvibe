/**
 * Mockup data for the API Explorer screen (spec 0082, T008).
 */
import { buildWorld, DEFAULT_SEED, normalizeVariant, type ApiEndpointPreview, type MockupDataContext, type MockupWorldData } from "../lib/world.ts";

const SAMPLE_ENDPOINTS: ApiEndpointPreview[] = [
  { method: "GET", path: "/api/v1/system", summary: "Edition, binary version, hostname and TUI preferences", tag: "System" },
  { method: "GET", path: "/api/v1/overview", summary: "Summary cards and next recommended action", tag: "System" },
  { method: "GET", path: "/api/v1/inventory", summary: "Catalog categories and installed status of each tool", tag: "Inventory" },
  { method: "POST", path: "/api/v1/operations", summary: "Preview a dry-run plan or run a confirmed command", tag: "Operations" },
  { method: "GET", path: "/api/v1/doctor", summary: "System health findings and safe automatic fixes", tag: "Doctor" },
  { method: "PATCH", path: "/api/v1/settings", summary: "Toggle API access, Docker access or active palette", tag: "Settings" },
];

export function index(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;

  if (variant === "empty") {
    return {
      world: buildWorld("api", "/api-docs", variant, seed, {
        apiEndpoints: [],
      }),
    };
  }

  if (variant === "error") {
    return {
      world: buildWorld("api", "/api-docs", variant, seed, {
        apiEndpoints: undefined,
        errorEndpoints: ["/api/v1/openapi.json"],
      }),
    };
  }

  return {
    world: buildWorld("api", "/api-docs", variant, seed, {
      apiEndpoints: SAMPLE_ENDPOINTS,
    }),
  };
}
