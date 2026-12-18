/**
 * Mockup data for the QEMU module screen (spec 0082, T008).
 */
import { buildWorld, DEFAULT_SEED, normalizeVariant, type MockupDataContext, type MockupWorldData } from "../lib/world.ts";

export function index(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;

  if (variant === "empty") {
    return {
      world: buildWorld("qemu", "/qemu", variant, seed, {
        edition: "omarchy",
        qemu: {
          vms: { ok: true, data: { items: [] } },
          isos: { ok: true, data: { items: [] } },
          doctor: { ok: true, data: { kvm: true, cpus: 8, memoryMiB: 32_768, diskGiB: 400, missing: [], ready: true } },
        },
      }),
    };
  }

  if (variant === "error") {
    return {
      world: buildWorld("qemu", "/qemu", variant, seed, {
        edition: "omarchy",
        qemu: null,
        errorEndpoints: ["/api/v1/qemu"],
      }),
    };
  }

  return {
    world: buildWorld("qemu", "/qemu", variant, seed, {
      edition: "omarchy",
    }),
  };
}
