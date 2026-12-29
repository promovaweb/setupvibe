/**
 * Swarm cluster join screen (`/docker/swarm/join`, spec 0114, AC-025, NFR-003).
 *
 * Explains how a new worker or manager joins the cluster, shows the CLI
 * command to reveal the token in a terminal (never the token itself), and
 * offers token rotation with explicit confirmation.
 */
import { useEffect, useId, useState } from "react";
import { ArrowLeft, Download, Lock, RefreshCw, RotateCw, Server, Settings, Shield, Terminal, TriangleAlert, Unplug, UserPlus } from "lucide-react";
import { Link } from "wouter";
import { useApp } from "../../app/state.tsx";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button, buttonVariants } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { ErrorNote, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { api, ApiError } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { DockerNodeRole, DockerSwarmAvailability, DockerSwarmJoinInfo } from "../../lib/types.ts";
import { SwarmUnavailablePanel } from "./DockerPage.tsx";
import { SwarmOperationDialog } from "./node-dialogs.tsx";
import "./swarm-messages.ts";

type ReadState =
  | { state: "loading" }
  | { state: "ready"; worker: DockerSwarmJoinInfo; manager: DockerSwarmJoinInfo }
  | { state: "swarm_unavailable"; swarmState: DockerSwarmAvailability; reason: string | null; managers: string[] }
  | { state: "off" }
  | { state: "missing" }
  | { state: "error"; message?: string };

function JoinRoleCard({
  info,
  onRotate,
  order,
}: {
  info: DockerSwarmJoinInfo;
  onRotate(role: DockerNodeRole): void;
  order: number;
}) {
  const { t } = useI18n();
  const headingId = useId();
  const isManager = info.role === "manager";
  return (
    <Panel aria-labelledby={headingId} style={enter(order)} className="enter-rise flex h-auto flex-col">
      <PanelHeader
        id={headingId}
        title={t(isManager ? "dk.sw.join.managerTitle" : "dk.sw.join.workerTitle")}
        icon={isManager ? Shield : Server}
      />
      <div className="flex flex-1 flex-col gap-4 p-4">
        <Facts
          columns
          rows={[
            [t("dk.sw.join.address"), <span className="font-mono text-sm">{info.manager_addr ?? "—"}</span>],
            [t("dk.sw.join.port"), <span className="font-mono text-sm">{String(info.port)}</span>],
          ]}
        />
        {info.warnings.map((warning) => (
          <p key={warning} role="note" className="flex items-start gap-2 rounded-md border border-warn-line bg-warn-soft px-3 py-2 text-sm text-warn">
            <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span className="min-w-0">{warning}</span>
          </p>
        ))}
        {info.steps.length ? (
          <section className="flex flex-col gap-1.5">
            <h3 className="text-sm font-medium text-ink-2">{t("dk.sw.join.steps")}</h3>
            <ol className="flex flex-col gap-1.5 text-sm">
              {info.steps.map((step, index) => (
                <li key={step} className="flex items-baseline gap-2">
                  <span className="num text-xs font-semibold text-ink-2">{index + 1}.</span>
                  <span className="min-w-0">{step}</span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}
        {info.reveal_command ? (
          <section className="flex flex-col gap-1.5">
            <h3 className="flex items-center gap-1.5 text-sm font-medium text-ink-2">
              <Terminal size={14} aria-hidden="true" />
              {t("dk.sw.join.cliCommand")}
            </h3>
            <CopyCommand command={info.reveal_command} label={t("dk.sw.join.cliCommand")} />
            <p className="text-xs text-ink-2">{t("dk.sw.join.noTokenNote")}</p>
          </section>
        ) : null}
        <div className="mt-auto flex justify-end border-t border-rule pt-3">
          <Button type="button" variant="outline" onClick={() => onRotate(info.role)}>
            <RotateCw size={16} aria-hidden="true" />
            {t("dk.sw.join.rotate")}
          </Button>
        </div>
      </div>
    </Panel>
  );
}

export function JoinPage() {
  const { t } = useI18n();
  const { session } = useApp();
  const enabled = session?.dockerEnabled ?? false;
  const [reading, setReading] = useState<ReadState>({ state: "loading" });
  const [turn, setTurn] = useState(0);
  const [rotating, setRotating] = useState<DockerNodeRole>();
  const [installAsk, setInstallAsk] = useState<OperationAsk>();

  useEffect(() => {
    if (!enabled) {
      setReading({ state: "off" });
      return;
    }
    let stale = false;
    setReading({ state: "loading" });
    Promise.all([api.dockerSwarmJoin("worker"), api.dockerSwarmJoin("manager")]).then(
      ([worker, manager]) => {
        if (stale) return;
        if (!worker.available) {
          setReading({
            state: "swarm_unavailable",
            swarmState: worker.swarm_state,
            reason: worker.reason,
            managers: worker.managers,
          });
          return;
        }
        setReading({ state: "ready", worker, manager });
      },
      (error: unknown) => {
        if (stale) return;
        const code = error instanceof ApiError ? error.code : "";
        setReading(
          code === "docker_disabled"
            ? { state: "off" }
            : code === "docker_unavailable"
              ? { state: "missing" }
              : { state: "error", message: error instanceof ApiError ? error.message : undefined },
        );
      },
    );
    return () => {
      stale = true;
    };
  }, [enabled, turn]);

  return (
    <>
      <PageHeader
        title={t("dk.sw.join.title")}
        description={t("dk.sw.join.sub")}
        icon={UserPlus}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href="/docker/nodes">
                <ArrowLeft size={16} aria-hidden="true" />
                {t("dk.detail.back")}
              </Link>
            </Button>
            {enabled && reading.state !== "off" && reading.state !== "missing" ? (
              <Button type="button" onClick={() => setTurn((v) => v + 1)}>
                <RefreshCw size={16} aria-hidden="true" />
                <ActionText>{t("mod.reload")}</ActionText>
              </Button>
            ) : null}
          </div>
        }
      />

      {!enabled || reading.state === "off" ? (
        <EmptyNote
          className="max-w-none"
          icon={Lock}
          title={t("dk.off")}
          body={t("module.dockerOffHint")}
          action={
            <Link href="/settings#acessos" data-hit className={buttonVariants({ className: "no-underline" })}>
              <Settings size={16} aria-hidden="true" />
              {t("module.openSettings")}
            </Link>
          }
        />
      ) : reading.state === "missing" ? (
        <EmptyNote
          className="max-w-none"
          icon={Unplug}
          title={t("dk.missing")}
          body={t("dk.missingBody")}
          action={
            <Button
              variant="primary"
              onClick={() => setInstallAsk({ title: t("inv.op.install", { ids: "docker" }), request: { command: ["install"], args: ["docker"] } })}
            >
              <Download size={16} aria-hidden="true" />
              {t("btn.install")}
            </Button>
          }
        />
      ) : reading.state === "swarm_unavailable" ? (
        <SwarmUnavailablePanel swarmState={reading.swarmState} reason={reading.reason} managers={reading.managers} />
      ) : reading.state === "loading" ? (
        <div role="status" aria-busy="true" className="grid grid-cols-1 gap-gutter xl:grid-cols-2">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : reading.state === "error" ? (
        <ErrorNote message={t("dk.error")} hint={reading.message} retryLabel={t("app.retry")} onRetry={() => setTurn((v) => v + 1)} className="py-4" />
      ) : (
        <div data-layout="fluid" className="grid grid-cols-1 gap-gutter xl:grid-cols-2">
          <JoinRoleCard info={reading.worker} onRotate={setRotating} order={1} />
          <JoinRoleCard info={reading.manager} onRotate={setRotating} order={2} />
        </div>
      )}

      {rotating ? (
        <SwarmOperationDialog
          title={t("dk.sw.join.rotateTitle", { role: rotating })}
          warning={t("dk.sw.join.rotateWarn", { role: rotating })}
          request={{ command: ["docker", "swarm", "rotate"], args: [rotating], options: {} }}
          alert
          onClose={(changed) => {
            setRotating(undefined);
            if (changed) setTurn((v) => v + 1);
          }}
        />
      ) : null}

      {installAsk ? (
        <OperationDialog
          ask={installAsk}
          onClose={(changed) => {
            setInstallAsk(undefined);
            if (changed) setTurn((v) => v + 1);
          }}
        />
      ) : null}
    </>
  );
}
