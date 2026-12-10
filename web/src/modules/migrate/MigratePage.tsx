/**
 * Migration of the web (spec 0048): the move from SetupVibe 1 to
 * SetupVibe 2, the same screen of the TUI.
 *
 * The anatomy of spec 0046: the header with the action, one summary band
 * (the target edition, the files, the lines kept, the duplicates) and one
 * main content in three panels: Found (the traces and the editions), What
 * changes (the backup, the `.local` files with the lines that move, masked,
 * and the SetupVibe 1 duplicates, each with a Switch that adds it to
 * `--remove-legacy`) and Plan (the steps the choice makes, with the note
 * that the exact plan of `migrate --dry-run` opens in the dialog).
 *
 * "Migrate" runs the registered `migrate` command through the operation
 * dialog, with sudo when the plan asks for it; no other path changes the
 * machine. When the dialog closes after a run, the page and the sidebar
 * read the migration again: the item leaves and the page shows the result
 * with the way to Logs. Without a migration to do (no SetupVibe 1, already
 * migrated, or an edition without `migrate`), the page says "Nothing to
 * migrate", the reason, and leads back to the Dashboard.
 *
 * Keys, as in the TUI: `m` opens the dialog and `u` reads again.
 */
import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, ArrowRightLeft, CircleCheck, CircleX, FileCode2, RefreshCw, ScrollText, ShieldCheck } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { SummaryStrip } from "../../components/data/SummaryStrip.tsx";
import { RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { migrationChanged, useMigration } from "../../lib/migration.ts";
import { isTextTarget } from "../../lib/shortcuts.ts";
import type { MigrationStatus } from "../../lib/types.ts";

type Outcome = "done" | "failed";

/** A path or a line as the terminal shows it. */
function Code({ children }: { children: string }) {
  return <code className="rounded-sm bg-well px-1 py-0.5 font-mono text-sm break-all">{children}</code>;
}

/** The steps the current choice makes, in the order of the command. */
function planOf(status: MigrationStatus, remove: readonly string[], t: (key: string, values?: Record<string, string | number>) => string): string[] {
  const steps = status.files.map((file) =>
    file.action === "convert" ? t("migp.step.convert", { path: file.path, local: file.local ?? "" }) : file.action === "shortcut" ? t("migp.step.shortcut") : t("migp.step.block", { path: file.path }),
  );
  for (const dup of status.duplicates) if (remove.includes(dup.id)) steps.push(t("migp.step.remove", { path: dup.path }));
  steps.push(t("migp.step.record"));
  return steps;
}

/** No migration to do: the reason and the way back. */
function NothingToMigrate({ status }: { status: MigrationStatus }) {
  const { t } = useI18n();
  const reason = t(`mig.reason.${status.reason}`, { at: (status.migrated?.at ?? "").slice(0, 16).replace("T", " "), edition: status.edition });
  return (
    <Panel style={enter(1)} className="enter-rise h-auto">
      <div className="flex flex-col items-start gap-3 p-6">
        <CircleCheck size={22} aria-hidden="true" className="text-ok" />
        <h2 className="text-lg font-semibold">{t("mig.nothing")}</h2>
        <p className="measure text-ink-2">{reason}</p>
        <Link href="/" className="inline-flex items-center gap-1.5 rounded-sm font-medium text-accent underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
          <ArrowLeft size={16} aria-hidden="true" />
          {t("migp.back")}
        </Link>
      </div>
    </Panel>
  );
}

/** The end of a run: the word, the line and the way to Logs. */
function Result({ outcome }: { outcome: Outcome }) {
  const { t } = useI18n();
  const ok = outcome === "done";
  const Icon = ok ? CircleCheck : CircleX;
  return (
    <Panel style={enter(1)} className={`enter-rise h-auto ${ok ? "result-pop" : "result-shake"}`}>
      <div role="status" className="flex flex-col items-start gap-3 p-6">
        <Icon size={22} aria-hidden="true" className={ok ? "text-ok" : "text-error"} />
        <h2 className="text-lg font-semibold">{t(ok ? "migp.doneTitle" : "migp.failedTitle")}</h2>
        <p className="measure text-ink-2">{t(ok ? "migp.doneText" : "migp.failedText")}</p>
        <Link href="/logs" className="inline-flex items-center gap-1.5 rounded-sm font-medium text-accent underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
          <ScrollText size={16} aria-hidden="true" />
          {t("migp.toLogs")}
        </Link>
      </div>
    </Panel>
  );
}

export function MigratePage() {
  const { t } = useI18n();
  const migration = useMigration();
  const status = migration.data;
  const [remove, setRemove] = useState<string[]>([]);
  const [ask, setAsk] = useState<OperationAsk>();
  const [outcome, setOutcome] = useState<Outcome>();
  const available = !!status?.available;
  const removable = (status?.duplicates ?? []).filter((dup) => dup.removable);
  const chosen = removable.filter((dup) => remove.includes(dup.id)).map((dup) => dup.id);
  // A migration recorded while this page was open (here, in another tab or in a terminal) is a finished migration.
  const seenAvailable = useRef(false);
  useEffect(() => {
    if (status?.available) seenAvailable.current = true;
    else if (status?.reason === "migrated" && seenAvailable.current && !outcome) setOutcome("done");
  }, [status, outcome]);
  const open = () => setAsk({ title: t("migp.dialog"), request: { command: ["migrate"], options: chosen.length ? { "remove-legacy": chosen.join(",") } : {} } });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTextTarget(event.target) || document.querySelector("dialog[open]")) return;
      if (event.key === "m" && available && !outcome) open();
      else if (event.key === "u") migration.reload();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const lines = (status?.moved.zshrc.length ?? 0) + (status?.moved.tmux.length ?? 0);
  const steps = status ? planOf(status, chosen, t) : [];

  return (
    <>
      <PageHeader
        title={t("mig.title")}
        description={t("migp.sub")}
        actions={
          <>
            <Button onClick={migration.reload} busy={migration.loading && !!status}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("migp.reload")}</ActionText>
            </Button>
            {available && !outcome ? (
              <Button variant="primary" onClick={open}>
                <ArrowRightLeft size={16} aria-hidden="true" />
                {t("migp.run")}
              </Button>
            ) : null}
          </>
        }
      />
      <RegionState
        loading={migration.loading && !status}
        failed={migration.failed && !status}
        ready={!!status}
        skeleton={
          <div aria-hidden="true" className="grid gap-gutter xl:grid-cols-12">
            <div data-skeleton-cell="" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4 xl:col-span-12">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-8 w-full" />
            </div>
            {[5, 7].map((span) => (
              <div key={span} data-skeleton-cell="" className={`flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4 xl:col-span-${span}`}>
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-12 w-full" />
              </div>
            ))}
          </div>
        }
        error={t("app.unreachable")}
        onRetry={migration.reload}
      >
        {outcome ? (
          <Result outcome={outcome} />
        ) : status && !available ? (
          <NothingToMigrate status={status} />
        ) : status ? (
          <>
            <SummaryStrip
              label={t("migp.summary")}
              style={enter(1)}
              className="enter-rise"
              figures={[
                { label: t("migp.f.target"), icon: conceptIcon("edition"), value: status.target },
                { label: t("migp.f.files"), icon: conceptIcon("files"), value: status.files.length },
                { label: t("migp.f.lines"), icon: conceptIcon("terminal"), value: lines },
                { label: t("migp.f.duplicates"), icon: conceptIcon("duplicates"), value: removable.length, tone: removable.length ? "warn" : undefined },
              ]}
            />
            {/* One column that never grows past the screen on a phone; twelve from xl. */}
            <div className="grid grid-cols-[minmax(0,1fr)] gap-gutter xl:grid-cols-12">
              <Panel aria-labelledby="sv-mig-found" style={enter(2)} className="enter-rise h-auto min-w-0 xl:col-span-5">
                <PanelHeader id="sv-mig-found" title={t("mig.found")} icon={conceptIcon("found")} />
                <div className="flex flex-col gap-3 p-4">
                  <p className="text-sm text-ink-2">{t("mig.from", { edition: status.v1.edition ?? "?", target: status.target })}</p>
                  <ul className="flex flex-col gap-2">
                    {status.files.map((file) => (
                      <li key={file.id} className="flex items-center gap-2">
                        <FileCode2 size={15} aria-hidden="true" className="shrink-0 text-ink-2" />
                        <Code>{file.path}</Code>
                      </li>
                    ))}
                  </ul>
                  <div className="flex flex-col gap-1 pt-1">
                    <span className="text-sm text-ink-2">{t("migp.terminal")}</span>
                    <CopyCommand command={status.command} label={t("migp.terminal")} />
                  </div>
                </div>
              </Panel>
              <Panel aria-labelledby="sv-mig-changes" style={enter(3)} className="enter-rise h-auto min-w-0 [overflow-wrap:anywhere] xl:col-span-7">
                <PanelHeader id="sv-mig-changes" title={t("mig.changes")} icon={conceptIcon("changes")} />
                <div className="flex flex-col gap-3 p-4">
                  <p className="flex items-start gap-2 text-sm">
                    <ShieldCheck size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-ok" />
                    {t("mig.backup")}
                  </p>
                  {(["zshrc", "tmux"] as const).map((id) => {
                    const file = status.files.find((entry) => entry.id === id);
                    const moved = status.moved[id];
                    if (!file?.local || !moved.length) return null;
                    return (
                      <div key={id} className="flex flex-col gap-1.5">
                        <span className="text-sm text-ink-2">{t("mig.moved", { local: file.local })}</span>
                        <ul className="flex flex-col gap-1">
                          {moved.map((line, index) => (
                            <li key={index}>
                              <Code>{line}</Code>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                  {removable.length ? (
                    <div className="flex flex-col gap-2 border-t border-rule pt-3">
                      <span className="text-sm text-ink-2">{t("migp.f.duplicates")}</span>
                      {removable.map((dup) => {
                        const on = remove.includes(dup.id);
                        return (
                          <SwitchRow
                            key={dup.id}
                            label={`${dup.id} · ${dup.path}`}
                            help={t("migp.dupHelp", { path: dup.path })}
                            stateText={t(on ? "migp.remove" : "migp.keep")}
                            checked={on}
                            onCheckedChange={(next) => setRemove((list) => (next ? [...list, dup.id] : list.filter((id) => id !== dup.id)))}
                          />
                        );
                      })}
                    </div>
                  ) : null}
                  {status.linuxbrew ? <p className="text-sm text-ink-2">{t("mig.linuxbrew")}</p> : null}
                </div>
              </Panel>
              <Panel aria-labelledby="sv-mig-plan" style={enter(4)} className="enter-rise h-auto min-w-0 xl:col-span-12">
                <PanelHeader id="sv-mig-plan" title={t("mig.plan")} icon={conceptIcon("plan")} />
                <div className="flex flex-col gap-3 p-4">
                  <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm">
                    {steps.map((step, index) => (
                      <li key={index} className="row-in">
                        {step}
                      </li>
                    ))}
                  </ol>
                  <p className="measure text-sm text-ink-2">{t("migp.planNote")}</p>
                </div>
              </Panel>
            </div>
          </>
        ) : null}
      </RegionState>
      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed, view) => {
            setAsk(undefined);
            // The page, the sidebar and the next step read the new state.
            migrationChanged();
            if (!changed) return;
            setOutcome(view?.status === "succeeded" ? "done" : "failed");
            setRemove([]);
          }}
        />
      ) : null}
    </>
  );
}
