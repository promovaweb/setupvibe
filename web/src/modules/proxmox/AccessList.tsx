/**
 * One list of the access of Proxmox (spec 0101, T029): a grid of the full
 * width whose whole row opens the detail and, under 40rem, cards with the same
 * link. What this connection uses is marked. Each kind has its columns.
 */
import { useMemo, type ReactNode } from "react";
import { Lock, Plug, type LucideIcon } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { useRoomy } from "./BackupList.tsx";
import { usePhone } from "./GuestList.tsx";
import { Meta } from "./Meta.tsx";
import { dayText, fullName, isPast, itemId, itemKey, itemName, type AccessItem, type AccessKind } from "./access.ts";

function Mark({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  return (
    <span className="inline-flex w-fit items-center gap-1 rounded-sm border border-rule bg-well px-1.5 py-0.5 text-xs leading-4 font-medium whitespace-nowrap text-ink-2">
      <Icon size={12} strokeWidth={2.5} aria-hidden="true" />
      {children}
    </span>
  );
}
export const isMarked = (item: AccessItem) => (item.kind === "role" ? item.row.builtin : item.kind !== "group" && item.row.self);
/** What the connection uses, and what comes with Proxmox. */
export function Marks({ item }: { item: AccessItem }) {
  const { t } = useI18n();
  if (!isMarked(item)) return null;
  return item.kind === "role" ? <Mark icon={Lock}>{t("pve.ac.builtin")}</Mark> : <Mark icon={Plug}>{t("pve.ac.this")}</Mark>;
}

export function Enabled({ on }: { on: boolean }) {
  const { t } = useI18n();
  return <StatusBadge tone={on ? "ok" : "off"}>{t(on ? "pve.ac.on" : "pve.ac.off")}</StatusBadge>;
}
export function Expires({ day }: { day: string | null }) {
  const { t, language } = useI18n();
  if (day === null) return <span className="text-ink-2">{t("pve.ac.never")}</span>;
  return isPast(day) ? <StatusBadge tone="warn">{t("pve.ac.expired", { date: dayText(day, language) })}</StatusBadge> : <span className="num">{dayText(day, language)}</span>;
}

const dash = (value: string | null | undefined) => value || <span className="text-ink-2">—</span>;
const stack = (top: ReactNode, bottom: ReactNode) => (
  <span className="flex min-w-0 flex-col gap-0.5">
    {top ? <span className="wrap-anywhere">{top}</span> : null}
    {bottom ? <span className="wrap-anywhere text-ink-2">{bottom}</span> : null}
  </span>
);

type Column = GridColumn<AccessItem>;
type RowOf<K extends AccessKind> = Extract<AccessItem, { kind: K }>["row"];
/** A column that reads one kind; the list only ever has that one. */
function column<K extends AccessKind>(_kind: K, id: string, header: string, value: (row: RowOf<K>) => string | number, cell: (row: RowOf<K>) => ReactNode = (row) => dash(String(value(row))), extra: Partial<Column> = {}): Column {
  const rowOf = (item: AccessItem) => item.row as RowOf<K>;
  return { id, header, accessorFn: (item: AccessItem) => value(rowOf(item)), cell: ({ row: { original } }: { row: { original: AccessItem } }) => cell(rowOf(original)), ...extra } as Column;
}

interface AccessListProps {
  connection: string;
  kind: AccessKind;
  /** Name of the list, such as Users. */
  title: string;
  items: readonly AccessItem[];
  href(item: AccessItem): string;
  /** The open one, by `itemKey`. */
  activeId?: string;
  /** A detail is open beside the list, which is then narrow. */
  compact?: boolean;
}

export function AccessList({ connection, kind, title, items, href, activeId, compact }: AccessListProps) {
  const { t } = useI18n();
  const phone = usePhone();
  const roomy = useRoomy();
  const label = t("pve.ac.list", { what: title, name: connection });
  const columns = useMemo<Column[]>(() => {
    const id: Column = {
      id: "id",
      header: "ID",
      accessorFn: itemId,
      // The widest text of the list takes the space that is left.
      grow: kind === "role" || (kind === "permission" && !roomy),
      cell: ({ row: { original } }) => (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {original.kind === "permission" ? <Meta items={[original.row.path, original.row.subject, original.row.roleid]} /> : <span className={kind === "role" ? undefined : "whitespace-nowrap"}>{itemId(original)}</span>}
          <Marks item={original} />
        </span>
      ),
    };
    const expire = (of: "user" | "token") => column(of, "expire", t("pve.ac.expire"), (row) => row.expire ?? "9999", (row) => <Expires day={row.expire} />);
    if (kind === "user") {
      const name = column("user", "name", t("pve.ac.name"), fullName, undefined, { grow: true });
      const email = column("user", "email", t("pve.ac.email"), (row) => row.email ?? "");
      const groups = column("user", "groups", t("pve.ac.groups"), (row) => row.groups.join(", "));
      const state = column("user", "enabled", t("pve.ac.state"), (row) => Number(row.enabled), (row) => <Enabled on={row.enabled} />);
      const tokens = column("user", "tokens", t("pve.ac.tokens"), (row) => row.tokens, undefined, { numeric: true });
      if (compact) return roomy ? [id, name, state] : [{ ...id, grow: true }, state];
      if (roomy) return [id, name, email, groups, state, expire("user"), tokens];
      // Under 90rem seven columns do not fit beside the menu; the tokens are in the detail and in their own tab.
      const person = column("user", "name", t("pve.ac.name"), fullName, (row) => (fullName(row) || row.email ? stack(fullName(row), row.email) : dash("")), { grow: true });
      const both = column("user", "enabled", t("pve.ac.stateExpire"), (row) => Number(row.enabled), (row) => (
        <span className="flex flex-col gap-0.5">
          <Enabled on={row.enabled} />
          <Expires day={row.expire} />
        </span>
      ));
      return [id, person, groups, both];
    }
    if (kind === "group") {
      const comment = column("group", "comment", t("pve.ac.comment"), (row) => row.comment ?? "");
      const members = column("group", "members", t("pve.ac.members"), (row) => row.users.join(", "), undefined, { grow: true });
      return compact && !roomy ? [id, members] : [id, comment, members];
    }
    if (kind === "role") return [id, column("role", "privs", t("pve.ac.privileges"), (row) => row.privs.length, undefined, { numeric: true })];
    if (kind === "token") {
      const comment = column("token", "comment", t("pve.ac.comment"), (row) => row.comment ?? "", undefined, { grow: true });
      const privileges = column("token", "privsep", t("pve.ac.privileges"), (row) => t(row.privsep ? "pve.ac.separate" : "pve.ac.inherited"));
      return compact ? [{ ...id, grow: true }, expire("token")] : [id, comment, expire("token"), privileges];
    }
    const rest = [
      column("permission", "path", t("pve.ac.path"), (row) => row.path, (row) => <span className="wrap-anywhere">{row.path}</span>),
      column("permission", "subject", t("pve.ac.who"), (row) => `${row.type} ${row.subject}`, (row) => (
        <span className="flex flex-col gap-0.5">
          <span className="text-ink-2">{t(`pve.ac.type.${row.type}`)}</span>
          <span className="wrap-anywhere">{row.subject}</span>
        </span>
      )),
      column("permission", "roleid", t("pve.ac.role"), (row) => row.roleid),
      column("permission", "propagate", t("pve.ac.propagates"), (row) => t(row.propagate ? "pve.ac.yes" : "pve.ac.no")),
    ];
    // The ID already has the path, who and the role: a narrow list does not say them twice.
    const type = column("permission", "type", t("pve.ac.who"), (row) => t(`pve.ac.type.${row.type}`));
    return compact ? [{ ...id, grow: true }] : roomy ? [id, ...rest] : [id, type, rest[3]!];
  }, [t, kind, compact, roomy]);

  if (!phone) return <DataGrid flush label={label} columns={columns} rows={items} rowId={(item) => itemKey(connection, item)} activeId={activeId} href={href} link="id" className="mt-0" />;
  return (
    <ul aria-label={label} className="flex flex-col border-t border-rule">
      {items.map((item) => (
        <li key={itemId(item)} className="relative flex flex-col gap-1.5 border-b border-rule px-4 py-3 text-sm last:border-b-0">
          <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            {/* The link covers the whole card. */}
            <Link href={href(item)} aria-label={item.kind === "permission" ? `${item.row.path} ${item.row.subject} ${item.row.roleid}` : undefined} className="text-base font-medium wrap-anywhere text-ink no-underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus">
              {itemName(item)}
            </Link>
            {item.kind === "user" ? <Enabled on={item.row.enabled} /> : null}
          </span>
          <Card item={item} />
          <Marks item={item} />
        </li>
      ))}
    </ul>
  );
}

function Card({ item }: { item: AccessItem }) {
  const { t } = useI18n();
  if (item.kind === "user") {
    const { groups, tokens, email, expire } = item.row;
    return (
      <>
        <Meta className="text-ink-2" items={[fullName(item.row), email]} />
        {groups.length ? <span className="text-ink-2">{`${t("pve.ac.groups")}: ${groups.join(", ")}`}</span> : null}
        <Meta items={[<Expires day={expire} />, tokens ? <span className="text-ink-2 tabular-nums">{t("pve.ac.nTokens", { n: tokens })}</span> : null]} />
      </>
    );
  }
  if (item.kind === "group") {
    return (
      <>
        {item.row.comment ? <span>{item.row.comment}</span> : null}
        <span className="wrap-anywhere text-ink-2">{`${t("pve.ac.members")}: ${item.row.users.join(", ") || "—"}`}</span>
      </>
    );
  }
  if (item.kind === "role") return <span className="text-ink-2 tabular-nums">{t("pve.ac.nPrivileges", { n: item.row.privs.length })}</span>;
  if (item.kind === "token") {
    return (
      <>
        {item.row.comment ? <span>{item.row.comment}</span> : null}
        <Meta items={[<Expires day={item.row.expire} />, <span className="text-ink-2">{`${t("pve.ac.privileges")}: ${t(item.row.privsep ? "pve.ac.separate" : "pve.ac.inherited")}`}</span>]} />
      </>
    );
  }
  const { type, subject, roleid, propagate } = item.row;
  return (
    <>
      <Meta items={[<span className="text-ink-2">{t(`pve.ac.type.${type}`)}</span>, subject]} />
      <Meta items={[roleid, propagate ? null : <span className="text-ink-2">{t("pve.ac.onlyPath")}</span>]} />
    </>
  );
}
