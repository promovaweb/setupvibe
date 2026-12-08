/**
 * Detail of an item of the Inventory (spec 0034, FR-001): name, id,
 * description, versions, method, status and site (or the other copy), with
 * the actions its status allows. Each action opens the plan of its command.
 * Spec 0042: the status says what it means and the method how it installs.
 */
import { DetailPanel, Facts } from "../../components/data/DetailPanel.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { InlineCode } from "../../components/ui/inline-code.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { InventoryItem } from "../../lib/types.ts";
import { ArrowRight, Download, RefreshCw, Trash2 } from "lucide-react";
import { Link } from "wouter";
import { MethodNote } from "./MethodNote.tsx";
import { canInstall, canRemove, canUpdate, toneOf } from "./model.ts";

interface ItemDetailProps {
  item: InventoryItem;
  closeHref: string;
  onAction(verb: "install" | "update" | "remove", ids: string[]): void;
}

export function ItemDetail({ item, closeHref, onAction }: ItemDetailProps) {
  const { t, language } = useI18n();
  const description = typeof item.description === "string" ? item.description : item.description[language];
  return (
    <DetailPanel
      title={item.name}
      closeHref={closeHref}
      closeLabel={t("detail.close")}
      footer={
        <>
          {canInstall(item) ? (
            <Button variant="primary" onClick={() => onAction("install", [item.id])}>
              <Download size={16} aria-hidden="true" />
              {t("btn.install")}
            </Button>
          ) : null}
          {canUpdate(item) ? (
            <Button variant="primary" onClick={() => onAction("update", [item.id])}>
              <RefreshCw size={16} aria-hidden="true" />
              {t("btn.update")}
            </Button>
          ) : null}
          {canRemove(item) ? (
            <Button variant="danger" onClick={() => onAction("remove", [item.id])}>
              <Trash2 size={16} aria-hidden="true" />
              {t("btn.remove")}
            </Button>
          ) : null}
        </>
      }
    >
      {/* One column with its own gap: the phone sheet of DetailPanel stacks its children with none. */}
      <div className="flex flex-col gap-4">
        <p className="text-ink-2">
          <InlineCode text={description} />
        </p>
        <p data-status-note className="text-sm">
          <StatusBadge tone={toneOf(item.status)}>{t(`status.${item.status}`)}</StatusBadge> <span className="text-ink-2">{t(`legend.${item.status}`)}</span>
        </p>
        <Facts
          rows={[
            [t("inv.c.id"), <span className="font-mono">{item.id}</span>],
            [t("inv.pinned"), <span className="num">{item.version}</span>],
            [t("inv.installedVersion"), item.installed ? <span className="num">{item.installed}</span> : undefined],
            [t("inv.method"), <MethodNote method={item.method} />],
            ...(item.elsewhere ? ([[t("inv.elsewhere"), <span className="font-mono text-sm">{item.elsewhere}</span>]] as const) : []),
            ...(item.homepage
              ? ([
                  [
                    t("inv.site"),
                    <a href={item.homepage} target="_blank" rel="noreferrer" className="text-accent">
                      {item.homepage}
                    </a>,
                  ],
                ] as const)
              : []),
          ]}
        />
        {/* The whole screen of the item, with the plan and the versions side by side (spec 0042, AC-013). */}
        <Link href={`/inventory/${encodeURIComponent(item.id)}`} className="inline-flex items-center gap-1.5 self-start text-sm font-medium text-accent">
          {t("item.open")}
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </DetailPanel>
  );
}
