/**
 * One playbook as a full page
 * (`/ansible/:project/:environment/playbooks/:file`, spec 0110, T036): what it
 * does in order, on which machines, and the three actions from the safest to
 * the one that changes the machines.
 */
import { useState } from "react";
import { ArrowLeft, FlaskConical, ListOrdered, Play, SpellCheck, Tag, TriangleAlert } from "lucide-react";
import { Link, useRoute } from "wouter";
import { ActionText, enter, PageHeader } from "../../components/shell/PageHeader.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { AnsiblePlaybookData } from "../../lib/types.ts";
import { decodeSegment } from "../../lib/url.ts";
import { DetailSkeleton } from "../proxmox/DetailSkeleton.tsx";
import { Meta } from "../proxmox/Meta.tsx";
import { CALLS, installOf, type AnsibleCalls, type Target } from "./ansible.ts";
import { ReadFailure, useRead } from "./parts.tsx";
import { Missing, PlaceBody, usePlace } from "./place.tsx";
import { LastRun } from "./PlaybooksTab.tsx";
import { PLAYBOOK_ROUTE, tabHref } from "./routes.ts";
import { RunDialog, type RunMode } from "./RunDialog.tsx";
import { HostNames } from "./RunLaunch.tsx";
import { SyntaxDialog } from "./SyntaxDialog.tsx";

export function PlaybookPage({ calls = CALLS }: { calls?: AnsibleCalls }) {
  const { t } = useI18n();
  const [, params] = useRoute<{ project: string; environment: string; file: string }>(PLAYBOOK_ROUTE);
  const target: Target = { project: decodeSegment(params?.project), environment: decodeSegment(params?.environment) };
  const { project, environment } = target;
  const file = decodeSegment(params?.file);
  const [asked, setAsked] = useState<RunMode | "syntax">();
  const place = usePlace(calls, project);
  const playbook = useRead(() => calls.read(project, "playbook", { file, env: environment }), [project, environment, file]);
  const history = useRead(() => calls.read(project, "runs", { limit: "200" }), [project]);
  const last = history.data?.runs.find((run) => run.kind !== "adhoc" && run.environment === environment && run.target === file);
  const list = tabHref(target, "playbooks");
  const missing = playbook.failed && playbook.refusal?.code === "not_found";
  // A file with an error still has its syntax to check, which tells the line.
  const checkable = playbook.data || (playbook.failed && !missing && !installOf(playbook.refusal));

  return (
    <>
      <PageHeader
        title={file}
        icon={conceptIcon("checklist")}
        meta={
          <div className="flex flex-col gap-1.5 text-sm text-ink-2">
            <Meta items={[project, environment]} />
            {history.data ? (
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>{t("ans.p.last")}</span>
                <LastRun run={last} />
              </span>
            ) : null}
          </div>
        }
        actions={
          <>
            <Button asChild className="pointer-coarse:min-h-11 pointer-coarse:min-w-11">
              <Link href={list}>
                <ArrowLeft size={16} aria-hidden="true" />
                <ActionText>{t("ans.dt.back")}</ActionText>
              </Link>
            </Button>
            {checkable ? (
              <Button onClick={() => setAsked("syntax")}>
                <SpellCheck size={16} aria-hidden="true" />
                <ActionText>{t("ans.p.syntax")}</ActionText>
              </Button>
            ) : null}
            {playbook.data ? (
              <>
                <Button onClick={() => setAsked("simulate")}>
                  <FlaskConical size={16} aria-hidden="true" />
                  {t("ans.p.simulate")}
                </Button>
                <Button variant="primary" onClick={() => setAsked("run")}>
                  <Play size={16} aria-hidden="true" />
                  {t("ans.p.run")}
                </Button>
              </>
            ) : null}
          </>
        }
      />
      <PlaceBody target={target} place={place}>
        {playbook.data ? (
          <PlaybookBody data={playbook.data} />
        ) : missing ? (
          <Missing title={t("ans.p.notFound")} body={t("ans.p.notFoundBody", { file, name: project })} href={list} action={t("ans.p.back")} />
        ) : playbook.failed ? (
          <ReadFailure refusal={playbook.refusal} message={t("ans.p.oneError")} onRetry={playbook.reload} />
        ) : (
          <DetailSkeleton />
        )}
      </PlaceBody>
      {asked === "syntax" ? <SyntaxDialog target={target} file={file} onClose={() => setAsked(undefined)} /> : null}
      {asked === "run" || asked === "simulate" ? <RunDialog mode={asked} target={target} file={file} calls={calls} onClose={() => setAsked(undefined)} /> : null}
    </>
  );
}

function PlaybookBody({ data }: { data: AnsiblePlaybookData }) {
  const { t } = useI18n();
  const plays = new Set(data.tasks.map((task) => task.play)).size;
  return (
    <>
      {data.warnings.length ? (
        <Alert variant="warning" role="note" aria-label={t("ans.p.warnings")}>
          <TriangleAlert aria-hidden="true" />
          <AlertDescription className="flex flex-col gap-1">
            {data.warnings.map((warning) => (
              <p key={warning} className="font-mono text-xs wrap-anywhere">
                {warning}
              </p>
            ))}
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="grid items-start gap-gutter lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel aria-labelledby="sv-ans-tasks" style={enter(1)} className="enter-rise h-auto min-w-0">
          <PanelHeader id="sv-ans-tasks" title={t("ans.p.tasks")} icon={ListOrdered} />
          {data.tasks.length ? (
            <ol aria-label={t("ans.p.tasksInOrder")} className="flex flex-col px-4 pt-2 pb-3">
              {data.tasks.map((task, index) => (
                <li key={index} className="flex min-w-0 items-baseline gap-3 border-b border-rule py-2.5 last:border-b-0">
                  <span className="num w-6 shrink-0 text-right text-sm text-ink-2">{index + 1}</span>
                  <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                    <span className="min-w-0 wrap-anywhere">{task.name}</span>
                    <Meta className="text-sm text-ink-2" items={[plays > 1 && task.play, ...task.tags.map((tag) => <span className="font-mono text-xs">{tag}</span>)]} />
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="p-4 text-sm text-ink-2">{t("ans.p.noTasks")}</p>
          )}
        </Panel>
        <div className="flex min-w-0 flex-col gap-gutter">
          <Panel aria-labelledby="sv-ans-reach" style={enter(2)} className="enter-rise h-auto">
            <PanelHeader id="sv-ans-reach" title={t("ans.p.hosts")} icon={conceptIcon("host")}>
              <span className="num text-sm text-ink-2">{data.hosts.length}</span>
            </PanelHeader>
            <div className="p-4">{data.hosts.length ? <HostNames hosts={data.hosts} /> : <p className="text-sm text-ink-2">{t("ans.p.noHosts", { env: data.environment })}</p>}</div>
          </Panel>
          {data.tags.length ? (
            <Panel aria-labelledby="sv-ans-tags" style={enter(3)} className="enter-rise h-auto">
              <PanelHeader id="sv-ans-tags" title={t("ans.p.tags")} icon={Tag} />
              <div className="flex flex-col gap-2 p-4">
                <Meta className="font-mono text-code" items={data.tags} />
                <p className="text-sm text-ink-2">{t("ans.p.tagsHelp")}</p>
              </div>
            </Panel>
          ) : null}
        </div>
      </div>
    </>
  );
}
