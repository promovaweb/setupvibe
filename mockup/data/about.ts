/**
 * Mockup data for the About module screen (spec 0082, T008).
 */
import { buildWorld, DEFAULT_SEED, normalizeVariant, type MockupDataContext, type MockupWorldData } from "../lib/world.ts";

export function index(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;

  if (variant === "empty") {
    return {
      world: buildWorld("about", "/about", variant, seed, {
        system: {
          version: "2.0.0-dev.95",
          edition: "server",
          hostname: "vps-01",
          default_edition: "server",
          tui: { theme: "night", language: "pt-BR", palette: "marinho" },
        },
        overview: {
          at: "2026-12-18T12:00:00.000Z",
          next: { key: "overview.nextNone", target: "inventory" },
          cards: [],
        },
      }),
    };
  }

  if (variant === "error") {
    return {
      world: buildWorld("about", "/about", variant, seed, {
        system: {
          version: "2.0.0-dev.95",
          edition: "server",
          os: "Debian 13",
          hostname: "vps-01",
          default_edition: "server",
          tui: { theme: "night", language: "pt-BR", palette: "marinho" },
          binary: {
            executable: "/usr/local/bin/setupvibe",
            runtime: "Bun 1.4.5",
            platform: "linux x64",
            data_dir: "/home/luiz/.setupvibe",
          },
          update: {
            current: "2.0.0-dev.95",
            latest: null,
            updateAvailable: false,
            source: "offline",
          },
        },
        overview: null,
        errorEndpoints: ["/api/v1/overview"],
      }),
    };
  }

  return {
    world: buildWorld("about", "/about", variant, seed, {
      system: {
        version: "2.0.0-dev.95",
        edition: "server",
        os: "Debian 13",
        hostname: "vps-01",
        default_edition: "server",
        tui: { theme: "night", language: "pt-BR", palette: "marinho" },
        binary: {
          executable: "/usr/local/bin/setupvibe",
          runtime: "Bun 1.4.5",
          platform: "linux x64",
          data_dir: "/home/luiz/.setupvibe",
        },
        update: {
          current: "2.0.0-dev.95",
          latest: "2.0.0-dev.96",
          updateAvailable: true,
          source: "network",
        },
      },
    }),
  };
}
