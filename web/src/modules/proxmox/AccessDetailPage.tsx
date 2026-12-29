/**
 * Full-page detail for one Proxmox access item
 * (`/proxmox/:connection/access/:tab/:item`, spec 0111, Lote U3).
 */
import { useId, useState, type ReactNode } from "react";
import { ArrowLeft, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ErrorNote, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxAccessRoleData, ProxmoxAccessUserData, ProxmoxAclEntry } from "../../lib/types.ts";
import { decodeSegment } from "../../lib/url.ts";
import { AccessDialog } from "./AccessDialog.tsx";
import { AccessEffective } from "./AccessEffective.tsx";
import { isMarked, Marks } from "./AccessList.tsx";
import { ItemFacts } from "./AccessDetail.tsx";
import { AccessRemoveDialog } from "./AccessRemoveDialog.tsx";
import { DetailSkeleton } from "./DetailSkeleton.tsx";
import { Meta } from "./Meta.tsx";
import { itemId, itemKey, itemName, readTab, removeBlock, tabOf, type AccessItem } from "./access.ts";
import { failureKey, failureKind } from "./model.ts";
import { accessItemHref, accessTabHref } from "./routes.ts";

const LINK = "min-w-0 wrap-anywhere text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink";

type Known = { kind: "user"; user: ProxmoxAccessUserData["user"] } | { kind: "role"; role: ProxmoxAccessRoleData["role"] };

function More({ connection, item, turn }: { connection: string; item: Extract<AccessItem, { kind: "user" | "role" }>; turn: number }) {
  const { t } = useI18n();
  const read = useResource<Known>(
    async () => (item.kind === "user" ? { kind: "user", user: (await api.proxmoxAccessUser(connection, itemId(item))).user } : { kind: "role", role: (await api.proxmoxAccessRole(connection, itemId(item))).role }),
    [connection, item.row, turn],
  );
  const known = read.data;
  if (!known) {
    if (read.failed) return <ErrorNote message={t("pve.ac.detailError")} retryLabel={t("app.retry")} onRetry={read.reload} />;
    return (
      <div aria-busy="true" className="flex flex-col gap-2">
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-2/3" />
      </div>
    );
  }
  const partial = (known.kind === "user" ? known.user : known.role).complete ? null : <p className="text-sm text-warn">{t("pve.ac.detailPartial")}</p>;
  const entry = (row: ProxmoxAclEntry, parts: ReactNode[]) => (
    <li key={itemId({ kind: "permission", row })} className="flex min-w-0 flex-col gap-0.5">
      <Link href={accessItemHref(connection, "permissions", itemId({ kind: "permission", row }))} className={LINK}>
        {row.path}
      </Link>
      <Meta className="text-ink-2" items={parts} />
    </li>
  );
  if (known.kind === "role") {
    return (
      <Panel aria-labelledby="sv-pve-ac-used" style={enter(2)} className="enter-rise h-auto">
        <PanelHeader id="sv-pve-ac-used" title={t("pve.ac.usedIn")} icon={conceptIcon("lock")} />
        <div className="flex flex-col gap-2 p-4">
          {known.role.usedBy.length || partial ? (
            <>
              <ul aria-labelledby="sv-pve-ac-used" className="flex flex-col gap-2 text-sm">
                {known.role.usedBy.map((row) => entry(row, [row.subject, row.self ? t("pve.ac.this") : null]))}
              </ul>
              {partial}
            </>
          ) : (
            <p className="text-sm text-ink-2">{t("pve.ac.unused")}</p>
          )}
        </div>
      </Panel>
    );
  }
  const { tokens, permissions } = known.user;
  return (
    <>
      <Panel aria-labelledby="sv-pve-ac-tokens" style={enter(2)} className="enter-rise h-auto">
        <PanelHeader id="sv-pve-ac-tokens" title={t("pve.ac.tokens")} icon={conceptIcon("key")} />
        <div className="p-4">
          {tokens.length ? (
            <ul aria-labelledby="sv-pve-ac-tokens" className="flex flex-col gap-2 text-sm">
              {tokens.map((token) => (
                <li key={token.tokenid} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Link href={accessItemHref(connection, "tokens", token.tokenid)} className={LINK}>
                    {token.tokenid}
                  </Link>
                  <Marks item={{ kind: "token", row: token }} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-2">{t("pve.ac.noTokens")}</p>
          )}
        </div>
      </Panel>
      <Panel aria-labelledby="sv-pve-ac-perms" style={enter(3)} className="enter-rise h-auto">
        <PanelHeader id="sv-pve-ac-perms" title={t("pve.ac.permissions")} icon={conceptIcon("lock")} />
        <div className="flex flex-col gap-2 p-4">
          {permissions.length || partial ? (
            <>
              <ul aria-labelledby="sv-pve-ac-perms" className="flex flex-col gap-2 text-sm">
                {permissions.map((row) => entry(row, [row.roleid, row.type === "group" ? t("pve.ac.byGroup", { name: row.subject }) : null]))}
              </ul>
              {partial}
            </>
          ) : (
            <p className="text-sm text-ink-2">{t("pve.ac.noPermissions")}</p>
          )}
        </div>
      </Panel>
    </>
  );
}

export function AccessDetailPage() {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const params = useParams<{ connection?: string; tab?: string; item?: string }>();
  const connection = decodeSegment(params.connection);
  const tab = tabOf(decodeSegment(params.tab) || null);
  const targetId = decodeSegment(params.item);
  const backHref = accessTabHref(connection, tab.id);
  const whyId = useId();

  const [turn, setTurn] = useState(0);
  const [failure, setFailure] = useState<unknown>();
  const [asked, setAsked] = useState<"edit" | "remove">();

  const list = useResource(async () => {
    try {
      setFailure(undefined);
      return await readTab(api.proxmoxAccess, connection, tab.id);
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, tab.id, turn]);

  const server = useResource(() => api.proxmox().catch(() => undefined), [connection]);
  const foundServer = server.data?.connections.find((entry) => entry.name === connection);
  const places = foundServer ?? { nodes: [], guests: [], storage: [] };

  const item = list.data?.items.find((entry) => itemId(entry) === targetId);
  const block = item ? removeBlock(item) : undefined;
  const fixed = item?.kind === "role" && item.row.builtin;
  const reason = failureKey(failureKind(failure));

  const reload = () => {
    list.reload();
    setTurn((value) => value + 1);
  };

  return (
    <>
      <PageHeader
        title={item ? itemName(item) : targetId}
        icon={conceptIcon(tab.icon)}
        meta={item && isMarked(item) ? <Marks item={item} /> : undefined}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("pve.dt.back")}
              </Link>
            </Button>
            {item && !fixed ? (
              <>
                <Button onClick={() => setAsked("edit")}>
                  <Pencil size={16} aria-hidden="true" />
                  {t("pve.edit")}
                </Button>
                <Button variant="danger" onClick={() => setAsked("remove")} disabled={block !== undefined} aria-describedby={block ? whyId : undefined}>
                  <Trash2 size={16} aria-hidden="true" />
                  {t(item.kind === "permission" ? "pve.ac.revoke" : "pve.ac.remove")}
                </Button>
              </>
            ) : null}
            <Button type="button" onClick={reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("mod.reload")}</ActionText>
            </Button>
          </div>
        }
      />

      {list.loading && !item ? (
        <DetailSkeleton />
      ) : list.failed && !list.data ? (
        <ErrorNote message={t(reason)} hint={t(reason === "pve.err.forbidden" ? `pve.ac.forbidden.${tab.id}` : `${reason}.fix`)} retryLabel={t("app.retry")} onRetry={reload} />
      ) : item ? (
        <div className="flex flex-col gap-gutter">
          {fixed ? <p className="text-sm text-ink-2">{t("pve.ac.builtinNote")}</p> : null}
          {!fixed && block ? (
            <p id={whyId} className="text-sm text-ink-2">
              {t(`pve.ac.why.${block}`)}
            </p>
          ) : null}
          <Panel aria-labelledby="sv-pve-ac-facts" style={enter(1)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-ac-facts" title={t("pve.dt.details")} icon={conceptIcon(tab.icon)} />
            <div className="p-4">
              <ItemFacts item={item} columns />
            </div>
          </Panel>
          {item.kind === "user" || item.kind === "role" ? <More key={itemKey(connection, item)} connection={connection} item={item} turn={turn} /> : null}
          {item.kind === "user" || item.kind === "token" ? (
            <Panel aria-labelledby="sv-pve-ac-eff" style={enter(4)} className="enter-rise h-auto">
              <PanelHeader id="sv-pve-ac-eff" title={t("pve.ac.effective")} icon={conceptIcon("security")} />
              <div className="p-4">
                <AccessEffective key={`effective ${itemKey(connection, item)}`} connection={connection} subject={itemId(item)} places={places} version={item.row} load={api.proxmoxEffective} labelledBy="sv-pve-ac-eff" />
              </div>
            </Panel>
          ) : null}
        </div>
      ) : (
        <EmptyNote
          className="max-w-none"
          icon={conceptIcon(tab.icon)}
          title={t("pve.dt.notFound.access")}
          body={t("pve.dt.notFoundBody", { id: targetId, name: connection })}
          action={
            <Button variant="primary" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("pve.dt.back")}
              </Link>
            </Button>
          }
        />
      )}

      {asked === "edit" && item ? (
        <AccessDialog
          connection={connection}
          places={places}
          kind={item.kind}
          item={item}
          read={api.proxmoxAccess}
          onClose={(changed) => {
            setAsked(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
      {asked === "remove" && item ? (
        <AccessRemoveDialog
          connection={connection}
          item={item}
          onClose={(changed) => {
            setAsked(undefined);
            if (changed) navigate(backHref);
          }}
        />
      ) : null}
    </>
  );
}
