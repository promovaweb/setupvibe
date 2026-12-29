/**
 * Full-page detail for one Proxmox firewall rule, security group, alias or IP set
 * (`/proxmox/:connection/firewall/[node/:node|guest/:vmid]/:tab/:item`, spec 0111, Lote U3).
 */
import { useId, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowUpDown, Pencil, Plus, Power, RefreshCw, Trash2 } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ErrorNote, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxFirewallGroupData, ProxmoxFirewallIpsetData, ProxmoxIpsetEntry } from "../../lib/types.ts";
import { decodeSegment } from "../../lib/url.ts";
import { DetailSkeleton } from "./DetailSkeleton.tsx";
import { managementRule } from "./firewall-form.ts";
import { itemId, placeText, queryOf, readList, scopeId, scopeName, TAB_ICONS, tabsOf, type FirewallRemoval, type FirewallScope, type FirewallTab, type RuleScope } from "./firewall.ts";
import type { RuleAsks } from "./FirewallDetail.tsx";
import { FirewallDialog, type FirewallAsk } from "./FirewallDialog.tsx";
import { Covers, RuleFacts, RuleLine, RuleOrder, RuleSwitch } from "./FirewallParts.tsx";
import { FirewallRemoveDialog } from "./FirewallRemoveDialog.tsx";
import { failureKey, failureKind } from "./model.ts";
import { firewallTabHref } from "./routes.ts";

function Read<T>({ load, deps, children }: { load(): Promise<T>; deps: readonly unknown[]; children(data: T): ReactNode }) {
  const { t } = useI18n();
  const { data, failed, reload } = useResource(load, deps);
  if (data) return <>{children(data)}</>;
  if (failed) return <ErrorNote message={t("pve.err.other")} retryLabel={t("app.retry")} onRetry={reload} />;
  return (
    <div role="status" aria-label={t("app.loading")} aria-busy="true" className="flex flex-col gap-2">
      <Skeleton className="h-6 w-full" />
      <Skeleton className="h-6 w-2/3" />
    </div>
  );
}

function GroupParts({ data: { group, notRead }, rules, onNewRule }: { data: ProxmoxFirewallGroupData; rules: RuleAsks; onNewRule(): void }) {
  const { t } = useI18n();
  const scope: RuleScope = { kind: "group", group: group.group };
  const { digest } = group;
  const count = group.rules.length;
  return (
    <>
      <Panel aria-labelledby="sv-pve-fw-grules" style={enter(2)} className="enter-rise h-auto">
        <PanelHeader id="sv-pve-fw-grules" title={t("pve.fw.groupRules")} icon={conceptIcon("security")}>
          <Button onClick={onNewRule}>
            <Plus size={16} aria-hidden="true" />
            {t("pve.fw.new.rule")}
          </Button>
        </PanelHeader>
        <div className="p-4">
          {count ? (
            <ol aria-labelledby="sv-pve-fw-grules" className="flex flex-col text-sm">
              {group.rules.map((rule) => (
                <li key={rule.pos} className="flex flex-col gap-2 border-b border-rule py-2.5 first:pt-0 last:border-b-0 last:pb-0">
                  <span className="flex items-start gap-3">
                    <span className="num w-4 shrink-0 font-medium">{rule.pos}</span>
                    <RuleLine rule={rule} />
                  </span>
                  <span className="flex items-center justify-between gap-2 pl-7">
                    <RuleSwitch rule={rule} onToggle={() => rules.onToggle(scope, rule, digest)} />
                    <span className="flex items-center gap-1">
                      <RuleOrder rule={rule} count={count} onMove={(_, to) => rules.onMove(scope, rule, digest, count, to)} />
                      <Button size="icon" variant="ghost" className="size-8" aria-label={t("pve.fw.editRule", { pos: rule.pos })} disabled={rule.direction === "forward"} onClick={() => rules.onEdit(scope, rule, digest)}>
                        <Pencil size={16} aria-hidden="true" />
                      </Button>
                      <Button size="icon" variant="ghost" className="size-8" aria-label={t("pve.fw.removeRule", { pos: rule.pos })} onClick={() => rules.onRemove(scope, rule, digest)}>
                        <Trash2 size={16} aria-hidden="true" />
                      </Button>
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-ink-2">{t("pve.fw.groupEmpty")}</p>
          )}
        </div>
      </Panel>
      <Panel aria-labelledby="sv-pve-fw-gused" style={enter(3)} className="enter-rise h-auto">
        <PanelHeader id="sv-pve-fw-gused" title={t("pve.fw.usedIn")} icon={conceptIcon("groups")} />
        <div className="flex flex-col gap-2 p-4">
          {group.usedBy.length ? (
            <ul aria-labelledby="sv-pve-fw-gused" className="flex flex-col gap-1 text-sm">
              {group.usedBy.map(({ place }) => (
                <li key={place}>{placeText(place, t)}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-2">{t("pve.fw.unused")}</p>
          )}
          {notRead.length ? <p className="text-sm text-warn">{t("pve.fw.notRead", { names: notRead.map((place) => placeText(place, t)).join(", ") })}</p> : null}
        </div>
      </Panel>
    </>
  );
}

function SetPart({ data: { ipset }, onNew, onRemove }: { data: ProxmoxFirewallIpsetData; onNew(): void; onRemove(entry: ProxmoxIpsetEntry): void }) {
  const { t } = useI18n();
  return (
    <Panel aria-labelledby="sv-pve-fw-entries" style={enter(2)} className="enter-rise h-auto">
      <PanelHeader id="sv-pve-fw-entries" title={t("pve.fw.entries")} icon={conceptIcon("network")}>
        <Button onClick={onNew}>
          <Plus size={16} aria-hidden="true" />
          {t("pve.fw.new.entry")}
        </Button>
      </PanelHeader>
      <div className="p-4">
        {ipset.entries.length ? (
          <ul aria-labelledby="sv-pve-fw-entries" className="flex flex-col text-sm">
            {ipset.entries.map((entry) => (
              <li key={entry.cidr} className="flex items-center justify-between gap-3 border-b border-rule py-2 first:pt-0 last:border-b-0 last:pb-0">
                <span className="flex min-w-0 flex-col">
                  <span className="num wrap-anywhere">{entry.cidr}</span>
                  {entry.nomatch ? <span className="text-warn">{t("pve.fw.nomatch")}</span> : null}
                  {entry.comment ? <span className="wrap-anywhere text-ink-2">{entry.comment}</span> : null}
                </span>
                <Button size="icon" variant="ghost" className="size-8" aria-label={t("pve.fw.removeEntry", { cidr: entry.cidr })} onClick={() => onRemove(entry)}>
                  <Trash2 size={16} aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-2">{t("pve.fw.setEmpty")}</p>
        )}
      </div>
    </Panel>
  );
}

export function FirewallDetailPage() {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const params = useParams<{ connection?: string; node?: string; vmid?: string; tab?: string; item?: string }>();
  const connection = decodeSegment(params.connection);
  const scope: FirewallScope = params.node
    ? { kind: "node", node: decodeSegment(params.node) }
    : params.vmid
      ? { kind: "guest", vmid: Number(decodeSegment(params.vmid)) }
      : { kind: "cluster" };
  const tabs = tabsOf(scope);
  const rawTab = decodeSegment(params.tab);
  const tab: FirewallTab = tabs.find((entry) => entry === rawTab) ?? "rules";
  const targetId = decodeSegment(params.item);
  const backHref = firewallTabHref(connection, scope, tab);
  const reasonId = useId();

  const [turn, setTurn] = useState(0);
  const [failure, setFailure] = useState<unknown>();
  const [ask, setAsk] = useState<FirewallAsk>();
  const [removal, setRemoval] = useState<FirewallRemoval>();
  const [removingSelf, setRemovingSelf] = useState(false);

  const level = scopeId(scope);
  const list = useResource(async () => {
    try {
      setFailure(undefined);
      return await readList(api.proxmoxFirewall, connection, scope, tab);
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, level, tab, turn]);

  const item = list.data?.items.find((entry) => itemId(entry) === targetId);
  const digest = list.data?.digest ?? null;
  const count = list.data?.items.length ?? 0;
  const reason = failureKey(failureKind(failure));
  const hint = reason === "pve.err.forbidden" ? t(`pve.fw.forbidden.${scope.kind}`, { name: scopeName(scope) }) : t(`${reason}.fix`);

  const reload = () => {
    list.reload();
    setTurn((value) => value + 1);
  };

  const manage = (where: FirewallScope) => {
    setRemoval(undefined);
    setAsk({ action: "rule", scope: where, initial: managementRule(t("pve.fw.managementComment")) });
  };

  const rules: RuleAsks = {
    onEdit: (where, row, read) => setAsk({ action: "rule", scope: where, row, digest: read }),
    onToggle: (where, row, read) => setAsk({ action: "toggle", scope: where, row, digest: read }),
    onMove: (where, row, read, length, to) => setAsk({ action: "move", scope: where, row, digest: read, count: length, to }),
    onRemove: (where, row, read) => {
      setRemovingSelf(where.kind !== "group");
      setRemoval({ kind: "rule", scope: where, row, digest: read });
    },
  };

  const icon = conceptIcon(TAB_ICONS[tab]);
  const title = item ? (item.kind === "rule" ? t("pve.fw.rule", { pos: item.row.pos }) : itemId(item)) : targetId;
  const forwardOnly = item?.kind === "rule" && item.row.direction === "forward";

  return (
    <>
      <PageHeader
        title={title}
        icon={icon}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("pve.dt.back")}
              </Link>
            </Button>
            {item?.kind === "rule" ? (
              <>
                <Button disabled={forwardOnly} aria-describedby={forwardOnly ? reasonId : undefined} onClick={() => rules.onEdit(scope, item.row, digest)}>
                  <Pencil size={16} aria-hidden="true" />
                  {t("pve.edit")}
                </Button>
                <Button onClick={() => rules.onToggle(scope, item.row, digest)}>
                  <Power size={16} aria-hidden="true" />
                  {t(item.row.enabled ? "pve.fw.turnOff" : "pve.fw.turnOn")}
                </Button>
                {count > 1 ? (
                  <Button onClick={() => rules.onMove(scope, item.row, digest, count)}>
                    <ArrowUpDown size={16} aria-hidden="true" />
                    {t("pve.fw.moveTo")}
                  </Button>
                ) : null}
                <Button variant="danger" onClick={() => rules.onRemove(scope, item.row, digest)}>
                  <Trash2 size={16} aria-hidden="true" />
                  {t("pve.removeShort")}
                </Button>
              </>
            ) : item ? (
              <>
                {item.kind === "group" || item.kind === "alias" ? (
                  <Button onClick={() => setAsk({ action: "object", scope, kind: item.kind, item })}>
                    <Pencil size={16} aria-hidden="true" />
                    {t("pve.edit")}
                  </Button>
                ) : null}
                <Button
                  variant="danger"
                  onClick={() => {
                    setRemovingSelf(true);
                    setRemoval({ kind: item.kind, scope, name: itemId(item) });
                  }}
                >
                  <Trash2 size={16} aria-hidden="true" />
                  {t("pve.removeShort")}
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
        <ErrorNote message={t(reason)} hint={hint} retryLabel={t("app.retry")} onRetry={reload} />
      ) : item ? (
        <div className="flex flex-col gap-gutter">
          {item.kind === "rule" && item.row.coversManagement ? <Covers /> : null}
          {forwardOnly ? <p id={reasonId} className="text-sm text-ink-2">{t("pve.fw.forwardOnly")}</p> : null}
          <Panel aria-labelledby="sv-pve-fw-facts" style={enter(1)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-fw-facts" title={t("pve.dt.details")} icon={icon} />
            <div className="p-4">
              {item.kind === "rule" ? (
                <RuleFacts rule={item.row} columns />
              ) : (
                <Facts
                  columns
                  rows={[
                    ...(item.kind === "alias" ? [[t("pve.fw.address"), <span className="num">{item.row.cidr}</span>] as const] : []),
                    [t("pve.fw.comment"), item.row.comment],
                  ]}
                />
              )}
            </div>
          </Panel>
          {item.kind === "group" ? (
            <Read key={targetId} load={() => api.proxmoxFirewallGroup(connection, targetId)} deps={[connection, targetId, turn]}>
              {(data) => <GroupParts data={data} rules={rules} onNewRule={() => setAsk({ action: "rule", scope: { kind: "group", group: targetId } })} />}
            </Read>
          ) : null}
          {item.kind === "ipset" ? (
            <Read key={targetId} load={() => api.proxmoxFirewallIpset(connection, targetId, queryOf(scope))} deps={[connection, targetId, level, turn]}>
              {(data) => (
                <SetPart
                  data={data}
                  onNew={() => setAsk({ action: "object", scope, kind: "entry", set: targetId })}
                  onRemove={(entry) => {
                    setRemovingSelf(false);
                    setRemoval({ kind: "entry", scope, name: targetId, entry });
                  }}
                />
              )}
            </Read>
          ) : null}
        </div>
      ) : (
        <EmptyNote
          className="max-w-none"
          icon={icon}
          title={t("pve.dt.notFound.firewall")}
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

      {ask ? (
        <FirewallDialog
          key={JSON.stringify(ask)}
          connection={connection}
          ask={ask}
          read={api.proxmoxFirewall}
          onManagement={manage}
          onClose={(changed) => {
            setAsk(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
      {removal ? (
        <FirewallRemoveDialog
          connection={connection}
          removal={removal}
          onManagement={manage}
          onClose={(changed) => {
            const goBack = removingSelf;
            setRemoval(undefined);
            setRemovingSelf(false);
            if (!changed) return;
            if (goBack) navigate(backHref);
            else reload();
          }}
        />
      ) : null}
    </>
  );
}
