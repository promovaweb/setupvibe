/**
 * The access of a server on /proxmox (spec 0101, T029): users, groups, roles,
 * API tokens and permissions, one tab each (`?tab=`), where only the open one
 * is read, so a list the token may not see leaves the others. The open line is
 * in the address too (`?access=`). On a phone the tabs are a select.
 */
import { useState } from "react";
import { CircleAlert, Plus } from "lucide-react";
import { enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Select } from "../../components/ui/field.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { TabPanel, Tabs, useTabsId } from "../../components/ui/tabs.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { useUrlState } from "../../lib/url.ts";
import { AccessDetail, type LoadAccessItem } from "./AccessDetail.tsx";
import { AccessDialog } from "./AccessDialog.tsx";
import { AccessList } from "./AccessList.tsx";
import { AccessRemoveDialog } from "./AccessRemoveDialog.tsx";
import { usePhone } from "./GuestList.tsx";
import { itemKey, readTab, tabOf, TABS, type AccessItem, type AccessKind, type AccessPlaces, type ReadAccess } from "./access.ts";
import { failureKey, failureKind } from "./model.ts";

/** The reads of the section; the stories give their own. */
export interface LoadAccess extends LoadAccessItem {
  list: ReadAccess;
}
const READS: LoadAccess = { list: api.proxmoxAccess, user: api.proxmoxAccessUser, role: api.proxmoxAccessRole, effective: api.proxmoxEffective };

interface AccessSectionProps {
  connection: string;
  /** Nodes, machines and storages of the server, which a permission may be about. */
  places: AccessPlaces;
  /** The page shows more than one server: the title says whose access this is. */
  several?: boolean;
  /** Changes each time the page is read again; the section follows it. */
  turn?: number;
  /** Place in the entrance of the page. */
  order?: number;
  /** An action ran: the page reads its data and this section again. */
  onChanged(): void;
  load?: LoadAccess;
}

type Asked = { action: "create"; kind: AccessKind; /** Token the permission is for. */ token?: string } | { action: "edit" | "remove"; item: AccessItem };

export function AccessSection({ connection, places, several, turn = 0, order = 6, onChanged, load = READS }: AccessSectionProps) {
  const { t } = useI18n();
  const url = useUrlState();
  const phone = usePhone();
  const tabsId = useTabsId();
  const tab = tabOf(url.get("tab"));
  const [failure, setFailure] = useState<unknown>();
  const [asked, setAsked] = useState<Asked>();
  const resource = useResource(async () => {
    try {
      return { tab: tab.id, ...(await readTab(load.list, connection, tab.id)) };
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, tab.id, turn]);

  // What is held may still be of the tab that was open before.
  const data = resource.data?.tab === tab.id ? resource.data : undefined;
  const open = data?.items.find((item) => itemKey(connection, item) === url.get("access"));
  const close = (changed: boolean, token?: string) => {
    setAsked(token ? { action: "create", kind: "permission", token } : undefined);
    if (changed) onChanged();
  };
  const reason = failureKey(failureKind(failure));
  const titleId = `sv-pve-access-${connection}`;
  const title = several ? t("pve.ac.of", { name: connection }) : t("pve.ac.title");
  const hrefOf = (id: string) => url.href({ tab: id, access: null });

  const list = (
    <div className={data ? undefined : "px-4 pb-4"}>
      <RegionState
        loading={resource.loading}
        failed={resource.failed}
        ready={data !== undefined}
        skeleton={
          <div className="flex flex-col gap-3">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-6 w-full" />
            ))}
          </div>
        }
        error={t(reason)}
        errorHint={t(reason === "pve.err.forbidden" ? `pve.ac.forbidden.${tab.id}` : `${reason}.fix`)}
        onRetry={resource.reload}
      >
        {data ? (
          <div className="flex flex-col">
            {data.complete ? null : (
              <p role="note" className="flex items-start gap-2 border-t border-rule px-4 py-3 text-sm text-warn">
                <CircleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                {t("pve.ac.partial")}
              </p>
            )}
            {data.items.length ? (
              <AccessList
                connection={connection}
                kind={tab.kind}
                title={t(`pve.ac.tab.${tab.id}`)}
                items={data.items}
                href={(item) => url.href({ tab: tab.id, access: itemKey(connection, item) })}
                activeId={open && itemKey(connection, open)}
                compact={open !== undefined}
              />
            ) : (
              <EmptyNote framed={false} className="border-t border-rule p-4" icon={conceptIcon(tab.icon)} title={t(`pve.ac.empty.${tab.kind}`)} body={t(`pve.ac.emptyBody.${tab.kind}`)} />
            )}
          </div>
        ) : null}
      </RegionState>
    </div>
  );

  return (
    <div style={enter(order)} className="enter-rise flex min-w-0 flex-col gap-gutter xl:flex-row xl:items-start">
      <Panel aria-labelledby={titleId} className="h-auto w-full min-w-0 flex-1">
        <PanelHeader id={titleId} title={title} icon={conceptIcon("security")}>
          <Button onClick={() => setAsked({ action: "create", kind: tab.kind })}>
            <Plus size={16} aria-hidden="true" />
            {t(`pve.ac.new.${tab.kind}`)}
          </Button>
        </PanelHeader>
        {phone ? (
          <>
            <Field label={t("pve.ac.pick")} reserve={false} className="px-4 pt-3 pb-4">
              {(tie) => (
                <Select {...tie} value={tab.id} onChange={(event) => url.set({ tab: event.target.value, access: null }, { replace: true })}>
                  {TABS.map(({ id }) => (
                    <option key={id} value={id}>
                      {t(`pve.ac.tab.${id}`)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            {list}
          </>
        ) : (
          <>
            <div className="px-4 pt-3 pb-4">
              <Tabs base={tabsId} label={title} value={tab.id} replace items={TABS.map(({ id, icon }) => ({ id, label: t(`pve.ac.tab.${id}`), icon: conceptIcon(icon), href: hrefOf(id) }))} />
            </div>
            <TabPanel base={tabsId} value={tab.id}>
              {list}
            </TabPanel>
          </>
        )}
      </Panel>
      {open ? (
        <AccessDetail
          connection={connection}
          item={open}
          places={places}
          closeHref={url.href({ access: null })}
          hrefOf={(id, item) => url.href({ tab: id, access: `${connection}/${item}` })}
          load={load}
          onEdit={() => setAsked({ action: "edit", item: open })}
          onRemove={() => setAsked({ action: "remove", item: open })}
        />
      ) : null}
      {asked?.action === "create" ? <AccessDialog key={`${asked.kind} ${asked.token ?? ""}`} connection={connection} places={places} kind={asked.kind} token={asked.token} read={load.list} onClose={close} /> : null}
      {asked?.action === "edit" ? <AccessDialog connection={connection} places={places} kind={asked.item.kind} item={asked.item} read={load.list} onClose={close} /> : null}
      {asked?.action === "remove" ? <AccessRemoveDialog connection={connection} item={asked.item} onClose={close} /> : null}
    </div>
  );
}
