/**
 * Shared Inertia props of the SetupVibe mockup (spec 0082, T008).
 *
 * Deterministic fake metadata seeded by the mockup kit seed; no network calls.
 */
import { faker } from "@faker-js/faker";

export const DEFAULT_SEED = 20261206;

export interface SharedMockupProps {
  appName: string;
  seed: number;
  theme: "night" | "day" | "terminal";
  language: "pt-BR" | "en";
  flash: Record<string, string>;
  operator: {
    name: string;
    host: string;
  };
  [key: string]: unknown;
}

export function createSharedProps(
  overrides: Partial<SharedMockupProps> = {},
  seed = DEFAULT_SEED,
): SharedMockupProps {
  faker.seed(seed);
  return {
    appName: "SetupVibe",
    seed,
    theme: "night",
    language: "pt-BR",
    flash: {},
    operator: {
      name: faker.person.firstName().toLowerCase(),
      host: `vps-${faker.string.alphanumeric({ length: 2, casing: "lower" })}`,
    },
    ...overrides,
  };
}
