/**
 * Shared fact rows and read interface for Proxmox access items (spec 0101,
 * spec 0111). Full-page detail lives in `AccessDetailPage.tsx`.
 */
import { Facts } from "../../components/data/DetailPanel.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxAccessRoleData, ProxmoxAccessUserData } from "../../lib/types.ts";
import type { LoadEffective } from "./AccessEffective.tsx";
import { Enabled, Expires } from "./AccessList.tsx";
import { PrivilegeFacts } from "./AccessParts.tsx";
import { fullName, type AccessItem } from "./access.ts";

/** What the list knows of a line; the removal and detail page show the same. */
export function ItemFacts({ item, columns }: { item: AccessItem; columns?: boolean }) {
  const { t } = useI18n();
  if (item.kind === "user") {
    const { row } = item;
    return (
      <Facts
        columns={columns}
        rows={[
          [t("pve.ac.name"), fullName(row)],
          [t("pve.ac.email"), row.email],
          [t("pve.ac.state"), <Enabled on={row.enabled} />],
          [t("pve.ac.expire"), <Expires day={row.expire} />],
          [t("pve.ac.groups"), row.groups.join(", ")],
          [t("pve.ac.comment"), row.comment],
        ]}
      />
    );
  }
  if (item.kind === "group") return <Facts columns={columns} rows={[[t("pve.ac.comment"), item.row.comment], [t("pve.ac.members"), <Lines items={item.row.users} />]]} />;
  if (item.kind === "role") return <PrivilegeFacts privileges={item.row.privs} />;
  if (item.kind === "token") {
    const { row } = item;
    return <Facts columns={columns} rows={[[t("pve.ac.userid"), row.userid], [t("pve.ac.comment"), row.comment], [t("pve.ac.expire"), <Expires day={row.expire} />], [t("pve.ac.privileges"), t(row.privsep ? "pve.ac.separate" : "pve.ac.inherited")]]} />;
  }
  const { row } = item;
  return <Facts columns={columns} rows={[[t("pve.ac.path"), row.path], [t(`pve.ac.type.${row.type}`), row.subject], [t("pve.ac.role"), row.roleid], [t("pve.ac.propagates"), t(row.propagate ? "pve.ac.yes" : "pve.ac.no")]]} />;
}

function Lines({ items }: { items: readonly string[] }) {
  if (!items.length) return "—";
  return (
    <span className="flex flex-col gap-1">
      {items.map((item) => (
        <span key={item}>{item}</span>
      ))}
    </span>
  );
}

export interface LoadAccessItem {
  user(connection: string, userid: string): Promise<ProxmoxAccessUserData>;
  role(connection: string, roleid: string): Promise<ProxmoxAccessRoleData>;
  effective: LoadEffective;
}
