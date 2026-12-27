/**
 * The firewall of a server on /proxmox (spec 0102, T029), under its access: the
 * datacenter, each node or a machine (`?fw=`), with one tab for each kind of
 * thing it has (`?fwtab=`), where only the open one is read, and the open line
 * (`?fwitem=`). The state of the level is read apart, so a tab that fails
 * leaves it. On a phone the tabs are a select.
 */
import { useCallback, useState } from "react";
import { Plus, WifiOff } from "lucide-react";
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
import { useUrlState } from "../../lib/url.ts";
import { managementRule } from "./firewall-form.ts";
import { itemId, itemKey, KIND, offlineNode, readList, readState, scopeId, scopeName, scopeOf, TAB_ICONS, tabsOf, type FirewallPlaces, type FirewallRemoval, type FirewallScope, type FirewallTab, type ReadFirewall } from "./firewall.ts";
import { FirewallDetail, type LoadFirewallItem, type RuleAsks } from "./FirewallDetail.tsx";
import { FirewallDialog, type FirewallAsk } from "./FirewallDialog.tsx";
import { FirewallList } from "./FirewallList.tsx";
import { FirewallRemoveDialog } from "./FirewallRemoveDialog.tsx";
import { LevelOptions, LevelPicker, LevelSummary } from "./FirewallState.tsx";
import { usePhone } from "./GuestList.tsx";
import { failureKey, failureKind } from "./model.ts";

/** The reads of the section; the stories give their own. */
export interface LoadFirewall extends LoadFirewallItem {
  read: ReadFirewall;
}
const READS: LoadFirewall = { read: api.proxmoxFirewall, group: api.proxmoxFirewallGroup, ipset: api.proxmoxFirewallIpset };

interface FirewallSectionProps {
  connection: string;
  /** Nodes and machines of the server, which are its levels. */
  places: FirewallPlaces;
  /** The page shows more than one server: the title says whose firewall this is. */
  several?: boolean;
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

export function FirewallSection({ connection, places, several, turn = 0, order = 7, onChanged, load = READS }: FirewallSectionProps) {
  const { t } = useI18n();
  const url = useUrlState();
  const phone = usePhone();
  const tabsId = useTabsId();
  const scope = scopeOf(url.get("fw"), connection, places);
  const level = scopeId(scope);
  const tabs = tabsOf(scope);
  const tab = tabs.find((id) => id === url.get("fwtab")) ?? "rules";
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
  const open = offline ? undefined : data?.items.find((item) => itemKey(connection, item) === url.get("fwitem"));
  const close = (changed: boolean) => {
    setAsk(undefined);
    setRemoval(undefined);
    if (changed) onChanged();
  };
  const manage = (where: FirewallScope) => {
    setRemoval(undefined);
    setAsk({ action: "rule", scope: where, initial: managementRule(t("pve.fw.managementComment")) });
  };
  const rules: RuleAsks = {
    onEdit: (where, row, read) => setAsk({ action: "rule", scope: where, row, digest: read }),
    onToggle: (where, row, read) => setAsk({ action: "toggle", scope: where, row, digest: read }),
    onMove: (where, row, read, length, to) => setAsk({ action: "move", scope: where, row, digest: read, count: length, to }),
    onRemove: (where, row, read) => setRemoval({ kind: "rule", scope: where, row, digest: read }),
  };
  // The columns of the grid hold these two: they change only with the list.
  const onToggle = useCallback((row: ProxmoxFirewallRule) => setAsk({ action: "toggle", scope, row, digest }), [level, digest]);
  const onMove = useCallback((row: ProxmoxFirewallRule, to: number) => setAsk({ action: "move", scope, row, digest, count, to }), [level, digest, count]);

  const reason = failureKey(failureKind(failure));
  const hint = reason === "pve.err.forbidden" ? t(`pve.fw.forbidden.${scope.kind}`, { name: scopeName(scope) }) : t(`${reason}.fix`);
  const titleId = `sv-pve-firewall-${connection}`;
  const title = several ? t("pve.fw.of", { name: connection }) : t("pve.fw.title");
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
            <FirewallList connection={connection} kind={kind!} title={t(`pve.fw.tab.${tab}`)} items={data.items} href={(item) => url.href({ fwtab: tab, fwitem: itemKey(connection, item) })} activeId={open && itemKey(connection, open)} compact={open !== undefined} onToggle={onToggle} onMove={onMove} />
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
          <LevelPicker scope={scope} places={places} onPick={(id) => url.set({ fw: id === "cluster" ? null : `${connection}/${id}`, fwitem: null }, { replace: true })} />
          {offline ? null : now ? <LevelSummary state={now} /> : state.failed ? <StatusBadge tone="warn">{t("pve.fw.unread")}</StatusBadge> : <Skeleton className="h-5 w-64 max-w-full" />}
        </div>
        {phone ? (
          <>
            <Field label={t("pve.fw.pick")} reserve={false} className="px-4 pt-3 pb-4">
              {(tie) => (
                <Select {...tie} value={tab} onChange={(event) => url.set({ fwtab: event.target.value as FirewallTab, fwitem: null }, { replace: true })}>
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
              <Tabs base={tabsId} label={title} value={tab} replace items={tabs.map((id) => ({ id, label: t(`pve.fw.tab.${id}`), icon: conceptIcon(TAB_ICONS[id]), href: url.href({ fwtab: id, fwitem: null }) }))} />
            </div>
            <TabPanel base={tabsId} value={tab}>
              {content}
            </TabPanel>
          </>
        )}
      </Panel>
      {open ? (
        <FirewallDetail
          connection={connection}
          scope={scope}
          item={open}
          digest={digest}
          count={count}
          turn={turn}
          closeHref={url.href({ fwitem: null })}
          group={load.group}
          ipset={load.ipset}
          rules={rules}
          onNewRule={(group) => setAsk({ action: "rule", scope: { kind: "group", group } })}
          onNewEntry={(set) => setAsk({ action: "object", scope, kind: "entry", set })}
          onRemoveEntry={(name, entry) => setRemoval({ kind: "entry", scope, name, entry })}
          onEdit={() => (open.kind === "group" || open.kind === "alias" ? setAsk({ action: "object", scope, kind: open.kind, item: open }) : undefined)}
          onRemove={() => (open.kind === "rule" ? undefined : setRemoval({ kind: open.kind, scope, name: itemId(open) }))}
        />
      ) : null}
      {ask ? <FirewallDialog key={JSON.stringify(ask)} connection={connection} ask={ask} read={load.read} onManagement={manage} onClose={close} /> : null}
      {removal ? <FirewallRemoveDialog connection={connection} removal={removal} onManagement={manage} onClose={close} /> : null}
    </div>
  );
}
