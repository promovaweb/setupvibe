/**
 * The bento of the Bundles tab of the Inventory (spec 0051, redrawn by spec
 * 0053): one cell per install bundle with its icon, name, description, the
 * tools that make it (their ids in a small mono line, "mais N" past what
 * fits) and its main action. No meter, no installed/total count, no list of
 * what is missing: the state of each item lives in the detail of the bundle.
 * The badge says Completo, Não instalado or Requer atenção; a partial bundle
 * has none (spec 0053, DEC-004). The whole cell opens the bundle (its name is
 * the link, stretched over the cell); the action button sits above that link.
 *
 * The columns follow the width of the region (container queries): one on a
 * phone, four from 36rem, six from 56rem and eight from 96rem. The size of a
 * cell comes from how many tools the bundle has (bundleSizes), never from its
 * state, and the bento reads how many columns the grid draws to close the
 * last row, so no hole stays. Names wrap instead of being cut. The cells
 * enter in sequence by the motion tokens and stand still under reduced
 * motion; hover and focus lift the cell.
 */
import { ArrowUpRight, Download, Package, RefreshCw } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { enter } from "../../components/shell/PageHeader.tsx";
import { Button } from "../../components/ui/button.tsx";
import { StateBadge } from "../../components/ui/misc.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { Bundle, BundleState, CardState } from "../../lib/types.ts";
import { BUNDLE_ICON_COMPONENTS, bundleSizes, primaryOf, shownOf, spanOf } from "./bundles.ts";

/** The pill of each state: symbol and colour of the design system, the word of the TUI. */
export const BADGE: Record<BundleState, CardState> = { complete: "ok", partial: "warn", missing: "off", attention: "error", unavailable: "off" };
/** The badge a cell shows: none for a partial bundle (spec 0053, DEC-004). */
const CELL_BADGE: Partial<Record<BundleState, true>> = { complete: true, missing: true, attention: true, unavailable: true };

/** The number of columns the grid draws now, read from its computed tracks and kept in step with its width. */
function useColumns(fixed?: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(0);
  useLayoutEffect(() => {
    const element = ref.current;
    if (fixed || !element || typeof getComputedStyle !== "function") return;
    const read = () => {
      const tracks = getComputedStyle(element).gridTemplateColumns.trim();
      const count = tracks && tracks !== "none" ? tracks.split(/\s+/).length : 0;
      setColumns((current) => (current === count ? current : count));
    };
    read();
    if (typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(read);
    observer.observe(element);
    return () => observer.disconnect();
  }, [fixed]);
  return [ref, fixed ?? columns] as const;
}

interface BundleBentoProps {
  bundles: readonly Bundle[];
  /** Address of the detail of a bundle. */
  href: (bundle: Bundle) => string;
  onInstall: (bundle: Bundle) => void;
  onUpdate: (bundle: Bundle) => void;
  first?: number;
  columns?: number;
}

export function BundleBento({ bundles, href, onInstall, onUpdate, first = 0, columns: fixed }: BundleBentoProps) {
  const { t, language } = useI18n();
  const [grid, columns] = useColumns(fixed);
  const cells = bundleSizes(bundles, columns);
  return (
    <div ref={grid} data-bundle-bento="" className="grid grid-flow-dense auto-rows-[minmax(7.5rem,auto)] grid-cols-1 gap-gutter @xl:grid-cols-4 @4xl:grid-cols-6 @[96rem]:grid-cols-8">
      {bundles.map((bundle, index) => {
        const cell = cells[index]!;
        const large = cell.size === "large";
        const Icon = BUNDLE_ICON_COMPONENTS[bundle.icon] ?? Package;
        const name = bundle.name[language];
        const primary = primaryOf(bundle);
        const shown = shownOf(cell);
        const tools = bundle.items.map((item) => item.id);
        return (
          <article
            key={bundle.id}
            data-bundle-cell={bundle.id}
            data-size={cell.size}
            style={enter(first + index)}
            className={cn(
              "enter-rise group @container relative flex min-w-0 flex-col gap-3 rounded-lg border border-rule bg-raised p-4 text-ink motion-safe:transition-[border-color,box-shadow,translate] duration-(--dur-short) ease-out focus-within:border-accent hover:border-accent hover:shadow-sm motion-safe:hover:-translate-y-0.5",
              spanOf(cell),
            )}
          >
            <div className="flex min-w-0 items-start gap-3">
              <span data-cell-icon="" aria-hidden="true" className={cn("flex shrink-0 items-center justify-center rounded-md motion-safe:transition-transform duration-(--dur-short) ease-out motion-safe:group-hover:scale-105", large ? "size-10 bg-well text-ink" : "size-9 bg-well text-ink-2")}>
                <Icon size={large ? 20 : 18} />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <h3 className="m-0 font-display text-base leading-tight font-bold">
                  {/* The name is the link of the cell, stretched over it: the whole cell opens the bundle. */}
                  <Link href={href(bundle)} data-bundle-name="" className="break-words text-ink no-underline after:absolute after:inset-0 after:rounded-lg after:content-[''] focus-visible:outline-none">
                    {name}
                  </Link>
                </h3>
                {CELL_BADGE[bundle.state] ? <StateBadge state={BADGE[bundle.state]}>{t(`bundle.state.${bundle.state}`)}</StateBadge> : null}
              </div>
              <ArrowUpRight size={15} aria-hidden="true" className="shrink-0 text-muted opacity-0 motion-safe:transition-opacity duration-(--dur-micro) group-focus-within:opacity-100 group-hover:opacity-100" />
            </div>
            <p data-bundle-description="" className="m-0 line-clamp-2 text-sm leading-snug text-ink-2">
              {bundle.description[language]}
            </p>
            {/* What makes the bundle: the tools by id, without a state per item (spec 0053, FR-002). */}
            <ul data-bundle-tools="" aria-label={t("bun.toolsOf", { name })} className="m-0 flex list-none flex-wrap gap-x-2 gap-y-0.5 p-0 font-mono text-xs leading-5 text-ink-2">
              {tools.slice(0, shown).map((id) => (
                <li key={id} className="min-w-0">
                  <code className="font-mono">{id}</code>
                </li>
              ))}
              {tools.length > shown ? <li data-more="" className="font-sans text-muted">{t("bun.more", { n: tools.length - shown })}</li> : null}
            </ul>
            <div className="relative z-10 mt-auto flex flex-wrap items-center gap-2">
              {primary === "install" ? (
                <Button variant="outline" onClick={() => onInstall(bundle)}>
                  <Download size={15} aria-hidden="true" />
                  {t("bun.install")}
                </Button>
              ) : primary === "update" ? (
                <Button variant="primary" onClick={() => onUpdate(bundle)}>
                  <RefreshCw size={15} aria-hidden="true" />
                  {t("bun.update")}
                </Button>
              ) : (
                <Link href={href(bundle)} className="text-sm font-medium text-accent underline-offset-4 hover:underline">
                  {t("bun.view")}
                </Link>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
