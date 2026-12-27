/**
 * One line of the access of Proxmox beside its list (spec 0101, T029), with
 * the actions it takes; one that is off says why. A user and a role are read
 * apart, for what the list does not have: the tokens and the permissions of
 * the user and of its groups, and where the role is used.
 */
import { useId, type ReactNode } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Link } from "wouter";
import { DetailPanel, Facts } from "../../components/data/DetailPanel.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxAccessRoleData, ProxmoxAccessUserData, ProxmoxAclEntry } from "../../lib/types.ts";
import { Enabled, Expires, isMarked, Marks } from "./AccessList.tsx";
import { Meta } from "./Meta.tsx";
import { byArea, fullName, itemId, itemKey, itemName, removeBlock, TABS, type AccessItem, type AccessTab } from "./access.ts";

/** Privileges as one line for each area, without repeating it. */
export function PrivilegeFacts({ privileges }: { privileges: readonly string[] }) {
  const { t } = useI18n();
  if (!privileges.length) return <p className="text-sm text-ink-2">{t("pve.ac.noPrivileges")}</p>;
  return <Facts short rows={byArea(privileges).map(({ area, privileges: list }) => [area, <Meta items={list.map((privilege) => privilege.slice(area.length + 1))} />] as const)} />;
}

/** What the list knows of a line; the removal shows the same. */
export function ItemFacts({ item }: { item: AccessItem }) {
  const { t } = useI18n();
  if (item.kind === "user") {
    const { row } = item;
    return (
      <Facts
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
  if (item.kind === "group") return <Facts rows={[[t("pve.ac.comment"), item.row.comment], [t("pve.ac.members"), <Lines items={item.row.users} />]]} />;
  if (item.kind === "role") return <PrivilegeFacts privileges={item.row.privs} />;
  if (item.kind === "token") {
    const { row } = item;
    return <Facts rows={[[t("pve.ac.userid"), row.userid], [t("pve.ac.comment"), row.comment], [t("pve.ac.expire"), <Expires day={row.expire} />], [t("pve.ac.privileges"), t(row.privsep ? "pve.ac.separate" : "pve.ac.inherited")]]} />;
  }
  const { row } = item;
  return <Facts rows={[[t("pve.ac.path"), row.path], [t(`pve.ac.type.${row.type}`), row.subject], [t("pve.ac.role"), row.roleid], [t("pve.ac.propagates"), t(row.propagate ? "pve.ac.yes" : "pve.ac.no")]]} />;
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

function Part({ title, empty, children }: { title: string; empty?: string; children(labelledBy: string): ReactNode }) {
  const id = useId();
  return (
    <section className="flex flex-col gap-2 border-t border-rule pt-4">
      <h3 id={id} className="text-sm font-medium">{title}</h3>
      {empty ? <p className="text-sm text-ink-2">{empty}</p> : children(id)}
    </section>
  );
}

const LINK = "min-w-0 wrap-anywhere text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink";

export interface LoadAccessItem {
  user(connection: string, userid: string): Promise<ProxmoxAccessUserData>;
  role(connection: string, roleid: string): Promise<ProxmoxAccessRoleData>;
}

interface AccessDetailProps {
  connection: string;
  item: AccessItem;
  closeHref: string;
  /** Address of a line of another list. */
  hrefOf(tab: AccessTab, id: string): string;
  onEdit(): void;
  onRemove(): void;
  load: LoadAccessItem;
}

export function AccessDetail({ connection, item, closeHref, hrefOf, onEdit, onRemove, load }: AccessDetailProps) {
  const { t } = useI18n();
  const whyId = useId();
  const block = removeBlock(item);
  const fixed = item.kind === "role" && item.row.builtin;
  return (
    <DetailPanel
      title={itemName(item)}
      icon={conceptIcon(TABS.find((tab) => tab.kind === item.kind)!.icon)}
      closeHref={closeHref}
      closeLabel={t("detail.close")}
      footer={
        fixed ? (
          <p className="text-sm text-ink-2">{t("pve.ac.builtinNote")}</p>
        ) : (
          <>
            <Button onClick={onEdit}>
              <Pencil size={16} aria-hidden="true" />
              {t("pve.edit")}
            </Button>
            <Button variant="danger" onClick={onRemove} disabled={block !== undefined} aria-describedby={block ? whyId : undefined}>
              <Trash2 size={16} aria-hidden="true" />
              {t(item.kind === "permission" ? "pve.ac.revoke" : "pve.ac.remove")}
            </Button>
            {block ? (
              <p id={whyId} className="w-full text-sm text-ink-2">
                {t(`pve.ac.why.${block}`)}
              </p>
            ) : null}
          </>
        )
      }
    >
      {/* The panel of a narrow screen gives no space between its children. */}
      <div className="flex flex-col gap-4">
        {isMarked(item) ? <Marks item={item} /> : null}
        <ItemFacts item={item} />
        {item.kind === "user" || item.kind === "role" ? <More key={itemKey(connection, item)} connection={connection} item={item} hrefOf={hrefOf} load={load} /> : null}
      </div>
    </DetailPanel>
  );
}

type Known = { kind: "user"; user: ProxmoxAccessUserData["user"] } | { kind: "role"; role: ProxmoxAccessRoleData["role"] };

/** What is read apart; it follows a change in the list. */
function More({ connection, item, hrefOf, load }: Pick<AccessDetailProps, "connection" | "hrefOf" | "load"> & { item: Extract<AccessItem, { kind: "user" | "role" }> }) {
  const { t } = useI18n();
  const read = useResource<Known>(
    async () => (item.kind === "user" ? { kind: "user", user: (await load.user(connection, itemId(item))).user } : { kind: "role", role: (await load.role(connection, itemId(item))).role }),
    [connection, item.row],
  );
  const known = read.data;
  if (!known) {
    if (read.failed) return <ErrorNote message={t("pve.ac.detailError")} retryLabel={t("app.retry")} onRetry={read.reload} />;
    return (
      <div aria-busy="true" className="flex flex-col gap-2 border-t border-rule pt-4">
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-2/3" />
      </div>
    );
  }
  const partial = (known.kind === "user" ? known.user : known.role).complete ? null : <p className="text-sm text-warn">{t("pve.ac.detailPartial")}</p>;
  const entry = (row: ProxmoxAclEntry, parts: ReactNode[]) => (
    <li key={itemId({ kind: "permission", row })} className="flex min-w-0 flex-col gap-0.5">
      <Link href={hrefOf("permissions", itemId({ kind: "permission", row }))} className={LINK}>
        {row.path}
      </Link>
      <Meta className="text-ink-2" items={parts} />
    </li>
  );
  if (known.kind === "role") {
    return (
      <Part title={t("pve.ac.usedIn")} empty={known.role.usedBy.length || partial ? undefined : t("pve.ac.unused")}>
        {(id) => (
          <>
            <ul aria-labelledby={id} className="flex flex-col gap-2 text-sm">
              {known.role.usedBy.map((row) => entry(row, [row.subject, row.self ? t("pve.ac.this") : null]))}
            </ul>
            {partial}
          </>
        )}
      </Part>
    );
  }
  const { tokens, permissions } = known.user;
  return (
    <>
      <Part title={t("pve.ac.tokens")} empty={tokens.length ? undefined : t("pve.ac.noTokens")}>
        {(id) => (
          <ul aria-labelledby={id} className="flex flex-col gap-2 text-sm">
            {tokens.map((token) => (
              <li key={token.tokenid} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Link href={hrefOf("tokens", token.tokenid)} className={LINK}>
                  {token.tokenid}
                </Link>
                <Marks item={{ kind: "token", row: token }} />
              </li>
            ))}
          </ul>
        )}
      </Part>
      <Part title={t("pve.ac.permissions")} empty={permissions.length || partial ? undefined : t("pve.ac.noPermissions")}>
        {(id) => (
          <>
            <ul aria-labelledby={id} className="flex flex-col gap-2 text-sm">
              {permissions.map((row) => entry(row, [row.roleid, row.type === "group" ? t("pve.ac.byGroup", { name: row.subject }) : null]))}
            </ul>
            {partial}
          </>
        )}
      </Part>
    </>
  );
}
