/**
 * QEMU of the web, on the Omarchy edition (spec 0034, US-007): the state of
 * the host, the virtual machines with a text filter (`?q=`), the detail of
 * the open one (`?vm=`) and the actions of the TUI: start, stop, prepare
 * the Remote, eject the ISO, remove with or without the disk, create a
 * machine, prepare the host and fetch the Debian ISO. Each action runs its
 * `qemu` command through the operation dialog. The console is interactive:
 * the web shows its command to copy and runs nothing.
 *
 * Keys: `/` filters, `n` creates a machine and `u` reads again.
 */
import { useEffect, useMemo, useState } from "react";
import { useApp } from "../../app/state.tsx";
import { DataGrid, GridSkeleton, type GridColumn } from "../../components/data/DataGrid.tsx";
import { DetailPanel, Facts } from "../../components/data/DetailPanel.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { removal } from "../../components/operation/RemoveAction.tsx";
import { PageHeader } from "../../components/shell/PageHeader.tsx";
import { FilterBar } from "../../components/state/FilterBar.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { DropdownMenu, Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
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
  const actions = (vm: QemuVm) => [
    vm.state === "running" ? { label: t("vm.a.stop"), onSelect: () => run(t("vm.a.stop"), "stop", vm.name) } : { label: t("vm.a.start.qemu"), onSelect: () => run(t("vm.a.start.qemu"), "start", vm.name) },
    { label: t("vm.a.console"), onSelect: () => setConsoleOf(vm.name) },
    { label: t("vm.a.provision"), onSelect: () => provision(vm.name) },
    { label: t("vm.a.eject"), onSelect: () => run(t("vm.a.eject"), "eject", vm.name) },
    { label: t("vm.a.remove.qemu"), onSelect: () => setAsk(removal(`${t("vm.a.remove.qemu")}: ${vm.name}`, { command: ["qemu", "vm", "remove"], args: [vm.name], options: { confirm: vm.name } }, t("vm.w.remove.qemu"))) },
    { label: t("vm.a.removeDisk"), onSelect: () => setAsk(removal(`${t("vm.a.removeDisk")}: ${vm.name}`, { command: ["qemu", "vm", "remove"], args: [vm.name], options: { confirm: vm.name, "delete-disk": true } }, t("vm.w.removeDisk"))) },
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
      { id: "name", header: t("vm.f.name"), accessorKey: "name" },
      { id: "state", header: t("vm.d.state"), accessorKey: "state", cell: (cell) => <StatusBadge tone={cell.row.original.state === "running" ? "ok" : "off"}>{state(cell.row.original)}</StatusBadge> },
      { id: "cpus", header: t("vm.f.cpus"), accessorKey: "cpus", numeric: true },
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
            <Button onClick={data.reload}>{t("mod.reload")}</Button>
            <DropdownMenu
              label={t("vm.c.hostActions")}
              trigger={t("vm.c.host")}
              items={[
                { label: t("vm.a.init"), onSelect: () => setAsk({ title: t("vm.a.init"), warning: t("vm.w.init.qemu"), request: { command: ["qemu", "init"] } }) },
                { label: t("vm.a.isoFetch"), onSelect: () => setAsk({ title: t("vm.a.isoFetch"), request: { command: ["qemu", "iso", "fetch"], args: ["debian"] } }) },
              ]}
            />
            <Button variant="primary" onClick={create}>
              {t("vm.a.create")}
            </Button>
          </>
        }
      />
      <RegionState loading={data.loading} failed={data.failed} ready={!!data.data} skeleton={<GridSkeleton columns={5} />} error={t("vm.c.error")} onRetry={data.reload}>
        <Panel aria-labelledby="sv-vm-host">
          <PanelHeader id="sv-vm-host" title={t("vm.c.host")}>
            {host ? <StatusBadge tone={host.ready ? "ok" : "warn"}>{t(host.ready ? "vm.c.ready" : "vm.c.notReady")}</StatusBadge> : null}
          </PanelHeader>
          <div className="flex flex-col gap-4 p-4">
            {host ? (
              <Facts
                rows={[
                  ["KVM", t(host.kvm ? "vm.c.available" : "vm.c.kvmMissing")],
                  [t("vm.d.missing"), host.missing.length ? <span className="font-mono text-sm">{host.missing.join(", ")}</span> : t("ts.none")],
                  [t("vm.c.resources"), `${host.cpus} vCPUs · ${bytes(host.memoryMiB * MIB, language)} · ${host.diskGiB} GB`],
                  [t("vm.c.isos"), data.data?.isos.ok ? data.data.isos.data.items.map((iso) => iso.name).join(", ") || t("ts.none") : undefined],
                ]}
              />
            ) : (
              <p className="text-ink-2">{t("vm.c.hostUnknown")}</p>
            )}
            {host && !host.ready ? (
              <div className="flex flex-col gap-2">
                <p className="text-ink-2">{t("vm.c.initHint")}</p>
                <CopyCommand command={`${prefix} init`} />
              </div>
            ) : null}
          </div>
        </Panel>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <FilterBar param="q" label={t("vm.c.filter")} placeholder={t("vm.c.filter")} aside={t("vm.c.count", { n: visible.length })} />
            {visible.length ? (
              <DataGrid
                label={t("vm.c.machines")}
                columns={columns}
                rows={visible}
                rowId={(vm) => vm.name}
                activeId={open?.name}
                href={(vm) => url.href({ vm: vm.name })}
                link="name"
                actionsLabel={t("mod.actions")}
                actions={(vm) => <DropdownMenu label={t("mod.actionsOf", { name: vm.name })} trigger="⋯" items={actions(vm)} />}
              />
            ) : (
              <EmptyNote
                title={t(vms.length ? "vm.c.noMatch" : "vm.c.none")}
                body={vms.length ? undefined : t("vm.c.noneBody")}
                action={
                  vms.length ? (
                    <Button onClick={() => url.set({ q: null })}>{t("mod.clearFilter")}</Button>
                  ) : (
                    <Button variant="primary" onClick={create}>
                      {t("vm.a.create")}
                    </Button>
                  )
                }
              />
            )}
          </div>
          {open ? (
            <DetailPanel title={open.name} closeHref={url.href({ vm: null })} closeLabel={t("detail.close")}>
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
                  [t("vm.c.remote"), open.remote ? `${open.remote.user} · ${open.remote.version} · ${open.remote.arch}` : undefined],
                ]}
              />
            </DetailPanel>
          ) : null}
        </div>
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
