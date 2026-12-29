/**
 * One run as a full page (`/ansible/:project/:environment/history/:run`, spec
 * 0110, T036): the same address while it goes on and after it ended, so a
 * reload or another tab finds it where it is. The main action changes with
 * the state: cancel, repeat where it failed or run again.
 */
import { useState } from "react";
import { ArrowLeft, CircleStop, FileCode2, Play, RotateCcw, SquareTerminal } from "lucide-react";
import { Link, useRoute } from "wouter";
import { ActionText, PageHeader } from "../../components/shell/PageHeader.tsx";
import { Button } from "../../components/ui/button.tsx";
import { AlertDialog } from "../../components/ui/dialog.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { AnsibleRun } from "../../lib/types.ts";
import { decodeSegment, listState } from "../../lib/url.ts";
import { DetailSkeleton } from "../proxmox/DetailSkeleton.tsx";
import { Meta } from "../proxmox/Meta.tsx";
import { AdhocDialog } from "./AdhocDialog.tsx";
import { CALLS, refusalText, type AnsibleCalls, type Target } from "./ansible.ts";
import { ReadFailure } from "./parts.tsx";
import { Missing } from "./place.tsx";
import { playbookHref, RUN_ROUTE, tabHref } from "./routes.ts";
import { RunBadge } from "./RunBadges.tsx";
import { RetryDialog, RunDialog, valuesOf } from "./RunDialog.tsx";
import { failedHosts, shortId } from "./runs.ts";
import { RunView } from "./RunView.tsx";
import { useCancel, useRun } from "./useRun.ts";

export function RunPage({ calls = CALLS }: { calls?: AnsibleCalls }) {
  const [, params] = useRoute<{ project: string; environment: string; run: string }>(RUN_ROUTE);
  const id = decodeSegment(params?.run);
  // Another run is another page: nothing of the one before stays.
  return <OneRun key={id} id={id} target={{ project: decodeSegment(params?.project), environment: decodeSegment(params?.environment) }} calls={calls} />;
}

type Asked = "cancel" | "retry" | "run" | "adhoc";

function OneRun({ id, target, calls }: { id: string; target: Target; calls: AnsibleCalls }) {
  const { t } = useI18n();
  const [asked, setAsked] = useState<Asked>();
  const followed = useRun(calls, id);
  const cancelling = useCancel(followed);
  const { refusal, events, stale, reload } = followed;
  // An address with the run of another place leads nowhere.
  const run = followed.run?.project === target.project && followed.run.environment === target.environment ? followed.run : undefined;
  const list = tabHref(target, "history");
  const close = () => setAsked(undefined);

  return (
    <>
      <PageHeader
        title={run?.target ?? shortId(id)}
        icon={conceptIcon("runs")}
        meta={
          <div className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
            {run ? <RunBadge run={run} cancelling={cancelling.asked} /> : null}
            <Meta items={[run && t(`ans.kind.${run.kind}`), target.project, target.environment]} />
          </div>
        }
        actions={
          <>
            <Button asChild className="pointer-coarse:min-h-11 pointer-coarse:min-w-11">
              <Link href={list} state={listState()}>
                <ArrowLeft size={16} aria-hidden="true" />
                <ActionText>{t("ans.dt.back")}</ActionText>
              </Link>
            </Button>
            {run && run.kind !== "adhoc" ? (
              <Button asChild className="pointer-coarse:min-h-11 pointer-coarse:min-w-11">
                <Link href={playbookHref(target, run.target)}>
                  <FileCode2 size={16} aria-hidden="true" />
                  <ActionText>{t("ans.l.openPlaybook")}</ActionText>
                </Link>
              </Button>
            ) : null}
            {run ? <MainAction run={run} cancelling={cancelling.asked} onAsk={setAsked} /> : null}
          </>
        }
      />
      {run ? (
        <RunView run={run} events={events} cancelling={cancelling.asked} stale={stale} cancelError={cancelling.error && run.status === "running" ? (cancelling.error.message ? refusalText(cancelling.error, t).title : "") : undefined} />
      ) : followed.run || refusal?.code === "not_found" ? (
        <Missing title={t("ans.l.notFound")} body={t("ans.l.notFoundBody")} href={list} state={listState()} action={t("ans.l.backToHistory")} />
      ) : refusal ? (
        <ReadFailure refusal={refusal} message={t("ans.l.error")} onRetry={reload} />
      ) : (
        <DetailSkeleton />
      )}
      {asked === "cancel" && run?.status === "running" ? (
        <AlertDialog
          title={t("ans.l.cancelTitle")}
          body={t("ans.l.cancelBody")}
          confirmLabel={t("ans.l.cancel")}
          cancelLabel={t("ans.l.keep")}
          destructive
          onConfirm={() => {
            close();
            cancelling.cancel();
          }}
          onCancel={close}
        />
      ) : null}
      {run && run.kind !== "adhoc" && asked === "retry" ? <RetryDialog run={{ ...run, kind: run.kind }} calls={calls} onClose={close} /> : null}
      {run && asked === "run" ? <RunDialog mode="run" target={target} file={run.target} calls={calls} initial={valuesOf(run.options)} onClose={close} /> : null}
      {run && asked === "adhoc" ? <AdhocDialog target={target} calls={calls} initial={{ module: run.target, args: typeof run.options.args === "string" ? run.options.args : "" }} onClose={close} /> : null}
    </>
  );
}

/** The one action that fits how the run is. */
function MainAction({ run, cancelling, onAsk }: { run: AnsibleRun; cancelling: boolean; onAsk(what: Asked): void }) {
  const { t } = useI18n();
  if (run.status === "running") {
    return cancelling ? null : (
      <Button variant="danger" onClick={() => onAsk("cancel")}>
        <CircleStop size={16} aria-hidden="true" />
        {t("ans.l.cancel")}
      </Button>
    );
  }
  if (run.kind === "adhoc") {
    return (
      <Button variant="primary" onClick={() => onAsk("adhoc")}>
        <SquareTerminal size={16} aria-hidden="true" />
        {t("ans.l.anotherAdhoc")}
      </Button>
    );
  }
  if (failedHosts(run.hosts).length) {
    return (
      <Button variant="primary" onClick={() => onAsk("retry")}>
        <RotateCcw size={16} aria-hidden="true" />
        {t("ans.l.retry")}
      </Button>
    );
  }
  return (
    <Button variant="primary" onClick={() => onAsk("run")}>
      <Play size={16} aria-hidden="true" />
      {t(run.kind === "simulate" && run.status === "succeeded" ? "ans.l.forReal" : "ans.l.again")}
    </Button>
  );
}
