/**
 * The bento of the Bundles tab of the Inventory (spec 0051, FR-006): one cell
 * per install bundle with its icon, name, description, meter of
 * installed/total, state as symbol, colour and word, and its main action. A
 * bundle with something missing or to fix takes a cell twice as wide (four
 * columns, one row) with the list of what is missing in two columns (up to
 * six items and "mais N"). The whole cell opens the
 * bundle (its name is the link, stretched over the cell); the action button
 * sits above that link.
 *
 * The columns follow the width of the region (container queries): one on a
 * phone, four from 36rem, six from 56rem and eight from 96rem, so the grid is
 * fluid from 1366 to 2560 px. The bento reads how many columns the grid draws
 * and closes the last row (bundleSizes), so no hole stays. Names wrap instead
 * of being cut. The cells enter in sequence by the motion tokens and stand
 * still under reduced motion; hover and focus lift the cell.
 */
import { ArrowUpRight, Download, Package, RefreshCw } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { enter } from "../../components/shell/PageHeader.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Meter, StateBadge } from "../../components/ui/misc.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { Bundle, BundleState, CardState } from "../../lib/types.ts";
import { BUNDLE_ICON_COMPONENTS, bundleSizes, primaryOf, spanOf } from "./bundles.ts";

/** The pill of each state: symbol and colour of the design system, the word of the TUI. */
export const BADGE: Record<BundleState, CardState> = { complete: "ok", partial: "warn", missing: "off", attention: "error", unavailable: "off" };
const SHOWN = 6;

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
        const percent = bundle.total ? (bundle.done / bundle.total) * 100 : 0;
        const left = [...bundle.missing, ...bundle.outdated];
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
              <span data-cell-icon="" aria-hidden="true" className={cn("flex shrink-0 items-center justify-center rounded-md motion-safe:transition-transform duration-(--dur-short) ease-out motion-safe:group-hover:scale-105", large ? "size-10 bg-accent text-accent-ink" : "size-9 bg-well text-ink-2")}>
                <Icon size={large ? 20 : 18} />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <h3 className="m-0 font-display text-base leading-tight font-bold">
                  {/* The name is the link of the cell, stretched over it: the whole cell opens the bundle. */}
                  <Link href={href(bundle)} data-bundle-name="" className="break-words text-ink no-underline after:absolute after:inset-0 after:rounded-lg after:content-[''] focus-visible:outline-none">
                    {name}
                  </Link>
                </h3>
                <StateBadge state={BADGE[bundle.state]}>{t(`bundle.state.${bundle.state}`)}</StateBadge>
              </div>
              <ArrowUpRight size={15} aria-hidden="true" className="shrink-0 text-muted opacity-0 motion-safe:transition-opacity duration-(--dur-micro) group-focus-within:opacity-100 group-hover:opacity-100" />
            </div>
            <p data-bundle-description="" className={cn("m-0 text-sm leading-snug text-ink-2", !large && "line-clamp-2")}>
              {bundle.description[language]}
            </p>
            <div className="flex items-center gap-3">
              <Meter value={percent} label={t("bun.meter", { name, done: bundle.done, total: bundle.total })} tone={bundle.state === "attention" ? "warn" : bundle.state === "complete" ? "ok" : "accent"} className="flex-1" />
              <span data-cell-fact="" className="num shrink-0 text-sm font-semibold whitespace-nowrap">
                {bundle.done}/{bundle.total}
              </span>
            </div>
            {large && left.length ? (
              <ul aria-label={t("bun.missingIn", { name })} className="m-0 grid list-none grid-cols-1 gap-x-6 gap-y-1 p-0 text-sm @md:grid-cols-2">
                {left.slice(0, SHOWN).map((id) => {
                  const item = bundle.items.find((entry) => entry.id === id);
                  return (
                    <li key={id} className="flex min-w-0 items-baseline gap-2">
                      <span aria-hidden="true" className={cn("size-1.5 shrink-0 translate-y-[-1px] rounded-full", bundle.outdated.includes(id) ? "bg-warn" : "bg-accent")} />
                      <code className="font-mono text-xs">{id}</code>
                      <span className="min-w-0 truncate text-ink-2">{t(`status.${item?.status ?? "available"}`)}</span>
                    </li>
                  );
                })}
                {left.length > SHOWN ? <li className="text-ink-2">{t("bun.more", { n: left.length - SHOWN })}</li> : null}
              </ul>
            ) : null}
            <div className="relative z-10 mt-auto flex flex-wrap items-center gap-2">
              {primary === "install" ? (
                <Button variant={large ? "primary" : "outline"} onClick={() => onInstall(bundle)}>
                  <Download size={15} aria-hidden="true" />
                  {bundle.done ? t("bun.installMissing") : t("bun.install")}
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
