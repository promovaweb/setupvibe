/**
 * Mockup data for the Docker module screen (spec 0082, T008).
 */
import { buildWorld, DEFAULT_SEED, normalizeVariant, type MockupDataContext, type MockupWorldData } from "../lib/world.ts";

export function index(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;

  if (variant === "empty") {
    return {
      world: buildWorld("docker", "/docker", variant, seed, {
        docker: { containers: [], services: [], networks: [], volumes: [], images: [] },
      }),
    };
  }

  if (variant === "error") {
    return {
      world: buildWorld("docker", "/docker", variant, seed, {
        dockerCause: "Cannot connect to the Docker daemon at unix:///var/run/docker.sock",
      }),
    };
  }

  return {
    world: buildWorld("docker", "/docker", variant, seed),
  };
}
