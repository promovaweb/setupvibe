/**
 * Sidebar of the shell: the modules of the edition in the order and with the
 * keys of the TUI. Each item has an icon, a label and its key; the active one
 * carries `aria-current="page"`. Docker stays listed with the word
 * "desabilitado" while its access is off. The same list fills the fixed
 * sidebar (from 60rem up, collapsible to icons) and the menu of small screens.
 */
import { Link, useLocation } from "wouter";
import { matchesRoute, type NavItem } from "../../app/modules.ts";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";

interface AppSidebarProps {
  items: readonly NavItem[];
  /** True shows only the icons, with the label as the accessible name. */
  collapsed?: boolean;
  /** Called after an item is chosen, to close the menu of small screens. */
  onNavigate?: () => void;
}

export function AppSidebar({ items, collapsed = false, onNavigate }: AppSidebarProps) {
  const { t } = useI18n();
  const [path] = useLocation();
  return (
    <nav aria-label={t("nav.modules")} className="flex flex-col gap-0.5 p-2">
      {items.map((item) => {
        const active = matchesRoute(item.route, path);
        const Icon = item.icon;
        return (
          <Link
            key={item.id}
            href={item.route}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            title={collapsed ? t(item.labelKey) : undefined}
            data-hit
            className={cn(
              "flex h-9 items-center gap-3 rounded-sm px-3 text-sm font-medium text-ink-2 no-underline transition-colors duration-(--dur-micro) hover:bg-paper-3 hover:text-ink",
              active && "bg-paper text-accent hover:bg-paper hover:text-accent",
              collapsed && "justify-center px-0",
            )}
          >
            <Icon size={18} aria-hidden="true" />
            <span data-label className={cn("min-w-0 flex-1 truncate", collapsed && "sr-only")}>
              {t(item.labelKey)}
            </span>
            {item.disabled ? <span className={cn("text-xs font-normal text-ink-2", collapsed && "sr-only")}>{t("nav.disabled")}</span> : null}
            <kbd className={cn("num text-xs font-normal text-ink-2", collapsed && "sr-only")}>{item.key}</kbd>
          </Link>
        );
      })}
    </nav>
  );
}
