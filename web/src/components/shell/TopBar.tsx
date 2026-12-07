/**
 * Top bar of the shell: the menu button of small screens, the breadcrumb
 * (the machine, then the screen), the edition, the live connection, the
 * language, the theme and the account menu, labelled "Conta" since spec 0039
 * (the account has no username). `Preferences` (language and
 * theme) also goes in the menu sheet, where small screens find it.
 */
import { Menu, UserRound } from "lucide-react";
import { Link } from "wouter";
import { useApp } from "../../app/state.tsx";
import { LANGUAGES, useI18n } from "../../lib/i18n.tsx";
import { THEMES, type Theme } from "../../lib/theme.ts";
import { cn } from "../../lib/cn.ts";
import { Button } from "../ui/button.tsx";
import { Select } from "../ui/field.tsx";
import { DropdownMenu } from "../ui/misc.tsx";
import { ConnectionBadge } from "./ConnectionBadge.tsx";

interface TopBarProps {
  /** Label of the open screen, the last item of the breadcrumb. */
  current: string;
  menuOpen: boolean;
  onMenu(): void;
  onShortcuts(): void;
  onSettings(): void;
}

/** Language and theme: in the top bar from the small breakpoint up, in the menu sheet below it. */
export function Preferences({ className }: { className?: string }) {
  const { t, language, setLanguage } = useI18n();
  const { theme, setTheme } = useApp();
  return (
    <div className={cn("items-center gap-3", className)}>
      <div role="group" aria-label={t("top.language")} className="flex rounded-sm border border-muted">
        {LANGUAGES.map((code) => (
          <button
            key={code}
            type="button"
            aria-pressed={language === code}
            onClick={() => setLanguage(code)}
            className="h-[2.125rem] px-2 text-sm font-medium text-ink-2 transition-colors duration-(--dur-micro) first:rounded-l-sm last:rounded-r-sm hover:bg-paper-3 aria-pressed:bg-paper-3 aria-pressed:text-ink"
          >
            {code === "pt-BR" ? "PT" : "EN"}
          </button>
        ))}
      </div>
      <Select aria-label={t("top.theme")} value={theme} onChange={(event) => setTheme(event.target.value as Theme)} className="h-9 w-auto text-sm">
        {THEMES.map((name) => (
          <option key={name} value={name}>
            {t(`theme.${name}`)}
          </option>
        ))}
      </Select>
    </div>
  );
}

export function TopBar({ current, menuOpen, onMenu, onShortcuts, onSettings }: TopBarProps) {
  const { t } = useI18n();
  const { system, signOut } = useApp();
  return (
    <header className="sticky top-0 z-300 flex h-(--topbar) items-center gap-3 border-b border-rule bg-paper-2 px-3 lg:px-4">
      <Button variant="ghost" className="lg:hidden" aria-expanded={menuOpen} aria-controls="sv-menu" onClick={onMenu}>
        <Menu size={18} aria-hidden="true" />
        {t("nav.menu")}
      </Button>
      <Link href="/" aria-label={t("app.name")} className="hidden font-display text-lg font-extrabold text-ink no-underline lg:block lg:w-[calc(var(--sidebar)-0.25rem)]">
        SetupVibe
      </Link>
      <nav aria-label={t("top.breadcrumb")} className="min-w-0 flex-1">
        <ol className="flex min-w-0 items-center gap-2 text-sm">
          <li className="hidden min-w-0 items-center gap-2 sm:flex">
            {system ? (
              <Link href="/" className="truncate font-medium text-ink-2 hover:text-ink">
                {system.hostname}
              </Link>
            ) : null}
            <span aria-hidden="true" className="text-ink-2">
              /
            </span>
          </li>
          <li aria-current="page" className="truncate font-semibold">
            {current}
          </li>
        </ol>
      </nav>
      {system ? (
        <span className="hidden rounded-sm border border-rule px-2 py-0.5 text-sm text-ink-2 sm:inline" title={t("top.edition")}>
          <span className="sr-only">{t("top.edition")}: </span>
          {system.edition}
        </span>
      ) : null}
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
          { label: t("nav.settings"), onSelect: onSettings },
          { label: t("top.shortcuts"), onSelect: onShortcuts },
          { label: t("top.signOut"), onSelect: () => void signOut() },
        ]}
      />
    </header>
  );
}
