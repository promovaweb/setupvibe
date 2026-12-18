/**
 * Global Storybook preview for SetupVibe web components (spec 0082, T007).
 *
 * Loads the real web stylesheet and local fonts, exposes toolbar controls for
 * the brightness theme (`night`, `day`, `terminal`) and interface language
 * (`pt-BR`, `en`), and wraps every story in `I18nProvider`.
 */
import { useEffect, type ReactNode } from "react";
import type { Preview } from "@storybook/react-vite";
import { I18nProvider, useI18n, type Language } from "../web/src/lib/i18n.tsx";
import {
  applyPalette,
  applyTheme,
  DEFAULT_PALETTE,
  themeFromTui,
} from "../web/src/lib/theme.ts";
import { MemoryRouter } from "./decorators.tsx";
import "../web/src/styles/fonts.css";
import "../web/src/styles/app.css";

type StoryTheme = "night" | "day" | "terminal";

function StoryProviders({
  theme,
  language,
  layout,
  children,
}: {
  theme: StoryTheme;
  language: Language;
  layout?: string;
  children: ReactNode;
}) {
  const { setLanguage } = useI18n();

  useEffect(() => {
    if (typeof document === "undefined") return;
    applyTheme(themeFromTui(theme));
    applyPalette(DEFAULT_PALETTE);
  }, [theme]);

  useEffect(() => {
    setLanguage(language);
  }, [language, setLanguage]);

  const padded = layout !== "fullscreen";

  return (
    <div
      className={
        padded
          ? "min-h-[160px] bg-paper p-4 text-ink antialiased sm:p-6"
          : "min-h-dvh bg-paper text-ink antialiased"
      }
    >
      {children}
    </div>
  );
}

const preview: Preview = {
  globalTypes: {
    theme: {
      name: "Theme",
      description: "SetupVibe brightness mode (night, day, terminal)",
      defaultValue: "night",
      toolbar: {
        icon: "mirror",
        items: [
          { value: "night", title: "Night (dark)" },
          { value: "day", title: "Day (light)" },
          { value: "terminal", title: "Terminal (system)" },
        ],
        dynamicTitle: true,
      },
    },
    language: {
      name: "Language",
      description: "Interface language",
      defaultValue: "pt-BR",
      toolbar: {
        icon: "globe",
        items: [
          { value: "pt-BR", title: "Português (pt-BR)" },
          { value: "en", title: "English (en)" },
        ],
        dynamicTitle: true,
      },
    },
  },
  decorators: [
    (Story, context) => {
      const rawTheme = context.globals.theme;
      const theme: StoryTheme =
        rawTheme === "day" || rawTheme === "terminal" ? rawTheme : "night";
      const language: Language =
        context.globals.language === "en" ? "en" : "pt-BR";
      const layout = context.parameters?.layout as string | undefined;

      return (
        <I18nProvider>
          <MemoryRouter>
            <StoryProviders theme={theme} language={language} layout={layout}>
              <Story />
            </StoryProviders>
          </MemoryRouter>
        </I18nProvider>
      );
    },
  ],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    a11y: {
      test: "todo",
    },
  },
};

export default preview;
