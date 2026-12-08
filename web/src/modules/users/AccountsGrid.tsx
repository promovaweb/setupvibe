/** Table of the Linux accounts (spec 0034, FR-003): UID, name, shell, groups and sudo; the row opens the details. */
import { useMemo } from "react";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { LinuxAccount } from "../../lib/types.ts";
import { sudoKey } from "./model.ts";

export function AccountsGrid({ accounts, activeId, href }: { accounts: readonly LinuxAccount[]; activeId?: string; href(account: LinuxAccount): string }) {
  const { t } = useI18n();
  // The list of accounts may come without groups and sudo (the account sheet always has them): a column with no value in any row is left out.
  const withGroups = accounts.some((account) => account.groups?.length);
  const withSudo = accounts.some((account) => account.sudo);
  const columns = useMemo<GridColumn<LinuxAccount>[]>(() => {
    const groups: GridColumn<LinuxAccount> = {
      id: "groups",
      header: t("accounts.groups"),
      accessorFn: (account) => (account.groups ?? []).join(", "),
      wide: true,
      cell: (cell) => (cell.row.original.groups?.length ? cell.row.original.groups.join(", ") : "—"),
    };
    const sudo: GridColumn<LinuxAccount> = {
      id: "sudo",
      header: "Sudo",
      accessorFn: (account) => account.sudo ?? "",
      cell: (cell) => {
        const key = sudoKey(cell.row.original.sudo);
        return key ? <StatusBadge tone={cell.row.original.sudo === "none" ? "off" : "ok"}>{t(key)}</StatusBadge> : "—";
      },
    };
    return [
      { id: "uid", header: "UID", accessorKey: "uid", numeric: true },
      { id: "name", header: t("users.c.name"), accessorKey: "name", grow: true },
      // Without the sudo column the shell stays on the phone, so the table keeps three columns.
      { id: "shell", header: "Shell", accessorKey: "shell", wide: withSudo, cell: (cell) => <span className="font-mono text-sm">{cell.row.original.shell}</span> },
      ...(withGroups ? [groups] : []),
      ...(withSudo ? [sudo] : []),
    ];
  }, [t, withGroups, withSudo]);
  return <DataGrid flush label={t("users.accounts")} columns={columns} rows={accounts} rowId={(account) => account.name} activeId={activeId} href={href} link="name" />;
}
