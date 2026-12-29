/**
 * Storybook configuration for SetupVibe web components (spec 0082, T007).
 *
 * Uses React + Vite + Tailwind CSS 4, serves the local brand fonts under
 * `/assets` so `web/src/styles/fonts.css` resolves without network access, and
 * keeps `allowedHosts` aligned with `specsfy serve`.
 */
import { hostname } from "node:os";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import type { StorybookConfig } from "@storybook/react-vite";

// `specsfy serve` starts Storybook with --host <serve.host> and passes the
// accepted names in SPECSFY_ALLOWED_HOSTS; a wildcard host accepts every
// name, so a tailnet address does not get 403.
const host = process.env.HOST?.trim() ?? "";
const allowedHosts: true | string[] =
  host === "0.0.0.0" || host === "::"
    ? true
    : [
        ...new Set([
          hostname(),
          ...(process.env.SPECSFY_ALLOWED_HOSTS ?? "")
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
        ]),
      ];

const config: StorybookConfig = {
  // Spec 0121: the stories of a module (the simple Proxmox screens) live beside its components.
  stories: ["../web/src/components/**/*.stories.tsx", "../web/src/modules/**/*.stories.tsx"],
  addons: ["@storybook/addon-a11y", "@storybook/addon-docs"],
  framework: {
    name: "@storybook/react-vite",
    options: {},
  },
  staticDirs: [{ from: "../brand/fonts", to: "/assets" }],
  async viteFinal(viteConfig) {
    return {
      ...viteConfig,
      plugins: [...(viteConfig.plugins ?? []), tailwindcss()],
      server: { ...viteConfig.server, allowedHosts },
      resolve: {
        ...viteConfig.resolve,
        alias: {
          ...viteConfig.resolve?.alias,
          "@": path.resolve(process.cwd(), "web/src"),
        },
      },
    };
  },
};

export default config;
