/**
 * QEMU of the web, on the Omarchy edition (spec 0034, US-007): the state of
 * the host, the virtual machines with a text filter (`?q=`), the detail of
 * the open one (`?vm=`) and the actions of the TUI: start, stop, prepare
 * the Remote, eject the ISO, replace the pinned SSH host key (spec 0078,
 * FR-003), remove with or without the disk, create a
 * machine, prepare the host and fetch the Debian ISO. Each action runs its
 * `qemu` command through the operation dialog. The console is interactive:
 * the web shows its command to copy and runs nothing.
 *
 * Keys: `/` filters, `n` creates a machine and `u` reads again.
 */
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, CircleStop, Disc3, KeyRound, Download, Ellipsis, FilterX, HardDriveDownload, MonitorCog, MonitorOff, MonitorPlay, Play, Plus, RefreshCw, SearchX, Server, SquareTerminal, Trash2, UserCog } from "lucide-react";
import { useApp } from "../../app/state.tsx";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { DetailPanel, Facts } from "../../components/data/DetailPanel.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { removal } from "../../components/operation/RemoveAction.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { FilterBar } from "../../components/state/FilterBar.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { DropdownMenu, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { TabPanel, Tabs, useTabsId } from "../../components/ui/tabs.tsx";
import { SummaryStrip } from "../../components/data/SummaryStrip.tsx";
import { MeterRow } from "../../components/viz/MeterRow.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { conceptIcon } from "../../lib/icons.ts";
import { api } from "../../lib/api.ts";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { isTextTarget } from "../../lib/shortcuts.ts";
import type { QemuVm } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { VmForm, type VmField, type VmValues } from "./VmForm.tsx";

const PHASES: Record<string, string> = { installer: "vm.phase.installer", "disk-boot": "vm.phase.diskBoot", provisioned: "vm.phase.provisioned", "disk-preserved": "vm.phase.diskPreserved" };
const MIB = 1024 ** 2;

interface Form {
  title: string;
  fields: VmField[];
  plan(values: VmValues): OperationAsk;
}

/** The screen while the host is read: the host beside the summary, then the table of machines. */
function QemuSkeleton() {
  return (
    <div aria-hidden="true" className="grid gap-gutter xl:grid-cols-12">
      <div data-skeleton-cell="" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4 xl:col-span-5">
        <Skeleton className="h-5 w-28" />
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-4 w-full" />
        ))}
      </div>
      <div data-skeleton-cell="" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4 xl:col-span-7">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-2.5 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
      <div data-skeleton-cell="" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4 xl:col-span-12">
        <Skeleton className="h-5 w-36" />
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-8 w-full" />
        ))}
      </div>
    </div>
  );
}

export function QemuPage() {
  const { t, language } = useI18n();
  const { system } = useApp();
  const url = useUrlState();
  const data = useResource(api.qemu, []);
  const [ask, setAsk] = useState<OperationAsk>();
  const [form, setForm] = useState<Form>();
  const [consoleOf, setConsoleOf] = useState<string>();
  const prefix = `setupvibe ${system?.edition ?? "omarchy"} qemu`;

  const vms = data.data?.vms.ok ? data.data.vms.data.items : [];
  const host = data.data?.doctor.ok ? data.data.doctor.data : undefined;
  const query = (url.get("q") ?? "").trim().toLowerCase();
  const visible = useMemo(() => (query ? vms.filter((vm) => vm.name.toLowerCase().includes(query)) : vms), [vms, query]);
  const open = vms.find((vm) => vm.name === url.get("vm"));
  const base = useTabsId();
  const tab = url.get("tab") === "host" ? "host" : "vms";
  const reserved = { cpus: vms.reduce((total, vm) => total + vm.cpus, 0), memory: vms.reduce((total, vm) => total + vm.memoryMiB, 0), disk: vms.reduce((total, vm) => total + vm.diskGiB, 0) };
  const state = (vm: QemuVm) => t(`vm.state.${vm.state}`);

  const run = (title: string, verb: string, name: string) => setAsk({ title: `${title}: ${name}`, request: { command: ["qemu", "vm", verb], args: [name] } });
  const create = () =>
    setForm({
      title: t("vm.a.create"),
      fields: [
        { key: "arg", label: t("vm.f.name") },
        { key: "iso", label: t("vm.f.iso"), initial: "debian" },
        { key: "cpus", label: t("vm.f.cpus"), initial: "2" },
        { key: "memory", label: t("vm.f.memory"), initial: "4G" },
        { key: "disk", label: t("vm.f.disk"), initial: "30G" },
      ],
      plan: (values) => ({ title: `${t("vm.a.create")} ${values.args[0]}`, request: { command: ["qemu", "vm", "create"], args: values.args, options: values.options } }),
    });
  const provision = (name: string) =>
    setForm({
      title: `${t("vm.a.provision")}: ${name}`,
      fields: [
        { key: "user", label: t("vm.f.user") },
        { key: "host-key", label: t("vm.f.hostKey"), optional: true },
        { key: "identity", label: t("vm.f.identity"), optional: true },
      ],
      plan: (values) => ({ title: `${t("vm.a.provision")}: ${name}`, request: { command: ["qemu", "vm", "provision"], args: [name], options: values.options } }),
    });
  // Replacing the pinned host key: the dialog shows the plan with the old and the new fingerprint before "Confirmar".
  const rekey = (name: string) =>
    setForm({
      title: `${t("vm.a.rekey")}: ${name}`,
      fields: [{ key: "host-key", label: t("vm.f.newHostKey") }],
      plan: (values) => ({
        title: `${t("vm.a.rekey")}: ${name}`,
        request: { command: ["qemu", "vm", "rekey"], args: [name], options: { ...values.options, confirm: name } },
        warning: t("vm.w.rekey"),
        alert: true,
      }),
    });
  const actions = (vm: QemuVm) => [
    vm.state === "running" ? { label: t("vm.a.stop"), icon: CircleStop, onSelect: () => run(t("vm.a.stop"), "stop", vm.name) } : { label: t("vm.a.start.qemu"), icon: Play, onSelect: () => run(t("vm.a.start.qemu"), "start", vm.name) },
    { label: t("vm.a.console"), icon: SquareTerminal, onSelect: () => setConsoleOf(vm.name) },
    { label: t("vm.a.provision"), icon: UserCog, onSelect: () => provision(vm.name) },
    { label: t("vm.a.eject"), icon: Disc3, onSelect: () => run(t("vm.a.eject"), "eject", vm.name) },
    { label: t("vm.a.rekey"), icon: KeyRound, onSelect: () => rekey(vm.name) },
    { label: t("vm.a.remove.qemu"), icon: Trash2, onSelect: () => setAsk(removal(`${t("vm.a.remove.qemu")}: ${vm.name}`, { command: ["qemu", "vm", "remove"], args: [vm.name], options: { confirm: vm.name } }, t("vm.w.remove.qemu"))) },
    { label: t("vm.a.removeDisk"), icon: Trash2, onSelect: () => setAsk(removal(`${t("vm.a.removeDisk")}: ${vm.name}`, { command: ["qemu", "vm", "remove"], args: [vm.name], options: { confirm: vm.name, "delete-disk": true } }, t("vm.w.removeDisk"))) },
  ];

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTextTarget(event.target) || document.querySelector("dialog[open]")) return;
      if (event.key === "n") create();
      else if (event.key === "u") data.reload();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const columns = useMemo<GridColumn<QemuVm>[]>(
    () => [
      { id: "name", header: t("vm.f.name"), accessorKey: "name", grow: true },
      { id: "state", header: t("vm.d.state"), accessorKey: "state", cell: (cell) => <StatusBadge tone={cell.row.original.state === "running" ? "ok" : "off"}>{state(cell.row.original)}</StatusBadge> },
      { id: "cpus", header: t("vm.f.cpus"), accessorKey: "cpus", numeric: true, wide: true },
      { id: "memory", header: t("vm.f.memory"), accessorKey: "memoryMiB", numeric: true, cell: (cell) => bytes(cell.row.original.memoryMiB * MIB, language) },
      { id: "disk", header: t("vm.c.disk"), accessorKey: "diskGiB", numeric: true, wide: true, cell: (cell) => `${cell.row.original.diskGiB} GB` },
      { id: "phase", header: t("vm.d.phase"), accessorKey: "phase", wide: true, cell: (cell) => t(PHASES[cell.row.original.phase] ?? "vm.d.unknown") },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, language],
  );

  return (
    <>
      <PageHeader
        title={t("tab.qemu")}
        description={t("sub.qemu")}
        actions={
          <>
            <Button onClick={data.reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("mod.reload")}</ActionText>
            </Button>
            <DropdownMenu
              label={t("vm.c.hostActions")}
              trigger={
                <>
                  <Server size={16} aria-hidden="true" />
                  <ActionText>{t("vm.c.host")}</ActionText>
                  <ChevronDown size={14} aria-hidden="true" />
                </>
              }
              items={[
                { label: t("vm.a.init"), icon: MonitorCog, onSelect: () => setAsk({ title: t("vm.a.init"), warning: t("vm.w.init.qemu"), request: { command: ["qemu", "init"] } }) },
                { label: t("vm.a.isoFetch"), icon: HardDriveDownload, onSelect: () => setAsk({ title: t("vm.a.isoFetch"), request: { command: ["qemu", "iso", "fetch"], args: ["debian"] } }) },
              ]}
            />
            <Button variant="primary" onClick={create}>
              <Plus size={16} aria-hidden="true" />
              {t("vm.a.create")}
            </Button>
          </>
        }
      />
      <RegionState loading={data.loading} failed={data.failed} ready={!!data.data} skeleton={<QemuSkeleton />} error={t("vm.c.error")} onRetry={data.reload}>
        {/* One band of the machines and what they reserve of the host, then two tabs (spec 0046, FR-004 and FR-005): the machines, operated from the table, and the host, prepared once. */}
        <SummaryStrip
          label={t("vm.c.summary")}
          style={enter(1)}
          className="enter-rise"
          figures={[
            { label: t("vm.c.running"), icon: conceptIcon("vm"), value: vms.filter((vm) => vm.state === "running").length, tone: "ok" },
            { label: t("vm.c.notRunning"), icon: conceptIcon("vmStopped"), value: vms.filter((vm) => vm.state !== "running").length },
          ]}
        >
          {host ? (
            <div className="grid gap-x-8 gap-y-3 sm:grid-cols-3">
              {/* What the machines reserve, over what the host has: sums of the rows below. */}
              <MeterRow icon={conceptIcon("cpu")} label={t("vm.f.cpus")} value={t("vm.c.ofHost", { used: reserved.cpus, total: host.cpus })} percent={host.cpus ? (reserved.cpus / host.cpus) * 100 : 0} />
              <MeterRow icon={conceptIcon("memory")} label={t("vm.f.memory")} value={t("vm.c.ofHost", { used: bytes(reserved.memory * MIB, language), total: bytes(host.memoryMiB * MIB, language) })} percent={host.memoryMiB ? (reserved.memory / host.memoryMiB) * 100 : 0} />
              <MeterRow icon={conceptIcon("disk")} label={t("vm.c.disk")} value={t("vm.c.ofHost", { used: `${reserved.disk} GB`, total: `${host.diskGiB} GB` })} percent={host.diskGiB ? (reserved.disk / host.diskGiB) * 100 : 0} />
            </div>
          ) : null}
        </SummaryStrip>
        <Tabs
          base={base}
          marker="data-page-tabs"
          label={t("tab.qemu")}
          value={tab}
          items={[
            { id: "vms", label: t("vm.c.machines"), icon: conceptIcon("vm"), href: url.href({ tab: null }), count: vms.length },
            { id: "host", label: t("vm.c.host"), icon: conceptIcon("host"), href: url.href({ tab: "host", vm: null }) },
          ]}
        />
        <TabPanel base={base} value={tab}>
          {tab === "host" ? (
            <Panel aria-labelledby="sv-vm-host" style={enter(2)} className="enter-rise h-auto">
              <PanelHeader id="sv-vm-host" title={t("vm.c.host")} icon={Server}>
                {host ? <StatusBadge tone={host.ready ? "ok" : "warn"}>{t(host.ready ? "vm.c.ready" : "vm.c.notReady")}</StatusBadge> : null}
              </PanelHeader>
              <div className="flex flex-col gap-4 p-4">
                {host ? (
                  <Facts
                    rows={[
                      ["KVM", t(host.kvm ? "vm.c.available" : "vm.c.kvmMissing")],
                      [t("vm.d.missing"), host.missing.length ? <span className="font-mono text-sm">{host.missing.join(", ")}</span> : t("ts.none")],
                      [t("vm.c.resources"), `${host.cpus} vCPUs, ${bytes(host.memoryMiB * MIB, language)}, ${host.diskGiB} GB`],
                      [t("vm.c.isos"), data.data?.isos.ok ? data.data.isos.data.items.map((iso) => iso.name).join(", ") || t("ts.none") : undefined],
                    ]}
                  />
                ) : (
                  <p className="text-sm text-ink-2">{t("vm.c.hostUnknown")}</p>
                )}
                {host && !host.ready ? (
                  <div className="flex flex-col gap-2">
                    <p className="text-ink-2">{t("vm.c.initHint")}</p>
                    <CopyCommand command={`${prefix} init`} />
                  </div>
                ) : null}
              </div>
            </Panel>
          ) : (
            <div style={enter(2)} className="enter-rise flex flex-col gap-gutter lg:flex-row lg:items-start">
              <Panel aria-labelledby="sv-vm-list" className="flex h-auto min-w-0 flex-1 flex-col">
                <PanelHeader id="sv-vm-list" title={t("vm.c.machines")} icon={MonitorPlay} />
                <div className="px-4 pt-3">
                  <FilterBar param="q" label={t("vm.c.filter")} placeholder={t("vm.c.filter")} aside={t("vm.c.count", { n: visible.length })} />
                </div>
                {visible.length ? (
                  <DataGrid
                    flush
                    label={t("vm.c.machines")}
                    columns={columns}
                    rows={visible}
                    rowId={(vm) => vm.name}
                    activeId={open?.name}
                    href={(vm) => url.href({ vm: vm.name })}
                    link="name"
                    actionsLabel={t("mod.actions")}
                    actions={(vm) => <DropdownMenu label={t("mod.actionsOf", { name: vm.name })} trigger={<Ellipsis size={16} aria-hidden="true" />} items={actions(vm)} />}
                  />
                ) : (
                  <EmptyNote
                    framed={false}
                    className="p-4"
                    icon={vms.length ? SearchX : MonitorOff}
                    title={t(vms.length ? "vm.c.noMatch" : "vm.c.none")}
                    body={t(vms.length ? "vm.c.noMatchWhy" : "vm.c.noneBody")}
                    action={
                      vms.length ? (
                        <Button onClick={() => url.set({ q: null })}>
                          <FilterX size={16} aria-hidden="true" />
                          {t("mod.clearFilter")}
                        </Button>
                      ) : (
                        <Button variant="primary" onClick={create}>
                          <Plus size={16} aria-hidden="true" />
                          {t("vm.a.create")}
                        </Button>
                      )
                    }
                  />
                )}
              </Panel>
              {open ? (
                <DetailPanel title={open.name} icon={conceptIcon("vm")} closeHref={url.href({ vm: null })} closeLabel={t("detail.close")}>
                  <Facts
                    rows={[
                      [t("vm.d.state"), <StatusBadge tone={open.state === "running" ? "ok" : "off"}>{state(open)}</StatusBadge>],
                      [t("vm.d.phase"), t(PHASES[open.phase] ?? "vm.d.unknown")],
                      [t("vm.f.cpus"), open.cpus],
                      [t("vm.f.memory"), bytes(open.memoryMiB * MIB, language)],
                      [t("vm.c.disk"), `${open.diskGiB} GB`],
                      [t("vm.d.diskFile"), <span className="font-mono text-sm break-all">{open.disk}</span>],
                      ["ISO", <span className="font-mono text-sm break-all">{open.iso}</span>],
                      [t("vm.d.isoAttached"), t(open.attached ? "vm.d.yes" : "vm.d.no")],
                      [t("vm.c.sshPort"), <span className="num">{open.port}</span>],
                      ["PID", open.pid === null ? undefined : <span className="num">{open.pid}</span>],
                      [t("vm.c.remote"), open.remote ? `${open.remote.user}, ${open.remote.version}, ${open.remote.arch}` : undefined],
                    ]}
                  />
                </DetailPanel>
              ) : null}
            </div>
          )}
        </TabPanel>
      </RegionState>
      {form ? (
        <VmForm
          title={form.title}
          fields={form.fields}
          onClose={() => setForm(undefined)}
          onPlan={(values) => {
            setAsk(form.plan(values));
            setForm(undefined);
          }}
        />
      ) : null}
      {consoleOf ? (
        <Dialog title={`${t("vm.a.console")}: ${consoleOf}`} onClose={() => setConsoleOf(undefined)} footer={<Button onClick={() => setConsoleOf(undefined)}>{t("op.close")}</Button>}>
          <div className="flex flex-col gap-3">
            <p className="text-ink-2">{t("vm.c.consoleBody")}</p>
            <CopyCommand command={`${prefix} vm console ${consoleOf}`} />
          </div>
        </Dialog>
      ) : null}
      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed) => {
            setAsk(undefined);
            if (changed) data.reload();
          }}
        />
      ) : null}
    </>
  );
}
