/**
 * Dedicated detail page of one QEMU virtual machine (`/qemu/vms/:vm`, spec 0111).
 *
 * Replaces the old side DetailPanel (`?vm=`): displays every VM fact in two
 * columns on mobile and exposes all VM actions (start, stop, console,
 * provision, eject, rekey, remove, remove with disk) through `OperationDialog`.
 */
import { useState } from "react";
import { ArrowLeft, ChevronDown, CircleStop, Disc3, KeyRound, MonitorOff, MonitorPlay, Play, RefreshCw, SquareTerminal, Trash2, UserCog } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { useApp } from "../../app/state.tsx";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { removal } from "../../components/operation/RemoveAction.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { DropdownMenu, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { addWebMessages } from "../../i18n/web-messages.ts";
import { api } from "../../lib/api.ts";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { decodeSegment } from "../../lib/url.ts";
import type { QemuVm } from "../../lib/types.ts";
import { VmForm, type VmField, type VmValues } from "./VmForm.tsx";

addWebMessages({
  "pt-BR": {
    "vm.detail.back": "Voltar",
    "vm.detail.specs": "Detalhes da máquina virtual",
    "vm.detail.notFound": "Máquina virtual não encontrada",
    "vm.detail.notFoundWhy": "Não existe máquina virtual chamada {name} neste host.",
  },
  en: {
    "vm.detail.back": "Back",
    "vm.detail.specs": "Virtual machine details",
    "vm.detail.notFound": "Virtual machine not found",
    "vm.detail.notFoundWhy": "No virtual machine named {name} exists on this host.",
  },
});

const PHASES: Record<string, string> = {
  installer: "vm.phase.installer",
  "disk-boot": "vm.phase.diskBoot",
  provisioned: "vm.phase.provisioned",
  "disk-preserved": "vm.phase.diskPreserved",
};
const MIB = 1024 ** 2;

interface Form {
  title: string;
  fields: VmField[];
  plan(values: VmValues): OperationAsk;
}

function VmSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-gutter">
      <div className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4">
        <Skeleton className="h-5 w-44" />
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
          {Array.from({ length: 9 }, (_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function QemuVmPage() {
  const { t, language } = useI18n();
  const { system } = useApp();
  const [, navigate] = useLocation();
  const { vm: rawVm } = useParams<{ vm: string }>();
  const name = decodeSegment(rawVm);
  const data = useResource(api.qemu, []);
  const [ask, setAsk] = useState<OperationAsk>();
  const [form, setForm] = useState<Form>();
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const prefix = `setupvibe ${system?.edition ?? "omarchy"} qemu`;

  const vms = data.data?.vms.ok ? data.data.vms.data.items : [];
  const vm = vms.find((entry) => entry.name === name);
  const stateLabel = (entry: QemuVm) => t(`vm.state.${entry.state}`);

  const run = (title: string, verb: string) => setAsk({ title: `${title}: ${name}`, request: { command: ["qemu", "vm", verb], args: [name] } });
  const provision = () =>
    setForm({
      title: `${t("vm.a.provision")}: ${name}`,
      fields: [
        { key: "user", label: t("vm.f.user") },
        { key: "host-key", label: t("vm.f.hostKey"), optional: true },
        { key: "identity", label: t("vm.f.identity"), optional: true },
      ],
      plan: (values) => ({ title: `${t("vm.a.provision")}: ${name}`, request: { command: ["qemu", "vm", "provision"], args: [name], options: values.options } }),
    });
  const rekey = () =>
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

  return (
    <>
      <PageHeader
        title={vm?.name ?? name}
        meta={
          vm ? (
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone={vm.state === "running" ? "ok" : "off"}>{stateLabel(vm)}</StatusBadge>
              <span className="text-sm text-ink-2">{t(PHASES[vm.phase] ?? "vm.d.unknown")}</span>
              <span className="num text-sm text-ink-2">
                {vm.cpus} vCPUs · {bytes(vm.memoryMiB * MIB, language)} · {vm.diskGiB} GB
              </span>
            </div>
          ) : undefined
        }
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/qemu">
                <ArrowLeft size={16} aria-hidden="true" />
                {t("vm.detail.back")}
              </Link>
            </Button>
            {vm ? (
              <>
                {vm.state === "running" ? (
                  <Button onClick={() => run(t("vm.a.stop"), "stop")}>
                    <CircleStop size={16} aria-hidden="true" />
                    <ActionText>{t("vm.a.stop")}</ActionText>
                  </Button>
                ) : (
                  <Button variant="primary" onClick={() => run(t("vm.a.start.qemu"), "start")}>
                    <Play size={16} aria-hidden="true" />
                    <ActionText>{t("vm.a.start.qemu")}</ActionText>
                  </Button>
                )}
                <DropdownMenu
                  label={t("mod.actionsOf", { name: vm.name })}
                  trigger={
                    <>
                      <ActionText>{t("mod.actions")}</ActionText>
                      <ChevronDown size={14} aria-hidden="true" />
                    </>
                  }
                  items={[
                    { label: t("vm.a.console"), icon: SquareTerminal, onSelect: () => setConsoleOpen(true) },
                    { label: t("vm.a.provision"), icon: UserCog, onSelect: provision },
                    { label: t("vm.a.eject"), icon: Disc3, onSelect: () => run(t("vm.a.eject"), "eject") },
                    { label: t("vm.a.rekey"), icon: KeyRound, onSelect: rekey },
                    {
                      label: t("vm.a.remove.qemu"),
                      icon: Trash2,
                      onSelect: () => {
                        setRemoving(true);
                        setAsk(removal(`${t("vm.a.remove.qemu")}: ${vm.name}`, { command: ["qemu", "vm", "remove"], args: [vm.name], options: { confirm: vm.name } }, t("vm.w.remove.qemu")));
                      },
                    },
                    {
                      label: t("vm.a.removeDisk"),
                      icon: Trash2,
                      onSelect: () => {
                        setRemoving(true);
                        setAsk(removal(`${t("vm.a.removeDisk")}: ${vm.name}`, { command: ["qemu", "vm", "remove"], args: [vm.name], options: { confirm: vm.name, "delete-disk": true } }, t("vm.w.removeDisk")));
                      },
                    },
                  ]}
                />
              </>
            ) : null}
            <Button onClick={data.reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("mod.reload")}</ActionText>
            </Button>
          </>
        }
      />

      <RegionState loading={data.loading} failed={data.failed} ready={!!data.data} skeleton={<VmSkeleton />} error={t("vm.c.error")} onRetry={data.reload}>
        {vm ? (
          <Panel aria-labelledby="sv-vm-detail" style={enter(1)} className="enter-rise h-auto">
            <PanelHeader id="sv-vm-detail" title={t("vm.detail.specs")} icon={MonitorPlay} />
            <div className="p-4">
              <Facts
                columns
                rows={[
                  [t("vm.d.state"), <StatusBadge tone={vm.state === "running" ? "ok" : "off"}>{stateLabel(vm)}</StatusBadge>],
                  [t("vm.d.phase"), t(PHASES[vm.phase] ?? "vm.d.unknown")],
                  [t("vm.f.cpus"), <span className="num">{vm.cpus}</span>],
                  [t("vm.f.memory"), <span className="num">{bytes(vm.memoryMiB * MIB, language)}</span>],
                  [t("vm.c.disk"), <span className="num">{`${vm.diskGiB} GB`}</span>],
                  [t("vm.d.diskFile"), <span className="font-mono text-sm break-all">{vm.disk}</span>],
                  ["ISO", <span className="font-mono text-sm break-all">{vm.iso}</span>],
                  [t("vm.d.isoAttached"), t(vm.attached ? "vm.d.yes" : "vm.d.no")],
                  [t("vm.c.sshPort"), <span className="num">{vm.port}</span>],
                  ["PID", vm.pid === null ? undefined : <span className="num">{vm.pid}</span>],
                  [t("vm.c.remote"), vm.remote ? `${vm.remote.user}, ${vm.remote.version}, ${vm.remote.arch}` : undefined],
                ]}
              />
            </div>
          </Panel>
        ) : (
          <EmptyNote
            className="max-w-none"
            icon={MonitorOff}
            title={t("vm.detail.notFound")}
            body={t("vm.detail.notFoundWhy", { name })}
            action={
              <Button variant="primary" asChild>
                <Link href="/qemu">
                  <ArrowLeft size={16} aria-hidden="true" />
                  {t("vm.detail.back")}
                </Link>
              </Button>
            }
          />
        )}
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

      {consoleOpen ? (
        <Dialog title={`${t("vm.a.console")}: ${name}`} onClose={() => setConsoleOpen(false)} footer={<Button onClick={() => setConsoleOpen(false)}>{t("op.close")}</Button>}>
          <div className="flex flex-col gap-3">
            <p className="text-ink-2">{t("vm.c.consoleBody")}</p>
            <CopyCommand command={`${prefix} vm console ${name}`} />
          </div>
        </Dialog>
      ) : null}

      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed) => {
            const wasRemove = removing;
            setAsk(undefined);
            setRemoving(false);
            if (!changed) return;
            if (wasRemove) navigate("/qemu");
            else data.reload();
          }}
        />
      ) : null}
    </>
  );
}
