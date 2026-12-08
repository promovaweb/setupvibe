/**
 * Detail of an install bundle (spec 0051, FR-006), at `/inventory?bundle=<id>`:
 * the description, the meter and the state, then every item in the order of
 * the bundle with its status and version. Each item still missing or outdated
 * has a Switch: off leaves it out of "Instalar" and "Atualizar" (the label of
 * spec 0053; install still reaches only what is not installed yet).
 * Both open the operation dialog: `bundle install <id> --exclude <items>` and
 * `update <outdated items>`, the commands the TUI and the MCP run. The name of each item opens its
 * drawer (spec 0052).
 */
import { Download, RefreshCw } from "lucide-react";
import { useState } from "react";
import { DetailPanel } from "../../components/data/DetailPanel.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Meter, StateBadge } from "../../components/ui/misc.tsx";
import { Switch } from "../../components/ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { Bundle } from "../../lib/types.ts";
import { BADGE } from "./BundleBento.tsx";
import { toneOf } from "./model.ts";

interface BundleDetailProps {
  bundle: Bundle;
  closeHref: string;
  /** Installs the missing items, without the ones left out. */
  onInstall(bundle: Bundle, excluded: string[]): void;
  /** Updates these outdated items. */
  onUpdate(bundle: Bundle, ids: string[]): void;
  /** Opens the drawer of an item (spec 0052). */
  onOpenItem(id: string): void;
}

export function BundleDetail({ bundle, closeHref, onInstall, onUpdate, onOpenItem }: BundleDetailProps) {
  const { t, language } = useI18n();
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const name = bundle.name[language];
  const targets = bundle.missing.filter((id) => !excluded.has(id));
  const updates = bundle.outdated.filter((id) => !excluded.has(id));
  const toggle = (id: string, on: boolean) => {
    const next = new Set(excluded);
    if (on) next.delete(id);
    else next.add(id);
    setExcluded(next);
  };
  return (
    <DetailPanel
      title={name}
      closeHref={closeHref}
      closeLabel={t("detail.close")}
      footer={
        <>
          {targets.length ? (
            <Button variant="primary" onClick={() => onInstall(bundle, bundle.missing.filter((id) => excluded.has(id)))}>
              <Download size={16} aria-hidden="true" />
              {t("bun.install")}
            </Button>
          ) : null}
          {updates.length ? (
            <Button variant={targets.length ? "outline" : "primary"} onClick={() => onUpdate(bundle, updates)}>
              <RefreshCw size={16} aria-hidden="true" />
              {t("bun.update")}
            </Button>
          ) : null}
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="m-0 text-ink-2">{bundle.description[language]}</p>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <StateBadge state={BADGE[bundle.state]}>{t(`bundle.state.${bundle.state}`)}</StateBadge>
            <span className="num text-sm font-semibold">{t("bun.progress", { done: bundle.done, total: bundle.total })}</span>
          </div>
          <Meter value={bundle.total ? (bundle.done / bundle.total) * 100 : 0} label={t("bun.meter", { name, done: bundle.done, total: bundle.total })} tone={bundle.state === "complete" ? "ok" : bundle.state === "attention" ? "warn" : "accent"} />
        </div>
        <ul aria-label={t("bun.items")} className="m-0 flex list-none flex-col divide-y divide-rule p-0">
          {bundle.items.map((item) => {
            const choosable = bundle.missing.includes(item.id) || bundle.outdated.includes(item.id);
            return (
              <li key={item.id} data-bundle-item={item.id} className="flex min-w-0 items-center gap-3 py-2.5">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  {/* The name opens the drawer of the item over the bento (spec 0052). */}
                  <button type="button" onClick={() => onOpenItem(item.id)} className="flex min-w-0 cursor-pointer flex-wrap items-baseline gap-x-2 self-start rounded-sm border-0 bg-transparent p-0 text-left outline-2 outline-offset-2 outline-transparent focus-visible:outline-focus">
                    <code className="font-mono text-sm text-ink">{item.id}</code>
                    <span className="min-w-0 text-sm text-ink-2 underline-offset-2 hover:underline">{item.name}</span>
                  </button>
                  <span className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone={toneOf(item.status)}>{t(`status.${item.status}`)}</StatusBadge>
                    <span className="num text-xs text-muted">{item.installed && item.installed !== item.version ? `${item.installed} → ${item.version}` : item.version}</span>
                  </span>
                </div>
                {choosable ? <Switch size="sm" aria-label={t("bun.include", { id: item.id })} checked={!excluded.has(item.id)} onCheckedChange={(on) => toggle(item.id, on)} /> : null}
              </li>
            );
          })}
        </ul>
      </div>
    </DetailPanel>
  );
}
