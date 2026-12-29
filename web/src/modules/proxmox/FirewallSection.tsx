/**
 * The firewall of a server (spec 0102, T029; `/proxmox/:connection/firewall`): the
 * datacenter, each node or a machine, with one tab for each kind of
 * thing it has, where only the open one is read. The level and
 * the tab are in the path, and each line opens its own page (`FirewallDetailPage`). The state of the level is read apart, so a tab that fails
 * leaves it. On a phone the tabs are a select.
 */
import { useCallback, useState } from "react";
import { Plus, WifiOff } from "lucide-react";
import { useLocation } from "wouter";
import { enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Select } from "../../components/ui/field.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { TabPanel, Tabs, useTabsId } from "../../components/ui/tabs.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxFirewallRule } from "../../lib/types.ts";
import { managementRule } from "./firewall-form.ts";
import { CLUSTER, itemId, KIND, offlineNode, readList, readState, scopeId, scopeName, TAB_ICONS, tabsOf, type FirewallPlaces, type FirewallRemoval, type FirewallScope, type FirewallTab, type ReadFirewall } from "./firewall.ts";
import type { LoadFirewallItem } from "./FirewallDetail.tsx";
import { FirewallDialog, type FirewallAsk } from "./FirewallDialog.tsx";
import { FirewallList } from "./FirewallList.tsx";
import { FirewallRemoveDialog } from "./FirewallRemoveDialog.tsx";
import { LevelOptions, LevelPicker, LevelSummary } from "./FirewallState.tsx";
import { usePhone } from "./GuestList.tsx";
import { failureKey, failureKind } from "./model.ts";
import { firewallItemHref, firewallTabHref } from "./routes.ts";

/** The reads of the section; the stories give their own. */
export interface LoadFirewall extends LoadFirewallItem {
  read: ReadFirewall;
}
const READS: LoadFirewall = { read: api.proxmoxFirewall, group: api.proxmoxFirewallGroup, ipset: api.proxmoxFirewallIpset };

interface FirewallSectionProps {
  connection: string;
  /** Nodes and machines of the server, which are its levels. */
  places: FirewallPlaces;
  /** Active scope from the route path. */
  scope?: FirewallScope;
  /** Active tab from the route path. */
  tab?: FirewallTab;
  /** Changes each time the page is read again; the section follows it. */
  turn?: number;
  /** Place in the entrance of the page. */
  order?: number;
  /** An action ran: the page reads its data and this section again. */
  onChanged(): void;
  load?: LoadFirewall;
}

const skeleton = (
  <div className="flex flex-col gap-3">
    {Array.from({ length: 4 }, (_, index) => (
      <Skeleton key={index} className="h-6 w-full" />
    ))}
  </div>
);

function parseLevelPick(id: string): FirewallScope {
  if (id.startsWith("node/")) return { kind: "node", node: id.slice(5) };
  if (id.startsWith("guest/")) return { kind: "guest", vmid: Number(id.slice(6)) };
  return CLUSTER;
}

export function FirewallSection({ connection, places, scope: givenScope, tab: givenTab, turn = 0, order = 7, onChanged, load = READS }: FirewallSectionProps) {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const phone = usePhone();
  const tabsId = useTabsId();
  const scope = givenScope ?? CLUSTER;
  const level = scopeId(scope);
  const tabs = tabsOf(scope);
  const tab = tabs.find((id) => id === givenTab) ?? "rules";
  const offline = offlineNode(scope, places);
  const [failure, setFailure] = useState<unknown>();
  const [ask, setAsk] = useState<FirewallAsk>();
  const [removal, setRemoval] = useState<FirewallRemoval>();
  const state = useResource(async () => (offline ? undefined : { level, ...(await readState(load.read, connection, scope).catch((cause: unknown) => { setFailure(cause); throw cause; })) }), [connection, level, offline, turn]);
  const list = useResource(async () => (offline ? undefined : { level, tab, ...(await readList(load.read, connection, scope, tab).catch((cause: unknown) => { setFailure(cause); throw cause; })) }), [connection, level, tab, offline, turn]);

  // What is held may still be of the level or of the tab that was open before.
  const now = state.data?.level === level ? state.data : undefined;
  const data = list.data?.level === level && list.data.tab === tab ? list.data : undefined;
  const digest = data?.digest ?? null;
  const count = data?.items.length ?? 0;
  const close = (changed: boolean) => {
    setAsk(undefined);
    setRemoval(undefined);
    if (changed) onChanged();
  };
  const manage = (where: FirewallScope) => {
    setRemoval(undefined);
    setAsk({ action: "rule", scope: where, initial: managementRule(t("pve.fw.managementComment")) });
  };
  // The columns of the grid hold these two: they change only with the list.
  const onToggle = useCallback((row: ProxmoxFirewallRule) => setAsk({ action: "toggle", scope, row, digest }), [level, digest]);
  const onMove = useCallback((row: ProxmoxFirewallRule, to: number) => setAsk({ action: "move", scope, row, digest, count, to }), [level, digest, count]);

  const reason = failureKey(failureKind(failure));
  const hint = reason === "pve.err.forbidden" ? t(`pve.fw.forbidden.${scope.kind}`, { name: scopeName(scope) }) : t(`${reason}.fix`);
  const titleId = `sv-pve-firewall-${connection}`;
  const title = t("pve.fw.title");
  const kind = tab === "options" ? undefined : KIND[tab];
  const create = () => kind && setAsk(kind === "rule" ? { action: "rule", scope } : { action: "object", scope, kind });
  const retry = () => {
    state.reload();
    list.reload();
  };
  const shown = tab === "options" ? now : data;
  const reading = tab === "options" ? state : list;

  const content = offline ? (
    <EmptyNote framed={false} className="border-t border-rule p-4" icon={WifiOff} title={t("pve.fw.offline", { name: offline })} body={t("pve.fw.offlineBody")} />
  ) : (
    <div className={shown ? undefined : "px-4 pb-4"}>
      <RegionState loading={reading.loading} failed={reading.failed} ready={shown !== undefined} skeleton={skeleton} error={t(reason)} errorHint={hint} onRetry={retry}>
        {tab === "options" ? (
          now ? <LevelOptions connection={connection} scope={scope} state={now} read={load.read} onEdit={() => setAsk({ action: "options", scope, now: now.firewall })} /> : null
        ) : data ? (
          data.items.length ? (
            <FirewallList connection={connection} kind={kind!} title={t(`pve.fw.tab.${tab}`)} items={data.items} href={(item) => firewallItemHref(connection, scope, tab as Exclude<FirewallTab, "options">, itemId(item))} onToggle={onToggle} onMove={onMove} />
          ) : (
            <EmptyNote framed={false} className="border-t border-rule p-4" icon={conceptIcon(TAB_ICONS[tab])} title={t(`pve.fw.empty.${tab}`)} body={t(`pve.fw.emptyBody.${tab}`)} />
          )
        ) : null}
      </RegionState>
    </div>
  );

  return (
    <div style={enter(order)} className="enter-rise flex min-w-0 flex-col gap-gutter xl:flex-row xl:items-start">
      <Panel aria-labelledby={titleId} className="h-auto w-full min-w-0 flex-1">
        <PanelHeader id={titleId} title={title} icon={conceptIcon("security")}>
          {kind && !offline ? (
            <Button onClick={create}>
              <Plus size={16} aria-hidden="true" />
              {t(`pve.fw.new.${kind}`)}
            </Button>
          ) : null}
        </PanelHeader>
        <div className="flex flex-col gap-3 px-4 pt-3">
          <LevelPicker scope={scope} places={places} onPick={(id) => navigate(firewallTabHref(connection, parseLevelPick(id), "rules"))} />
          {offline ? null : now ? <LevelSummary state={now} /> : state.failed ? <StatusBadge tone="warn">{t("pve.fw.unread")}</StatusBadge> : <Skeleton className="h-5 w-64 max-w-full" />}
        </div>
        {phone ? (
          <>
            <Field label={t("pve.fw.pick")} reserve={false} className="px-4 pt-3 pb-4">
              {(tie) => (
                <Select {...tie} value={tab} onChange={(event) => navigate(firewallTabHref(connection, scope, event.target.value as FirewallTab))}>
                  {tabs.map((id) => (
                    <option key={id} value={id}>
                      {t(`pve.fw.tab.${id}`)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            {content}
          </>
        ) : (
          <>
            <div className="px-4 pt-3 pb-4">
              <Tabs base={tabsId} label={title} value={tab} items={tabs.map((id) => ({ id, label: t(`pve.fw.tab.${id}`), icon: conceptIcon(TAB_ICONS[id]), href: firewallTabHref(connection, scope, id) }))} />
            </div>
            <TabPanel base={tabsId} value={tab}>
              {content}
            </TabPanel>
          </>
        )}
      </Panel>
      {ask ? <FirewallDialog key={JSON.stringify(ask)} connection={connection} ask={ask} read={load.read} onManagement={manage} onClose={close} /> : null}
      {removal ? <FirewallRemoveDialog connection={connection} removal={removal} onManagement={manage} onClose={close} /> : null}
    </div>
  );
}
