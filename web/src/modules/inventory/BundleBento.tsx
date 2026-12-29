/**
 * Uniform card grid of the Bundles tab of the Inventory (spec 0058, replacing
 * the asymmetric bento of spec 0053): equal-height cards in 1 column on a
 * phone, 2 on medium widths and at most 3 on wide screens.
 *
 * Each card opens with the cover of the kit (`KitCover`), then the title in
 * Space Grotesk, the installed/total state with a StateBadge and a 1-2 line
 * description. The primary action (Install or Update) and "Detalhes", which
 * opens `/inventory/kit-<id>`, share the whole width in two columns. The tools
 * of the kit are listed on its page.
 */
import { ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { enter } from "../../components/shell/PageHeader.tsx";
import { Button } from "../../components/ui/button.tsx";
import { StateBadge } from "../../components/ui/misc.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { Bundle, BundleState, CardState } from "../../lib/types.ts";
import { KitCover } from "./KitCover.tsx";
import { BUNDLE_ICON_COMPONENTS, primaryOf } from "./bundles.ts";

const InstallIcon = conceptIcon("install");
const UpdateIcon = conceptIcon("update");
const FallbackBundleIcon = conceptIcon("inventory");

/** The pill of each state: symbol and colour of the design system, the word of the TUI. */
export const BADGE: Record<BundleState, CardState> = { complete: "ok", partial: "warn", missing: "off", attention: "error", unavailable: "off" };

interface BundleGridProps {
  bundles: readonly Bundle[];
  /** Address of the kit page (`/inventory/kit-<id>`). */
  href: (bundle: Bundle) => string;
  onInstall: (bundle: Bundle) => void;
  onUpdate: (bundle: Bundle) => void;
  first?: number;
}

export function BundleGrid({ bundles, href, onInstall, onUpdate, first = 0 }: BundleGridProps) {
  const { t, language } = useI18n();
  return (
    <div data-bundle-grid="" className="grid grid-cols-1 gap-gutter @xl:grid-cols-2 @4xl:grid-cols-3">
      {bundles.map((bundle, index) => {
        const Icon = BUNDLE_ICON_COMPONENTS[bundle.icon] ?? FallbackBundleIcon;
        const name = bundle.name[language];
        const primary = primaryOf(bundle);
        const target = href(bundle);
        return (
          <article
            key={bundle.id}
            data-bundle-cell={bundle.id}
            style={enter(first + index)}
            onClick={(event) => {
              const targetEl = event.target as HTMLElement | null;
              if (targetEl?.closest("a, button")) return;
              event.currentTarget.querySelector<HTMLAnchorElement>("[data-bundle-card-link]")?.click();
            }}
            className="group relative enter-rise flex h-full min-w-0 cursor-pointer flex-col gap-3 rounded-lg border border-rule bg-raised text-ink motion-safe:transition-[border-color,translate] duration-(--dur-short) ease-out hover:border-rule-strong motion-safe:hover:-translate-y-0.5 has-[a[data-bundle-card-link]:focus-visible]:outline-2 has-[a[data-bundle-card-link]:focus-visible]:outline-offset-2 has-[a[data-bundle-card-link]:focus-visible]:outline-focus"
          >
            <KitCover id={bundle.id} icon={Icon} />
            <div className="flex flex-1 flex-col gap-3 p-4 pt-1">
            <div className="flex min-w-0 items-start gap-3">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <h3 className="m-0 font-display text-base leading-tight font-bold">
                  <Link
                    href={target}
                    data-bundle-name=""
                    data-bundle-card-link=""
                    className="break-words text-ink no-underline outline-2 outline-offset-2 outline-transparent group-hover:text-accent hover:text-accent focus-visible:outline-focus after:absolute after:inset-0 after:z-0 after:rounded-lg after:content-['']"
                  >
                    {name}
                  </Link>
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <StateBadge state={BADGE[bundle.state]}>{t(`bundle.state.${bundle.state}`)}</StateBadge>
                  <span data-bundle-summary="" className="num text-xs text-muted">
                    {t("bun.installedCount", { done: bundle.done, total: bundle.total })}
                  </span>
                </div>
              </div>
            </div>

            <p data-bundle-description="" className="m-0 line-clamp-2 text-sm leading-snug text-ink-2">
              {bundle.description[language]}
            </p>

            <div data-bundle-actions="" className={cn("relative z-10 mt-auto grid gap-2 pt-2", primary === "view" ? "grid-cols-1" : "grid-cols-2")}>
                {primary === "install" ? (
                  <Button
                    variant="primary"
                    className="w-full"
                    onClick={(event) => {
                      event.stopPropagation();
                      onInstall(bundle);
                    }}
                  >
                    <InstallIcon size={15} aria-hidden="true" />
                    {t("bun.install")}
                  </Button>
                ) : primary === "update" ? (
                  <Button
                    variant="primary"
                    className="w-full"
                    onClick={(event) => {
                      event.stopPropagation();
                      onUpdate(bundle);
                    }}
                  >
                    <UpdateIcon size={15} aria-hidden="true" />
                    {t("bun.update")}
                  </Button>
                ) : null}
                <Button variant={primary === "view" ? "primary" : "outline"} className="w-full pointer-coarse:h-11" asChild>
                  <Link href={target}>
                    {t("bun.details")}
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </Button>
            </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

/** Alias kept for imports while callers migrate to BundleGrid. */
export const BundleBento = BundleGrid;
