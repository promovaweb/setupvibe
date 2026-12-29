/**
 * Passive import preview table with Switch selection and inline address input
 * for candidates without a configured address (spec 0118, T059, AC-037).
 */
import { useMemo } from "react";
import { Download } from "lucide-react";
import { DataGrid, type GridColumn, type GridSelection } from "../data/DataGrid.tsx";
import { StatusBadge } from "../state/StatusBadge.tsx";
import { Input } from "../ui/input.tsx";
import { Panel, PanelHeader } from "../ui/misc.tsx";
import { Switch } from "../ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { MachineImportCandidate } from "../../lib/types.ts";
import "../../modules/machines/messages.ts";

export interface ImportPreviewProps {
  title: string;
  candidates: MachineImportCandidate[];
  selected: ReadonlySet<string>;
  onSelectChange: (next: Set<string>) => void;
  addresses: Record<string, string>;
  onAddressChange: (name: string, value: string) => void;
}

const STATUS_TONE: Record<MachineImportCandidate["status"], "ok" | "warn" | "off"> = {
  new: "ok",
  existing: "off",
  "no-address": "warn",
  "name-conflict": "warn",
};

export function ImportPreview({
  title,
  candidates,
  selected,
  onSelectChange,
  addresses,
  onAddressChange,
}: ImportPreviewProps) {
  const { t } = useI18n();

  const selection: GridSelection = {
    selected,
    onChange: onSelectChange,
    rowLabel: (id) => `${title}: ${id}`,
    allLabel: title,
  };

  const columns = useMemo<GridColumn<MachineImportCandidate>[]>(
    () => [
      {
        id: "name",
        header: t("mach.import.col.name"),
        accessorKey: "name",
        nowrap: true,
        cell: (cell) => <span className="font-mono text-sm font-medium text-ink">{cell.row.original.name}</span>,
      },
      {
        id: "address",
        header: t("mach.import.col.address"),
        accessorFn: (c) => c.address ?? addresses[c.name] ?? "",
        grow: true,
        cell: (cell) => {
          const c = cell.row.original;
          if (c.address) {
            return (
              <span className="font-mono text-xs text-ink-2">
                {c.address}
                {c.port !== 22 ? `:${c.port}` : ""}
              </span>
            );
          }
          return (
            <Input
              type="text"
              aria-label={t("mach.import.addressInput", { name: c.name })}
              placeholder="203.0.113.40"
              value={addresses[c.name] ?? ""}
              onChange={(event) => onAddressChange(c.name, event.target.value)}
              className="h-8 max-w-48 font-mono text-xs"
            />
          );
        },
      },
      {
        id: "user",
        header: t("mach.import.col.user"),
        accessorFn: (c) => c.user ?? "—",
        nowrap: true,
        cell: (cell) => <span className="font-mono text-xs text-ink-2">{cell.row.original.user ?? "—"}</span>,
      },
      {
        id: "status",
        header: t("mach.import.col.status"),
        accessorFn: (c) => t(`mach.import.status.${c.status}`),
        nowrap: true,
        cell: (cell) => {
          const c = cell.row.original;
          return (
            <StatusBadge tone={STATUS_TONE[c.status]}>
              {t(`mach.import.status.${c.status}`)}
              {c.matchedMachine ? ` (${c.matchedMachine})` : ""}
            </StatusBadge>
          );
        },
      },
      {
        id: "ref",
        header: t("mach.import.col.ref"),
        accessorKey: "originRef",
        cell: (cell) => <span className="font-mono text-xs text-muted">{cell.row.original.originRef}</span>,
      },
    ],
    [t, addresses, onAddressChange],
  );

  const toggleOne = (name: string, nextChecked: boolean) => {
    const copy = new Set(selected);
    if (nextChecked) copy.add(name);
    else copy.delete(name);
    onSelectChange(copy);
  };

  return (
    <Panel aria-labelledby="sv-mach-import-preview">
      <PanelHeader id="sv-mach-import-preview" title={title} icon={Download} />

      <div className="hidden lg:block">
        <DataGrid
          flush
          label={title}
          columns={columns}
          rows={candidates}
          rowId={(c) => c.name}
          selection={selection}
        />
      </div>

      <ul className="flex flex-col divide-y divide-rule lg:hidden">
        {candidates.map((c) => (
          <li key={c.name} className="flex items-start gap-3 p-4">
            <div className="pt-0.5">
              <Switch
                size="sm"
                checked={selected.has(c.name)}
                onCheckedChange={(checked) => toggleOne(c.name, checked)}
                aria-label={`${title}: ${c.name}`}
              />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <span className="font-mono text-sm font-medium text-ink">{c.name}</span>
                <StatusBadge tone={STATUS_TONE[c.status]}>{t(`mach.import.status.${c.status}`)}</StatusBadge>
              </div>
              {c.address ? (
                <p className="font-mono text-xs text-ink-2">
                  {c.user ? `${c.user}@` : ""}
                  {c.address}
                  {c.port !== 22 ? `:${c.port}` : ""}
                </p>
              ) : (
                <Input
                  type="text"
                  aria-label={t("mach.import.addressInput", { name: c.name })}
                  placeholder="203.0.113.40"
                  value={addresses[c.name] ?? ""}
                  onChange={(event) => onAddressChange(c.name, event.target.value)}
                  className="h-9 font-mono text-xs"
                />
              )}
              <p className="truncate font-mono text-xs text-muted">{c.originRef}</p>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
