/**
 * Network machines table for `/tailscale/network` (spec 0117, T041).
 *
 * Uses `DataGrid flush` inside a `Panel` with the mandatory ID column and full
 * row links to `/tailscale/network/devices/:id`. Omits columns that are empty
 * across all rows, and renders stacked cards below the lg breakpoint.
 */
import { useMemo } from "react";
import { Network } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, type GridColumn } from "../data/DataGrid.tsx";
import { StatusBadge } from "../state/StatusBadge.tsx";
import { Panel, PanelHeader } from "../ui/misc.tsx";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { TailscaleNetworkDevice } from "../../lib/types.ts";
import "../../modules/tailscale/network-messages.ts";

export interface NetworkDevicesTableProps {
  devices: TailscaleNetworkDevice[];
}

export function NetworkDevicesTable({ devices }: NetworkDevicesTableProps) {
  const { t, language } = useI18n();
  const hasTags = devices.some((d) => d.tags.length > 0);

  const seenLabel = (d: TailscaleNetworkDevice) => {
    if (d.connected) return t("tsn.net.connectedNow");
    return d.lastSeen ? dateTime(d.lastSeen, language) : t("tsn.net.neverSeen");
  };

  const expiryLabel = (d: TailscaleNetworkDevice) => {
    if (d.keyExpiryDisabled) return t("tsn.net.noExpiry");
    return d.keyExpiry ? dateTime(d.keyExpiry, language) : "—";
  };

  const columns = useMemo<GridColumn<TailscaleNetworkDevice>[]>(() => {
    const list: GridColumn<TailscaleNetworkDevice>[] = [
      {
        id: "id",
        header: t("tsn.net.colId"),
        accessorKey: "id",
        nowrap: true,
        cell: (cell) => <span className="num font-mono text-xs text-ink-2">{cell.row.original.id}</span>,
      },
      {
        id: "name",
        header: t("tsn.net.colName"),
        accessorKey: "name",
        grow: true,
      },
    ];
    if (hasTags) {
      list.push({
        id: "tags",
        header: t("tsn.net.colTags"),
        accessorFn: (d) => d.tags.join(", ") || d.user || "—",
        cell: (cell) => {
          const d = cell.row.original;
          return <span className="font-mono text-xs text-ink-2">{d.tags.join(", ") || d.user || "—"}</span>;
        },
      });
    }
    list.push(
      {
        id: "approval",
        header: t("tsn.net.colApproval"),
        accessorFn: (d) => (d.authorized ? t("tsn.net.approvedBadge") : t("tsn.net.waitingBadge")),
        cell: (cell) => {
          const d = cell.row.original;
          return (
            <span className="flex flex-wrap items-center gap-1.5">
              <StatusBadge tone={d.authorized ? "ok" : "warn"}>
                {d.authorized ? t("tsn.net.approvedBadge") : t("tsn.net.waitingBadge")}
              </StatusBadge>
              {d.self ? <StatusBadge tone="ok">{t("tsn.net.thisMachine")}</StatusBadge> : null}
              {d.updateAvailable ? <StatusBadge tone="warn">{t("tsn.net.updateAvailable")}</StatusBadge> : null}
            </span>
          );
        },
      },
      {
        id: "expiry",
        header: t("tsn.net.colExpiry"),
        accessorFn: (d) => expiryLabel(d),
        nowrap: true,
        cell: (cell) => <span className="text-sm text-ink-2">{expiryLabel(cell.row.original)}</span>,
      },
      {
        id: "seen",
        header: t("tsn.net.colSeen"),
        accessorFn: (d) => seenLabel(d),
        nowrap: true,
        cell: (cell) => <span className="text-sm text-ink-2">{seenLabel(cell.row.original)}</span>,
      },
    );
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, language, hasTags]);

  return (
    <Panel aria-labelledby="sv-tsn-net-table">
      <PanelHeader id="sv-tsn-net-table" title={t("tsn.net.title")} icon={Network} />

      {/* Desktop table (lg+ has room for all 6 columns without clipping) */}
      <div className="hidden lg:block">
        <DataGrid
          flush
          label={t("tsn.net.title")}
          columns={columns}
          rows={devices}
          rowId={(d) => d.id}
          href={(d) => `/tailscale/network/devices/${encodeURIComponent(d.id)}`}
          link="name"
        />
      </div>

      {/* Narrow and tablet card list to avoid horizontal clipping */}
      <ul className="flex flex-col divide-y divide-rule lg:hidden">
        {devices.map((d) => (
          <li key={d.id} className="relative p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Link
                  href={`/tailscale/network/devices/${encodeURIComponent(d.id)}`}
                  className="font-medium text-ink after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-focus"
                >
                  {d.name}
                </Link>
                <p className="num font-mono text-xs text-muted">{d.id}</p>
              </div>
              <StatusBadge tone={d.authorized ? "ok" : "warn"}>
                {d.authorized ? t("tsn.net.approvedBadge") : t("tsn.net.waitingBadge")}
              </StatusBadge>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-2">
              {d.self ? <StatusBadge tone="ok">{t("tsn.net.thisMachine")}</StatusBadge> : null}
              {d.updateAvailable ? <StatusBadge tone="warn">{t("tsn.net.updateAvailable")}</StatusBadge> : null}
              {d.tags.length ? <span className="font-mono">{d.tags.join(", ")}</span> : d.user ? <span>{d.user}</span> : null}
              <span>{seenLabel(d)}</span>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
