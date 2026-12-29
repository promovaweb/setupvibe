/**
 * Single managed SSH machine detail page (`/machines/:name`, spec 0118, T058, AC-030, AC-036).
 *
 * Shows connection facts, host fingerprint, last saved state with meters,
 * links to Swarm/Ansible/Proxmox/Tailscale, and direct actions. Distinguishes
 * 403 (forbidden) and 503/network (unavailable) from 404 (not found).
 */
import { useState } from "react";
import { ArrowLeft, ArrowUpCircle, History, KeyRound, Network, Pencil, Play, Power, RefreshCw, Rocket, Server, ShieldAlert, ShieldCheck, Terminal, Trash2, TriangleAlert } from "lucide-react";
import { Link, useParams } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { MachineLinks } from "../../components/machines/MachineLinks.tsx";
import { MachineStatePanel } from "../../components/machines/MachineStatePanel.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { CliCommandCard } from "../../components/tailscale/CliCommandCard.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { decodeSegment } from "../../lib/url.ts";
import { sshCommand, useMachineDetail } from "./model.ts";
import "./messages.ts";

export function MachinePage() {
  const { t } = useI18n();
  const { name: rawName } = useParams<{ name: string }>();
  const name = decodeSegment(rawName);
  const data = useMachineDetail(name);
  const [ask, setAsk] = useState<OperationAsk>();

  const machine = data.machine;
  const errKind = data.errorKind;

  const refreshStatus = () => {
    if (!machine) return;
    setAsk({
      title: t("mach.refresh"),
      request: { command: ["machines", "status"], args: [machine.name] },
      done: t("mach.status.done"),
      expected: { 10: t("mach.status.done") },
    });
  };

  return (
    <>
      <PageHeader
        title={machine?.name ?? name}
        description={machine ? `${machine.user}@${machine.address}:${machine.port}` : t("mach.sub")}
        icon={Server}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {machine ? (
              <>
                <Button type="button" variant="primary" onClick={refreshStatus}>
                  <RefreshCw size={16} aria-hidden="true" />
                  {t("mach.refresh")}
                </Button>
                <Button variant="outline" asChild>
                  <Link href={`/machines/${encodeURIComponent(machine.name)}/edit`}>
                    <Pencil size={16} aria-hidden="true" />
                    <ActionText>{t("mach.edit")}</ActionText>
                  </Link>
                </Button>
                <Button variant="danger" asChild>
                  <Link href={`/machines/${encodeURIComponent(machine.name)}/remove`}>
                    <Trash2 size={16} aria-hidden="true" />
                    <ActionText>{t("mach.remove")}</ActionText>
                  </Link>
                </Button>
              </>
            ) : null}
            <Button variant="outline" asChild>
              <Link href="/machines">
                <ArrowLeft size={16} aria-hidden="true" />
                <ActionText>{t("mach.backList")}</ActionText>
              </Link>
            </Button>
          </div>
        }
      />

      {data.loading ? (
        <div aria-busy="true" className="grid gap-gutter xl:grid-cols-12">
          <Skeleton className="h-48 xl:col-span-6" />
          <Skeleton className="h-48 xl:col-span-6" />
        </div>
      ) : errKind === "forbidden" ? (
        <EmptyNote
          className="max-w-none"
          icon={ShieldAlert}
          title={t("mach.forbiddenTitle")}
          body={t("mach.forbiddenBody")}
        />
      ) : errKind === "unavailable" ? (
        <EmptyNote
          className="max-w-none"
          icon={TriangleAlert}
          title={t("mach.unavailableTitle")}
          body={t("mach.unavailableBody")}
          action={
            <Button type="button" variant="outline" onClick={data.reload}>
              <RefreshCw size={16} aria-hidden="true" />
              {t("app.retry")}
            </Button>
          }
        />
      ) : errKind === "not-found" || !machine ? (
        <EmptyNote
          className="max-w-none"
          icon={Server}
          title={t("mach.notFoundTitle")}
          body={t("mach.notFoundBody", { name })}
          action={
            <Button variant="primary" asChild>
              <Link href="/machines">
                <ArrowLeft size={16} aria-hidden="true" />
                {t("mach.backList")}
              </Link>
            </Button>
          }
        />
      ) : (
        <div data-layout="fluid" className="grid gap-gutter xl:grid-cols-12">
          {machine.warnings && machine.warnings.length > 0 ? (
            <div style={enter(1)} className="enter-rise xl:col-span-12">
              <Alert variant="warning" role="alert">
                <AlertDescription className="flex items-start gap-2">
                  <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                  <ul className="flex flex-col gap-1">
                    {machine.warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            </div>
          ) : null}

          <div style={enter(1)} className="enter-rise xl:col-span-12">
            <Panel aria-labelledby="sv-mach-actions">
              <PanelHeader id="sv-mach-actions" title={t("mach.act.more")} icon={Play} />
              <div className="flex flex-wrap items-center gap-2 p-4">
              <Button variant="outline" asChild>
                <Link href={`/machines/${encodeURIComponent(machine.name)}/terminal`}>
                  <Terminal size={16} aria-hidden="true" />
                  {t("mach.act.terminal")}
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href={`/machines/${encodeURIComponent(machine.name)}/update`}>
                  <ArrowUpCircle size={16} aria-hidden="true" />
                  {t("mach.act.update")}
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href={`/machines/${encodeURIComponent(machine.name)}/reboot`}>
                  <Power size={16} aria-hidden="true" />
                  {t("mach.act.reboot")}
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href={`/machines/${encodeURIComponent(machine.name)}/remote-init`}>
                  <Rocket size={16} aria-hidden="true" />
                  {t("mach.act.remoteInit")}
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href={`/machines/${encodeURIComponent(machine.name)}/runs`}>
                  <History size={16} aria-hidden="true" />
                  {t("mach.act.runs")}
                </Link>
              </Button>
              </div>
            </Panel>
          </div>

          <div style={enter(1)} className="enter-rise xl:col-span-6">
            <Panel aria-labelledby="sv-mach-facts" className="h-full">
              <PanelHeader id="sv-mach-facts" title={t("mach.detail.facts")} icon={Server} />
              <div className="p-4">
                <Facts
                  columns
                  rows={[
                    [t("mach.detail.address"), <span className="font-mono">{machine.address}</span>],
                    [t("mach.detail.user"), <span className="font-mono">{machine.user}</span>],
                    [t("mach.detail.port"), <span className="font-mono">{String(machine.port)}</span>],
                    [t("mach.detail.key"), machine.keyPath ? <span className="font-mono">{machine.keyPath}</span> : t("mach.detail.keyDefault")],
                    ...(machine.sshAlias ? [[t("mach.detail.alias"), <span className="font-mono">{machine.sshAlias}</span>] as const] : []),
                    ...(machine.previousAddress ? [[t("mach.detail.previousAddress"), <span className="font-mono">{machine.previousAddress}</span>] as const] : []),
                    [t("mach.detail.tags"), machine.tags.length > 0 ? <span className="font-mono">{machine.tags.join(", ")}</span> : "—"],
                    [t("mach.detail.fingerprint"), machine.hostFingerprint ? <span className="font-mono">{machine.hostFingerprint}</span> : t("mach.detail.notTrusted")],
                    [t("mach.detail.origins"), machine.origins.map((o) => o.kind).join(", ") || "—"],
                  ]}
                />
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-rule pt-4">
                  <Button variant="outline" asChild>
                    <Link href={`/machines/${encodeURIComponent(machine.name)}/trust`}>
                      <ShieldCheck size={16} aria-hidden="true" />
                      {t("mach.trust")}
                    </Link>
                  </Button>
                  <Button variant="outline" asChild>
                    <Link href={`/machines/${encodeURIComponent(machine.name)}/tailscale`}>
                      <Network size={16} aria-hidden="true" />
                      {t("mach.tailscaleShort")}
                    </Link>
                  </Button>
                  <Button variant="outline" asChild>
                    <Link href={`/machines/${encodeURIComponent(machine.name)}/keys/install`}>
                      <KeyRound size={16} aria-hidden="true" />
                      {t("mach.installKey")}
                    </Link>
                  </Button>
                  <Button variant="outline" asChild>
                    <Link href={`/machines/${encodeURIComponent(machine.name)}/keys/remove`}>
                      <KeyRound size={16} aria-hidden="true" />
                      {t("mach.removeKey")}
                    </Link>
                  </Button>
                </div>
              </div>
            </Panel>
          </div>

          <div style={enter(2)} className="enter-rise xl:col-span-6">
            <MachineStatePanel machine={machine} />
          </div>

          <div style={enter(3)} className="enter-rise xl:col-span-6">
            <MachineLinks links={machine.links} />
          </div>

          <div style={enter(3)} className="enter-rise xl:col-span-6">
            <CliCommandCard
              title={t("mach.detail.terminalTitle")}
              description={t("mach.detail.terminalDesc")}
              command={data.terminal ?? sshCommand(machine)}
            />
          </div>
        </div>
      )}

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
