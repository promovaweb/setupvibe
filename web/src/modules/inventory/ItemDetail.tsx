/**
 * Detail of an item of the Inventory (spec 0034, FR-001): name, id,
 * description, versions, method, status and site (or the other copy), with
 * the actions its status allows. Each action opens the plan of its command.
 */
import { DetailPanel, Facts } from "../../components/data/DetailPanel.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { InventoryItem } from "../../lib/types.ts";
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
              {t("btn.install")}
            </Button>
          ) : null}
          {canUpdate(item) ? (
            <Button variant="primary" onClick={() => onAction("update", [item.id])}>
              {t("btn.update")}
            </Button>
          ) : null}
          {canRemove(item) ? (
            <Button variant="danger" onClick={() => onAction("remove", [item.id])}>
              {t("btn.remove")}
            </Button>
          ) : null}
        </>
      }
    >
      <p className="text-ink-2">{description}</p>
      <Facts
        rows={[
          [t("inv.c.id"), <span className="font-mono">{item.id}</span>],
          [t("inv.status"), <StatusBadge tone={toneOf(item.status)}>{t(`status.${item.status}`)}</StatusBadge>],
          [t("inv.pinned"), <span className="num">{item.version}</span>],
          [t("inv.installedVersion"), item.installed ? <span className="num">{item.installed}</span> : undefined],
          [t("inv.method"), item.method],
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
    </DetailPanel>
  );
}
