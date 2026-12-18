/**
 * Inertia entry of the SetupVibe web mockup (spec 0082, T008).
 *
 * Mounts the real SetupVibe theme, palette and stylesheet before rendering the
 * Inertia page for each screen in `resources/js/pages/`.
 */
import "../css/app.css";
import { createInertiaApp } from "@inertiajs/react";
import type { ComponentType } from "react";
import { createRoot } from "react-dom/client";
import { applyPalette, applyTheme, DEFAULT_PALETTE, themeFromTui } from "../../web/src/lib/theme.ts";

interface GlobMeta {
  glob<T>(pattern: string): Record<string, () => Promise<T>>;
}

const pages = (import.meta as unknown as GlobMeta).glob<{ default: ComponentType }>("./pages/**/*.tsx");

function kebab(name: string): string {
  return name
    .split("/")
    .map((part) => part.replace(/([a-z0-9])([A-Z])/gu, "$1-$2").toLowerCase())
    .join("/");
}

/** Applies the initial SetupVibe theme and palette from URL query or defaults (`night`, `pt-BR`). */
function applyInitialAppearance(): void {
  if (typeof document === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  const rawTheme = params.get("theme");
  const tuiTheme = rawTheme === "day" || rawTheme === "light" ? "day" : rawTheme === "terminal" || rawTheme === "system" ? "terminal" : "night";
  applyTheme(themeFromTui(tuiTheme));
  applyPalette(DEFAULT_PALETTE);
  const rawLang = params.get("lang");
  document.documentElement.lang = rawLang === "en" ? "en" : "pt-BR";
}

applyInitialAppearance();

void createInertiaApp({
  title: (title) => (title ? `${title} · SetupVibe` : "SetupVibe"),
  resolve: async (name) => {
    for (const candidate of [name, name.toLowerCase(), kebab(name)]) {
      const load = pages[`./pages/${candidate}.tsx`];
      if (load) return (await load()).default;
    }
    throw new Error(`Page not found in resources/js/pages/: ${name}`);
  },
  setup({ el, App, props }) {
    createRoot(el).render(<App {...props} />);
  },
});
