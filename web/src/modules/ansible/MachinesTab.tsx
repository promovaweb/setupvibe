/**
 * The machines of an environment (spec 0109, T039): the tree of the groups,
 * which filters without changing the address, and the grid whose whole row
 * opens the page of the machine (spec 0111). On a phone the tree is a select
 * and the machines are cards.
 */
import { useMemo, useState } from "react";
import { EllipsisVertical, FolderPlus, Info, Layers, PencilLine, PlugZap, Plus, Server, Trash2 } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, GridSkeleton, type GridColumn } from "../../components/data/DataGrid.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Select } from "../../components/ui/field.tsx";
import { DropdownMenu, Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleHost } from "../../lib/types.ts";
import { detailState, useScreenState } from "../../lib/url.ts";
import { Meta } from "../proxmox/Meta.tsx";
import { CALLS, flatGroups, shown, type AnsibleCalls, type FlatGroup, type Target } from "./ansible.ts";
import { useChecks } from "./checks.ts";
import { CheckBadge } from "./ConnectionDialog.tsx";
import { MachineDialogs, type MachineAsk } from "./MachineDialogs.tsx";
import { CARD_LINK, GRID_MENU, ReadFailure, usePhone, useRead } from "./parts.tsx";
import { hostHref } from "./routes.ts";

interface MachinesTabProps {
  target: Target;
  calls?: AnsibleCalls;
}
export function MachinesTab({ target, calls = CALLS }: MachinesTabProps) {
  const { t } = useI18n();
  const phone = usePhone();
  const screen = useScreenState();
  const { project, environment } = target;
  const [asked, setAsked] = useState<MachineAsk>();
  const [tested, addChecks] = useChecks();
  const inventory = useRead(() => calls.read(project, "inventory", { env: environment }), [project, environment]);
  const data = inventory.data?.environment === environment ? inventory.data : undefined;
  const tree = useMemo(() => flatGroups(data?.groups ?? []), [data]);
  const group = tree.find((entry) => entry.name === screen.get("group"));
  const hosts = data?.hosts ?? [];
  const rows = useMemo(() => (group ? hosts.filter((host) => group.hosts.includes(host.name)) : hosts), [group, data]);
  const label = t("ans.machinesOf", { env: environment });
  const href = (host: AnsibleHost) => hostHref(target, host.name);

  const close = (changed: boolean) => {
    setAsked(undefined);
    if (changed) inventory.reload();
  };
  const remove = (host: AnsibleHost) => setAsked({ kind: "remove", removal: { kind: "host", name: host.name, target } });
  const menu = (host: AnsibleHost) => (
    <DropdownMenu
      label={t("mod.actionsOf", { name: host.name })}
      trigger={<EllipsisVertical size={16} aria-hidden="true" />}
      items={[
        { label: t("ans.test"), icon: PlugZap, onSelect: () => setAsked({ kind: "test", limit: host.name }) },
        { label: t("ans.readFacts"), icon: Info, onSelect: () => setAsked({ kind: "facts", host: host.name }) },
        ...(host.readOnly
          ? []
          : [
              { label: t("ans.edit"), icon: PencilLine, onSelect: () => setAsked({ kind: "host", host }) },
              { label: t("ans.remove"), icon: Trash2, onSelect: () => remove(host) },
            ]),
      ]}
    />
  );
  const known = tested.size > 0;
  const columns = useMemo<GridColumn<AnsibleHost>[]>(
    () => [
      { id: "name", header: "ID", accessorKey: "name", grow: true, cell: (cell) => <span className="inline-block min-w-28 font-mono text-code wrap-anywhere">{cell.row.original.name}</span> },
      { id: "address", header: t("ans.address"), accessorFn: (host) => shown(host.address), cell: (cell) => <span className="font-mono text-code">{shown(cell.row.original.address)}</span> },
      { id: "user", header: t("ans.user"), accessorFn: (host) => shown(host.user), cell: (cell) => <span className="font-mono text-code">{shown(cell.row.original.user)}</span> },
      { id: "port", header: t("ans.port"), accessorFn: (host) => Number(host.port) || 0, numeric: true, cell: (cell) => shown(cell.row.original.port) },
      { id: "groups", header: t("ans.groups"), accessorFn: (host) => host.groups.join(" "), cell: (cell) => <Meta items={cell.row.original.groups} /> },
      ...(known ? [{ id: "check", header: t("ans.connection"), accessorFn: (host: AnsibleHost) => tested.get(host.name)?.status ?? "", nowrap: true, cell: (cell: { row: { original: AnsibleHost } }) => checkOf(cell.row.original) }] : []),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, screen.get("checks"), known],
  );
  const checkOf = (host: AnsibleHost) => {
    const check = tested.get(host.name);
    return check ? <CheckBadge check={check} /> : <span className="text-ink-2">—</span>;
  };

  if (inventory.failed && !data) return <ReadFailure refusal={inventory.refusal} message={t("ans.inventoryError")} onRetry={inventory.reload} />;
  const create = (variant?: "primary") => (
    <Button variant={variant} onClick={() => setAsked({ kind: "host" })}>
      <Plus size={16} aria-hidden="true" />
      {t("ans.newHost")}
    </Button>
  );
  const listId = "sv-ans-machines";
  return (
    <>
      {data && (!data.complete || data.warnings.length) ? (
        <Alert variant="warning" role="note">
          <Info aria-hidden="true" />
          <AlertDescription>
            {data.complete ? null : <p>{t("ans.incomplete")}</p>}
            {data.warnings.map((warning) => (
              <p key={warning} className="font-mono text-xs">
                {warning}
              </p>
            ))}
          </AlertDescription>
        </Alert>
      ) : null}
      <Panel aria-labelledby={listId} className="h-auto">
        <PanelHeader id={listId} title={label} icon={Server}>
          {data && hosts.length ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={() => setAsked({ kind: "test", limit: group?.name })}>
                <PlugZap size={16} aria-hidden="true" />
                {t("ans.test")}
              </Button>
              <Button onClick={() => setAsked({ kind: "group" })}>
                <FolderPlus size={16} aria-hidden="true" />
                {t("ans.newGroup")}
              </Button>
              {create("primary")}
            </div>
          ) : null}
        </PanelHeader>
        <div className={rows.length ? "pt-3" : "p-4"}>
          <RegionState
            loading={inventory.loading}
            failed={inventory.failed}
            ready={data !== undefined}
            empty={hosts.length === 0 && tree.length === 0}
            skeleton={<GridSkeleton columns={5} rows={5} />}
            error={t("ans.inventoryError")}
            onRetry={inventory.reload}
            whenEmpty={<EmptyNote framed={false} icon={Server} title={t("ans.noHosts")} body={t("ans.noHostsBody")} action={create("primary")} />}
          >
            <div className={cn("flex min-w-0", phone ? "flex-col" : "border-t border-rule", !rows.length && !phone && "-mx-4 -mb-4")}>
              {phone ? (
                <Field label={t("ans.group")} reserve={false} className="px-4 pb-3">
                  {(tie) => (
                    <Select {...tie} value={group?.name ?? ""} onChange={(event) => screen.set({ group: event.target.value })}>
                      <option value="">{t("ans.everyMachine")}</option>
                      {tree.map((entry, index) => (
                        <option key={`${entry.name}-${index}`} value={entry.name}>{`${"\u00a0\u00a0".repeat(entry.depth)}${entry.name}`}</option>
                      ))}
                    </Select>
                  )}
                </Field>
              ) : (
                <GroupTree environment={environment} tree={tree} total={hosts.length} open={group?.name} onOpen={(name) => screen.set({ group: name })} />
              )}
              <div className="min-w-0 flex-1">
                {group ? (
                  <div className={cn("flex flex-wrap items-center justify-between gap-2 border-b border-rule px-4 py-2", phone && "border-t")}>
                    <span className="font-mono text-code font-medium">{group.name}</span>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="ghost" onClick={() => setAsked({ kind: "var", scope: { kind: "group", name: group.name } })}>
                        <Plus size={16} aria-hidden="true" />
                        {t("ans.newVar")}
                      </Button>
                      <Button variant="ghost" onClick={() => setAsked({ kind: "remove", removal: { kind: "group", name: group.name, target } })}>
                        <Trash2 size={16} aria-hidden="true" />
                        {t("ans.d.groupRemove", { name: group.name })}
                      </Button>
                    </div>
                  </div>
                ) : null}
                {!rows.length ? (
                  <EmptyNote framed={false} className="p-4" icon={Server} title={t(group ? "ans.noHostsInGroup" : "ans.noHosts")} body={group ? t("ans.noHostsInGroupBody", { name: group.name }) : t("ans.noHostsBody")} action={create("primary")} />
                ) : phone ? (
                  <ul aria-label={label} className="flex flex-col border-t border-rule">
                    {rows.map((host) => (
                      <li key={host.name} className="relative flex items-start justify-between gap-2 border-b border-rule px-4 py-3 last:border-b-0">
                        <div className="flex min-w-0 flex-col gap-1">
                          <Link href={href(host)} state={detailState()} className={`${CARD_LINK} font-mono text-code`}>
                            {host.name}
                          </Link>
                          <Meta className="font-mono text-code text-ink-2" items={[shown(host.address), shown(host.user), shown(host.port)]} />
                          <Meta className="text-sm text-ink-2" items={host.groups} />
                          {known ? checkOf(host) : null}
                        </div>
                        <div className="relative z-10 shrink-0">{menu(host)}</div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <DataGrid<AnsibleHost> flush className={`${GRID_MENU} mt-0 rounded-bl-none border-t-0`} label={label} columns={columns} rows={rows} rowId={(host) => host.name} href={href} linkState={detailState} link="name" actions={menu} actionsLabel={t("mod.actions")} />
                )}
              </div>
            </div>
          </RegionState>
        </div>
      </Panel>
      <MachineDialogs target={target} inventory={data} group={group?.name} calls={calls} asked={asked} onAsk={setAsked} onClose={close} onChecks={addChecks} />
    </>
  );
}

/** The groups as buttons that filter the list, each with the machines under it; the indent shows which one is inside another. */
function GroupTree({ environment, tree, total, open, onOpen }: { environment: string; tree: readonly FlatGroup[]; total: number; open?: string; onOpen(name: string | null): void }) {
  const { t } = useI18n();
  const item = (key: string, text: string, count: number, depth: number, name: string | null, active: boolean, code: boolean) => (
    <li key={key}>
      <button
        type="button"
        onClick={() => onOpen(name)}
        aria-pressed={active}
        style={{ paddingLeft: `${0.75 + depth}rem` }}
        className={cn("flex min-h-9 w-full items-center justify-between gap-2 rounded-sm pr-3 text-left text-sm text-ink hover:bg-well focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus", active && "bg-accent-soft font-medium hover:bg-accent-soft")}
      >
        <span className={cn("min-w-0 wrap-anywhere", code && "font-mono text-code")}>{text}</span>
        <span className="num text-xs text-ink-2">{count}</span>
      </button>
    </li>
  );
  return (
    <nav aria-label={t("ans.groupsOf", { env: environment })} className="w-52 shrink-0 border-r border-rule p-2 max-lg:w-40">
      <p className="flex items-center gap-1.5 px-3 pt-1 pb-2 text-sm font-medium text-ink-2">
        <Layers size={14} aria-hidden="true" />
        {t("ans.groups")}
      </p>
      <ul className="flex flex-col gap-0.5">
        {item("", t("ans.everyMachine"), total, 0, null, !open, false)}
        {tree.map((group, index) => item(`${group.name}-${index}`, group.name, group.hosts.length, group.depth, group.name, group.name === open, true))}
      </ul>
    </nav>
  );
}
