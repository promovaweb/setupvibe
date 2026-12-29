/**
 * Server stack selection screen (`/docker/stacks/sources` and
 * `/docker/stacks/:name/source/select`, spec 0089, T024–T026; spec 0111).
 *
 * Lists running Swarm stacks and managed stacks in a full-width `DataGrid`
 * with ID, services, replicas, status and the Manage `Switch`. Turning Manage
 * on (or clicking Edit on a managed stack) opens the inline candidate picker
 * with ranked radio candidates and an "Other path" field. A sticky footer bar
 * summarizes pending adoptions/releases and opens the plan dialog that runs
 * `adopt stack` and `release stack` operations sequentially with per-row
 * progress. Managed stacks also expose an independent "Stop managing" action.
 */
import { useEffect, useId, useMemo, useState } from "react";
import {
  ArrowLeft,
  Boxes,
  CheckCircle2,
  CircleX,
  FileSearch,
  FolderSearch,
  Loader2,
  Lock,
  Pencil,
  RefreshCw,
  Save,
  Settings,
  TriangleAlert,
  Unlink,
  Unplug,
} from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { useApp } from "../../app/state.tsx";
import { DataGrid, GridSkeleton, type GridColumn } from "../../components/data/DataGrid.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button, buttonVariants } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { ErrorNote, Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { Switch } from "../../components/ui/switch.tsx";
import { api, ApiError } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { follow, isRunning, plan, run } from "../../lib/operations.ts";
import type {
  DockerStack,
  DockerStackCandidate,
  DockerStackCandidatesResult,
  OperationRequest,
} from "../../lib/types.ts";
import { decodeSegment } from "../../lib/url.ts";
import { stackHref } from "./routes.ts";

export interface StackSourcesPageProps {
  /** Static stacks list for mockup rendering and tests. */
  staticStacks?: DockerStack[];
  /** Static candidates result for mockup rendering and tests. */
  staticCandidates?: DockerStackCandidatesResult;
  /** Static state override for mockup rendering. */
  staticState?: "ready" | "empty" | "swarm_inactive" | "off" | "error";
  /** Optional static error message. */
  staticError?: string;
}

type ReadState =
  | { state: "loading" }
  | { state: "ready"; stacks: DockerStack[]; candidates: DockerStackCandidatesResult }
  | { state: "off" }
  | { state: "missing" }
  | { state: "swarm_inactive" }
  | { state: "error"; message?: string };

interface RowSelection {
  managed: boolean;
  choice: string; // candidate path or "__other__"
  otherPath: string;
  otherError?: string;
  editing: boolean;
}

interface PlanStepItem {
  name: string;
  action: "adopt" | "release";
  file?: string;
  status: "pending" | "running" | "ok" | "fail";
  message?: string;
}

interface SourceRow {
  name: string;
  services: number;
  runningReplicas: number;
  desiredReplicas: number;
  initiallyManaged: boolean;
  currentPath: string | null;
  sourceMissing: boolean;
  candidates: DockerStackCandidate[];
}

function isValidSourcePath(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 1 && (trimmed.startsWith("/") || trimmed.startsWith("~/"));
}

export function StackSourcesPage({
  staticStacks,
  staticCandidates,
  staticState,
  staticError,
}: StackSourcesPageProps = {}) {
  const { t } = useI18n();
  const { session } = useApp();
  const [, navigate] = useLocation();
  const params = useParams<{ name?: string }>();
  const preselect = decodeSegment(params.name);
  const listId = useId();

  const enabled = session?.dockerEnabled ?? false;
  const isStatic = staticState !== undefined || staticStacks !== undefined;

  const [reading, setReading] = useState<ReadState>(() => {
    if (staticState === "off") return { state: "off" };
    if (staticState === "swarm_inactive") return { state: "swarm_inactive" };
    if (staticState === "error") return { state: "error", message: staticError };
    if (staticState === "empty") {
      return {
        state: "ready",
        stacks: [],
        candidates: { stacks: [], partial: false, scannedFiles: 0, searchPaths: [] },
      };
    }
    if (staticStacks) {
      return {
        state: "ready",
        stacks: staticStacks,
        candidates: staticCandidates ?? { stacks: [], partial: false, scannedFiles: 0, searchPaths: [] },
      };
    }
    return { state: "loading" };
  });

  const [turn, setTurn] = useState(0);
  const [selections, setSelections] = useState<Record<string, RowSelection>>({});
  const [releaseAsk, setReleaseAsk] = useState<OperationAsk>();
  const [planOpen, setPlanOpen] = useState(false);
  const [planSteps, setPlanSteps] = useState<PlanStepItem[]>([]);
  const [planPhase, setPlanPhase] = useState<"review" | "running" | "done">("review");

  const initSelections = (stacks: DockerStack[], candidates: DockerStackCandidatesResult) => {
    const byName = new Map(candidates.stacks.map((c) => [c.name, c]));
    const next: Record<string, RowSelection> = {};
    for (const st of stacks) {
      const candEntry = byName.get(st.name);
      const isManaged = Boolean(st.source && st.origin !== "none");
      const firstCand = candEntry?.candidates[0]?.path ?? "";
      const wantPreselect = preselect === st.name && !isManaged;
      next[st.name] = {
        managed: isManaged || wantPreselect,
        choice: isManaged
          ? (st.source?.path ?? (firstCand || "__other__"))
          : firstCand || "__other__",
        otherPath: isManaged && st.source?.path && !candEntry?.candidates.some((c) => c.path === st.source?.path)
          ? st.source.path
          : "",
        editing: wantPreselect || Boolean(st.source?.missing),
      };
    }
    setSelections(next);
  };

  useEffect(() => {
    if (isStatic) {
      if (reading.state === "ready" && Object.keys(selections).length === 0 && reading.stacks.length > 0) {
        initSelections(reading.stacks, reading.candidates);
      }
      return;
    }
    if (!enabled) {
      setReading({ state: "off" });
      return;
    }
    let stale = false;
    setReading({ state: "loading" });
    Promise.all([api.dockerStacks(), api.dockerStackCandidates()])
      .then(([stacks, candidates]) => {
        if (stale) return;
        setReading({ state: "ready", stacks, candidates });
        initSelections(stacks, candidates);
      })
      .catch((err: unknown) => {
        if (stale) return;
        const code = err instanceof ApiError ? err.code : "";
        const status = err instanceof ApiError ? err.status : 0;
        if (code === "docker_disabled" || status === 403) setReading({ state: "off" });
        else if (code === "docker_unavailable" || status === 503) setReading({ state: "missing" });
        else if (code === "swarm_inactive" || status === 409) setReading({ state: "swarm_inactive" });
        else setReading({ state: "error", message: err instanceof ApiError ? err.message : undefined });
      });
    return () => {
      stale = true;
    };
  }, [enabled, isStatic, turn]);

  const rows = useMemo<SourceRow[]>(() => {
    if (reading.state !== "ready") return [];
    const byName = new Map(reading.candidates.stacks.map((c) => [c.name, c]));
    return reading.stacks.map((st) => ({
      name: st.name,
      services: st.services,
      runningReplicas: st.runningReplicas,
      desiredReplicas: st.desiredReplicas,
      initiallyManaged: Boolean(st.source && st.origin !== "none"),
      currentPath: st.source?.path ?? null,
      sourceMissing: Boolean(st.source?.missing),
      candidates: byName.get(st.name)?.candidates ?? [],
    }));
  }, [reading]);

  const resolvedPathFor = (name: string): string => {
    const sel = selections[name];
    if (!sel) return "";
    return sel.choice === "__other__" ? sel.otherPath.trim() : sel.choice;
  };

  const pendingChanges = useMemo(() => {
    const adoptions: Array<{ name: string; file: string }> = [];
    const releases: Array<{ name: string }> = [];
    const missingPaths: string[] = [];

    for (const row of rows) {
      const sel = selections[row.name];
      if (!sel) continue;
      if (sel.managed && !row.initiallyManaged) {
        const path = resolvedPathFor(row.name);
        if (isValidSourcePath(path)) adoptions.push({ name: row.name, file: path });
        else missingPaths.push(row.name);
      } else if (sel.managed && row.initiallyManaged && sel.editing) {
        const path = resolvedPathFor(row.name);
        if (path && path !== row.currentPath) {
          if (isValidSourcePath(path)) adoptions.push({ name: row.name, file: path });
          else missingPaths.push(row.name);
        }
      } else if (!sel.managed && row.initiallyManaged) {
        releases.push({ name: row.name });
      }
    }
    return { adoptions, releases, missingPaths };
  }, [rows, selections]);

  const updateSelection = (name: string, patch: Partial<RowSelection>) => {
    setSelections((prev) => ({
      ...prev,
      [name]: {
        managed: false,
        choice: "__other__",
        otherPath: "",
        editing: false,
        ...prev[name],
        ...patch,
      },
    }));
  };

  const openSingleRelease = (name: string) => {
    setReleaseAsk({
      title: t("dk.sources.releaseConfirmTitle", { name }),
      warning: t("dk.sources.releaseConfirmBody", { name }),
      request: {
        command: ["docker", "stack", "release"],
        args: [name],
        fixed: ["--yes"],
      },
      done: t("dk.sources.releaseDone", { name }),
    });
  };

  const openPlan = () => {
    const steps: PlanStepItem[] = [
      ...pendingChanges.adoptions.map((a) => ({
        name: a.name,
        action: "adopt" as const,
        file: a.file,
        status: "pending" as const,
      })),
      ...pendingChanges.releases.map((r) => ({
        name: r.name,
        action: "release" as const,
        status: "pending" as const,
      })),
    ];
    if (!steps.length) return;
    setPlanSteps(steps);
    setPlanPhase("review");
    setPlanOpen(true);
  };

  const executePlan = async () => {
    setPlanPhase("running");
    const next = [...planSteps];
    for (let i = 0; i < next.length; i++) {
      const step = next[i]!;
      next[i] = { ...step, status: "running" };
      setPlanSteps([...next]);

      const req: OperationRequest =
        step.action === "adopt"
          ? {
              command: ["docker", "stack", "adopt"],
              args: [step.name],
              options: { file: step.file! },
              fixed: ["--yes"],
            }
          : {
              command: ["docker", "stack", "release"],
              args: [step.name],
              fixed: ["--yes"],
            };

      try {
        const planned = await plan(req);
        if (planned.status !== "planned") {
          next[i] = {
            ...step,
            status: "fail",
            message: planned.result?.error?.message ?? "Plan refused.",
          };
          setPlanSteps([...next]);
          continue;
        }
        let opView = await run(req, planned.id);
        let guard = 0;
        while (isRunning(opView) && guard < 30) {
          await new Promise((resolve) => setTimeout(resolve, 250));
          opView = await follow(opView.id);
          guard++;
        }
        if (opView.status === "succeeded") {
          next[i] = { ...step, status: "ok" };
        } else {
          next[i] = {
            ...step,
            status: "fail",
            message: opView.result?.error?.message ?? `Status: ${opView.status}`,
          };
        }
      } catch (err: unknown) {
        next[i] = {
          ...step,
          status: "fail",
          message: err instanceof ApiError ? err.message : String(err),
        };
      }
      setPlanSteps([...next]);
    }
    setPlanPhase("done");
  };

  const columns = useMemo<GridColumn<SourceRow>[]>(
    () => [
      {
        id: "id",
        header: "ID",
        accessorKey: "name",
        grow: true,
        cell: (c) => (
          <div className="flex flex-col">
            <span className="font-medium text-ink">{c.row.original.name}</span>
            {c.row.original.currentPath ? (
              <span title={c.row.original.currentPath} className="max-w-[36ch] truncate font-mono text-xs text-ink-2">
                {c.row.original.currentPath}
              </span>
            ) : null}
          </div>
        ),
      },
      { id: "services", header: t("dk.c.services"), accessorKey: "services", numeric: true },
      {
        id: "replicas",
        header: t("dk.c.replicas"),
        accessorFn: (r) => `${r.runningReplicas}/${r.desiredReplicas}`,
        numeric: true,
        cell: (c) => <span className="num">{`${c.row.original.runningReplicas}/${c.row.original.desiredReplicas}`}</span>,
      },
      {
        id: "situation",
        header: t("dk.sources.col.situation"),
        accessorFn: (r) => r.name,
        cell: (c) => {
          const row = c.row.original;
          const sel = selections[row.name];
          if (sel && sel.managed && !row.initiallyManaged) {
            return <StatusBadge tone="ok">{t("dk.sources.situation.willAdopt")}</StatusBadge>;
          }
          if (sel && !sel.managed && row.initiallyManaged) {
            return <StatusBadge tone="warn">{t("dk.sources.situation.willRelease")}</StatusBadge>;
          }
          if (sel && sel.managed && row.initiallyManaged && sel.editing && resolvedPathFor(row.name) !== row.currentPath) {
            return <StatusBadge tone="ok">{t("dk.sources.situation.willChange")}</StatusBadge>;
          }
          if (row.sourceMissing) {
            return <StatusBadge tone="error">{t("dk.sources.situation.missing")}</StatusBadge>;
          }
          if (row.initiallyManaged) {
            return <StatusBadge tone="ok">{t("dk.sources.situation.managed")}</StatusBadge>;
          }
          return <StatusBadge tone="off">{t("dk.sources.situation.unmanaged")}</StatusBadge>;
        },
      },
      {
        id: "manage",
        header: t("dk.sources.col.manage"),
        accessorFn: (r) => (selections[r.name]?.managed ? "on" : "off"),
        cell: (c) => {
          const row = c.row.original;
          const sel = selections[row.name];
          const checked = Boolean(sel?.managed);
          return (
            <div onClick={(event) => event.stopPropagation()}>
              <Switch
                size="sm"
                checked={checked}
                aria-label={`${t("dk.sources.col.manage")} ${row.name}`}
                onCheckedChange={(nextChecked) => {
                  const firstCandidate = row.candidates[0]?.path ?? "";
                  updateSelection(row.name, {
                    managed: nextChecked,
                    editing: nextChecked && !row.initiallyManaged,
                    choice: sel?.choice || firstCandidate || "__other__",
                  });
                }}
              />
            </div>
          );
        },
      },
    ],
    [selections, t],
  );

  const expandedRows = rows.filter((row) => {
    const sel = selections[row.name];
    return Boolean(sel && sel.managed && (!row.initiallyManaged || sel.editing));
  });

  const breadcrumb = (
    <nav aria-label={t("top.breadcrumb")} className="text-sm text-ink-2">
      <ol className="flex flex-wrap items-center gap-1.5">
        <li>
          <Link href="/" className="hover:text-ink">
            SetupVibe
          </Link>
        </li>
        <li aria-hidden="true" className="text-muted">
          ›
        </li>
        <li>
          <Link href="/docker" className="hover:text-ink">
            {t("tab.docker")}
          </Link>
        </li>
        <li aria-hidden="true" className="text-muted">
          ›
        </li>
        <li>
          <Link href="/docker/stacks" className="hover:text-ink">
            {t("dk.stacks")}
          </Link>
        </li>
        <li aria-hidden="true" className="text-muted">
          ›
        </li>
        <li aria-current="page" className="font-medium text-ink">
          {t("dk.sources.crumb")}
        </li>
      </ol>
    </nav>
  );

  if (reading.state === "off") {
    return (
      <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
        {breadcrumb}
        <PageHeader title={t("dk.sources.title")} description={t("dk.sources.subtitle")} icon={FolderSearch} />
        <EmptyNote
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
      </div>
    );
  }

  if (reading.state === "missing") {
    return (
      <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
        {breadcrumb}
        <PageHeader title={t("dk.sources.title")} description={t("dk.sources.subtitle")} icon={FolderSearch} />
        <EmptyNote icon={Unplug} title={t("dk.missing")} body={t("dk.missingBody")} />
      </div>
    );
  }

  if (reading.state === "swarm_inactive") {
    return (
      <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
        {breadcrumb}
        <PageHeader title={t("dk.sources.title")} description={t("dk.sources.subtitle")} icon={FolderSearch} />
        <EmptyNote
          icon={Boxes}
          title={t("dk.stack.swarmInactive")}
          body={t("dk.stack.swarmInactiveBody")}
          action={
            <Link href="/docker/stacks" data-hit className={buttonVariants({ className: "no-underline" })}>
              <ArrowLeft size={16} aria-hidden="true" />
              {t("dk.stack.back")}
            </Link>
          }
        />
      </div>
    );
  }

  if (reading.state === "loading") {
    return (
      <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
        {breadcrumb}
        <PageHeader title={t("dk.sources.title")} description={t("dk.sources.subtitle")} icon={FolderSearch} />
        <p role="status" className="flex items-center gap-2 text-sm text-ink-2">
          <Loader2 size={16} aria-hidden="true" className="animate-spin" />
          {t("dk.sources.scanning")}
        </p>
        <GridSkeleton columns={5} />
      </div>
    );
  }

  if (reading.state === "error") {
    return (
      <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
        {breadcrumb}
        <PageHeader title={t("dk.sources.title")} description={t("dk.sources.subtitle")} icon={FolderSearch} />
        <ErrorNote message={t("dk.error")} hint={reading.message} retryLabel={t("app.retry")} onRetry={() => setTurn((v) => v + 1)} />
      </div>
    );
  }

  const totalPending = pendingChanges.adoptions.length + pendingChanges.releases.length;
  const canSave = totalPending > 0 && pendingChanges.missingPaths.length === 0;

  return (
    <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter pb-20">
      {breadcrumb}

      <PageHeader
        title={t("dk.sources.title")}
        description={t("dk.sources.subtitle")}
        icon={FolderSearch}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/docker/stacks" data-hit className={buttonVariants({ className: "no-underline" })}>
              <ArrowLeft size={16} aria-hidden="true" />
              {t("dk.stack.back")}
            </Link>
            <Button type="button" onClick={() => setTurn((v) => v + 1)}>
              <RefreshCw size={16} aria-hidden="true" />
              {t("dk.sources.rescan")}
            </Button>
          </div>
        }
      />

      {reading.candidates.partial ? (
        <div role="note" className="flex items-start gap-2 rounded-lg border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn">
          <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>{t("dk.sources.partialWarning", { scanned: reading.candidates.scannedFiles })}</span>
        </div>
      ) : null}

      {!rows.length ? (
        <EmptyNote
          icon={Boxes}
          title={t("dk.sources.empty")}
          body={t("dk.why.stacks")}
          action={
            <Link href="/docker/stacks" data-hit className={buttonVariants({ className: "no-underline" })}>
              <ArrowLeft size={16} aria-hidden="true" />
              {t("dk.stack.back")}
            </Link>
          }
        />
      ) : (
        <>
          <Panel aria-labelledby={listId} style={enter(1)} className="enter-rise flex min-w-0 flex-col">
            <PanelHeader id={listId} title={t("dk.stacks")} icon={Boxes} />
            <DataGrid
              flush
              label={t("dk.sources.title")}
              columns={columns}
              rows={rows}
              rowId={(row) => row.name}
              href={(row) => stackHref(row.name)}
              link="id"
              actionsLabel={t("mod.actions")}
              actions={(row) =>
                row.initiallyManaged ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      onClick={() =>
                        updateSelection(row.name, {
                          managed: true,
                          editing: !selections[row.name]?.editing,
                        })
                      }
                    >
                      <Pencil size={14} aria-hidden="true" />
                      {t("dk.sources.changeFile")}
                    </Button>
                    <Button type="button" variant="danger" onClick={() => openSingleRelease(row.name)}>
                      <Unlink size={14} aria-hidden="true" />
                      {t("dk.sources.releaseAction")}
                    </Button>
                  </div>
                ) : null
              }
            />
          </Panel>

          {expandedRows.map((row) => {
            const sel = selections[row.name]!;
            const groupName = `candidate-${row.name}`;
            return (
              <Panel key={row.name} style={enter(2)} className="enter-rise flex min-w-0 flex-col gap-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-2">
                  <div className="flex items-center gap-2">
                    <FileSearch size={16} aria-hidden="true" className="text-ink-2" />
                    <h2 className="text-base font-semibold text-ink">
                      {row.name} · {t("dk.sources.candidatesTitle")}
                    </h2>
                  </div>
                  {!isValidSourcePath(resolvedPathFor(row.name)) ? (
                    <span className="text-xs font-medium text-warn">{t("dk.sources.needPath")}</span>
                  ) : null}
                </div>

                {row.candidates.length ? (
                  <div role="radiogroup" aria-label={`${t("dk.sources.candidatesTitle")} ${row.name}`} className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {row.candidates.map((cand) => {
                      const checked = sel.choice === cand.path;
                      return (
                        <label
                          key={cand.path}
                          className={`flex cursor-pointer flex-col gap-1.5 rounded-lg border p-3 transition-colors ${
                            checked ? "border-accent bg-paper-2" : "border-rule bg-paper hover:border-ink-2"
                          }`}
                        >
                          <div className="flex items-start gap-2">
                            <input
                              type="radio"
                              name={groupName}
                              value={cand.path}
                              checked={checked}
                              onChange={() =>
                                updateSelection(row.name, { choice: cand.path, otherError: undefined })
                              }
                              className="mt-1 shrink-0"
                            />
                            <div className="flex min-w-0 flex-1 flex-col gap-1">
                              <span title={cand.path} className="break-all font-mono text-sm font-medium text-ink">
                                {cand.path}
                              </span>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-ink-2">
                                <StatusBadge tone="ok">{t("dk.sources.score", { score: cand.score })}</StatusBadge>
                                <span>{t("dk.sources.imageMatches", { count: cand.imageMatches })}</span>
                              </div>
                              {cand.common.length ? (
                                <p className="text-xs text-ink-2">
                                  {t("dk.sources.common", { list: cand.common.join(", ") })}
                                </p>
                              ) : null}
                              {cand.missing.length ? (
                                <p className="text-xs text-warn">
                                  {t("dk.sources.missingServices", { list: cand.missing.join(", ") })}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-ink-2">{t("dk.sources.noCandidates")}</p>
                )}

                <div className="flex flex-col gap-2 rounded-lg border border-rule bg-paper-2 p-3">
                  <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-ink">
                    <input
                      type="radio"
                      name={groupName}
                      value="__other__"
                      checked={sel.choice === "__other__"}
                      onChange={() => updateSelection(row.name, { choice: "__other__" })}
                    />
                    {t("dk.sources.otherPath")}
                  </label>
                  <Field
                    label={`${t("dk.sources.otherPath")} (${row.name})`}
                    help={t("dk.sources.otherPathHelp")}
                    error={sel.otherError}
                  >
                    {(props) => (
                      <Input
                        {...props}
                        value={sel.otherPath}
                        placeholder={t("dk.sources.otherPathPlaceholder")}
                        onFocus={() => updateSelection(row.name, { choice: "__other__" })}
                        onChange={(event) =>
                          updateSelection(row.name, {
                            choice: "__other__",
                            otherPath: event.target.value,
                            otherError: undefined,
                          })
                        }
                        onBlur={() => {
                          if (sel.choice === "__other__" && sel.otherPath.trim() && !isValidSourcePath(sel.otherPath)) {
                            updateSelection(row.name, { otherError: t("dk.sources.otherPathInvalid") });
                          }
                        }}
                      />
                    )}
                  </Field>
                </div>
              </Panel>
            );
          })}

          <div
            data-testid="sources-save-bar"
            className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rule bg-paper px-4 py-3 shadow-sm"
          >
            <p className="text-sm text-ink-2">
              {totalPending > 0
                ? t("dk.sources.pendingSummary", {
                    adopt: pendingChanges.adoptions.length,
                    release: pendingChanges.releases.length,
                  })
                : t("dk.sources.noChanges")}
            </p>
            <Button type="button" variant="primary" disabled={!canSave} onClick={openPlan}>
              <Save size={16} aria-hidden="true" />
              {t("dk.sources.saveSelection")}
            </Button>
          </div>
        </>
      )}

      {planOpen ? (
        <Dialog
          title={t("dk.sources.planTitle")}
          onClose={() => {
            if (planPhase !== "running") setPlanOpen(false);
          }}
          footer={
            planPhase === "review" ? (
              <>
                <Button type="button" onClick={() => setPlanOpen(false)}>
                  {t("dk.sources.planCancel")}
                </Button>
                <Button type="button" variant="primary" onClick={() => void executePlan()}>
                  {t("dk.sources.planConfirm")}
                </Button>
              </>
            ) : planPhase === "done" ? (
              <Button
                type="button"
                variant="primary"
                onClick={() => {
                  setPlanOpen(false);
                  const allOk = planSteps.every((s) => s.status === "ok");
                  if (allOk) navigate("/docker/stacks");
                  else setTurn((v) => v + 1);
                }}
              >
                {t("dk.sources.planClose")}
              </Button>
            ) : (
              <span className="flex items-center gap-2 text-sm text-ink-2">
                <Loader2 size={15} aria-hidden="true" className="animate-spin" />
                {t("dk.sources.planRunning")}
              </span>
            )
          }
        >
          <ul className="flex flex-col gap-2 text-sm">
            {planSteps.map((step) => (
              <li key={`${step.action}-${step.name}`} className="flex items-start justify-between gap-3 rounded-md border border-rule px-3 py-2">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-medium text-ink">
                    {t(step.action === "adopt" ? "dk.sources.planAdopt" : "dk.sources.planRelease", { name: step.name })}
                  </span>
                  {step.file ? (
                    <span className="break-all font-mono text-xs text-ink-2">{step.file}</span>
                  ) : null}
                  {step.message ? <span className="text-xs text-error">{step.message}</span> : null}
                </div>
                <span className="shrink-0">
                  {step.status === "running" ? (
                    <Loader2 size={16} aria-hidden="true" className="animate-spin text-accent" />
                  ) : step.status === "ok" ? (
                    <CheckCircle2 size={16} aria-hidden="true" className="text-ok" />
                  ) : step.status === "fail" ? (
                    <CircleX size={16} aria-hidden="true" className="text-error" />
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </Dialog>
      ) : null}

      {releaseAsk ? (
        <OperationDialog
          ask={releaseAsk}
          onClose={(changed) => {
            setReleaseAsk(undefined);
            if (changed) setTurn((v) => v + 1);
          }}
        />
      ) : null}
    </div>
  );
}
