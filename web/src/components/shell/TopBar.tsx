/**
 * Top bar of the shell, over the content and at the right of the sidebar
 * (specs 0044 and 0073): the menu button of small screens, the breadcrumb
 * (the edition pill linking to `/settings/edition`, the machine hostname and
 * the screen), the live connection, the language, the theme and the account
 * menu, labelled "Conta" since spec 0039 (the account has no username). The
 * theme is a group of three radios with an icon each (DEC-007), not a select.
 * `Preferences` (language and theme) also goes in the menu of small screens.
 */
import { Keyboard, LogOut, Menu, Monitor, Moon, Settings, Sun, UserRound, type LucideIcon } from "lucide-react";
import { Link } from "wouter";
import mark from "../../../../brand/logo/icon.svg";
import { useApp } from "../../app/state.tsx";
import { LANGUAGES, useI18n } from "../../lib/i18n.tsx";
import { THEMES, type Theme } from "../../lib/theme.ts";
import { cn } from "../../lib/cn.ts";
import { OsIcon, resolveOsIcon } from "../brand/OsIcon.tsx";
import { Button } from "../ui/button.tsx";
import { DropdownMenu, Segmented } from "../ui/misc.tsx";
import { ConnectionBadge } from "./ConnectionBadge.tsx";

interface TopBarProps {
  /** Label of the open screen, the last item of the breadcrumb. */
  current: string;
  menuOpen: boolean;
  onMenu(): void;
  onShortcuts(): void;
  onSettings(): void;
}

const THEME_ICONS: Record<Theme, LucideIcon> = { light: Sun, dark: Moon, system: Monitor };

/** Language and theme: in the top bar from the small breakpoint up, in the menu of small screens below it. */
export function Preferences({ className }: { className?: string }) {
  const { t, language, setLanguage } = useI18n();
  const { theme, setTheme } = useApp();
  return (
    <div className={cn("items-center gap-2", className)}>
      <div role="group" aria-label={t("top.language")} className="flex gap-0.5 rounded-md border border-rule bg-well p-0.5">
        {LANGUAGES.map((code) => (
          <button
            key={code}
            type="button"
            aria-pressed={language === code}
            onClick={() => setLanguage(code)}
            className="h-8 rounded-sm border border-transparent px-2 text-sm font-medium text-ink-2 transition-colors duration-(--dur-micro) hover:text-ink active:bg-paper-3 aria-pressed:border-rule aria-pressed:bg-raised aria-pressed:text-ink"
          >
            {code === "pt-BR" ? "PT" : "EN"}
          </button>
        ))}
      </div>
      <Segmented iconOnly label={t("top.theme")} value={theme} onChange={setTheme} options={THEMES.map((name) => ({ value: name, label: t(`theme.${name}`), icon: THEME_ICONS[name] }))} />
    </div>
  );
}

export function TopBar({ current, menuOpen, onMenu, onShortcuts, onSettings }: TopBarProps) {
  const { t } = useI18n();
  const { system, signOut } = useApp();
  const osInfo = system ? resolveOsIcon(system.edition, system.os) : undefined;
  return (
    <header className="vt-top sticky top-0 z-300 flex h-(--topbar) items-center gap-2 border-b border-rule bg-raised px-3 sm:gap-3 sm:px-5 lg:px-6 2xl:px-8">
      <Button variant="ghost" className="lg:hidden" aria-expanded={menuOpen} aria-controls="sv-menu" onClick={onMenu}>
        <Menu size={18} aria-hidden="true" />
        {t("nav.menu")}
      </Button>
      <img src={mark} alt={t("app.name")} width={24} height={24} className="size-6 shrink-0 max-sm:hidden lg:hidden" />
      <nav aria-label={t("top.breadcrumb")} className="min-w-0 flex-1">
        <ol className="flex min-w-0 items-center gap-2 text-sm">
          {system ? (
            <li className="flex shrink-0 items-center gap-2">
              <Link
                href="/settings/edition"
                data-edition-pill=""
                title={osInfo?.label}
                aria-label={`${t("top.edition")}: ${system.edition}`}
                className="inline-flex h-6 items-center gap-1.5 rounded-full border border-rule bg-well px-2.5 font-mono text-xs leading-none font-medium text-ink no-underline transition-colors duration-(--dur-micro) hover:border-rule-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                <OsIcon edition={system.edition} os={system.os} size={14} className="shrink-0 text-ink-2" />
                <span>{system.edition}</span>
              </Link>
              <span aria-hidden="true" className={cn("text-muted", !current && "hidden sm:inline")}>
                /
              </span>
            </li>
          ) : null}
          {system ? (
            <li className="hidden min-w-0 items-center gap-2 sm:flex">
              <Link href="/" className="truncate font-medium text-ink-2 hover:text-ink">
                {system.hostname}
              </Link>
              {current ? (
                <span aria-hidden="true" className="text-muted">
                  /
                </span>
              ) : null}
            </li>
          ) : null}
          {current ? (
            <li aria-current="page" className="min-w-0 truncate font-semibold">
              {current}
            </li>
          ) : null}
        </ol>
      </nav>

      <ConnectionBadge />
      <Preferences className="hidden sm:flex" />
      <DropdownMenu
        label={t("top.account")}
        trigger={
          <>
            <UserRound size={18} aria-hidden="true" />
            <span className="max-sm:sr-only">{t("top.account")}</span>
          </>
        }
        items={[
          { label: t("nav.settings"), icon: Settings, onSelect: onSettings },
          { label: t("top.shortcuts"), icon: Keyboard, onSelect: onShortcuts },
          { label: t("top.signOut"), icon: LogOut, onSelect: () => void signOut() },
        ]}
      />
    </header>
  );
}
