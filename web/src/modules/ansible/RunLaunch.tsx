/**
 * What starts a run of Ansible (spec 0110, T036): the plan, the confirmation
 * and, once it started, the way to its page. The id of the history is not in
 * the events of the operation, so the list tells which run is new; one that
 * ends at once brings it in its result.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { KeySquare, TriangleAlert } from "lucide-react";
import { Link, useLocation } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { useOperation } from "../../components/operation/useOperation.ts";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { OperationRequest } from "../../lib/types.ts";
import { resultData, secretOption, type AnsibleCalls, type AnsibleData, type Target } from "./ansible.ts";
import { AnsibleOperationView } from "./AnsibleOperation.tsx";
import { Section } from "./parts.tsx";
import { runHref, tabHref } from "./routes.ts";
import { newRun, type Expected } from "./runs.ts";

const LOOK_MS = 500;
/** Enough to see a run that has just started: the newest come first. */
const LOOK_LIMIT = "20";

/** The machines of a playbook or of a plan, always by name (Ansible changes the order at each read), in a box that scrolls when they are many. */
export function HostNames({ hosts }: { hosts: readonly string[] }) {
  const { t } = useI18n();
  return (
    <ul aria-label={t("ans.p.reached")} tabIndex={hosts.length > 24 ? 0 : undefined} className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
      {[...hosts].sort((a, b) => a.localeCompare(b)).map((host) => (
        <li key={host} className="rounded-sm border border-rule bg-well px-1.5 py-0.5 font-mono text-code">
          {host}
        </li>
      ))}
    </ul>
  );
}

/** The part of the plan of the service this page shows. */
interface Planned {
  environment?: string;
  hosts?: string[];
  tasks?: unknown[];
  selectedTags?: string[];
  skipTags?: string[];
  vars?: Record<string, string>;
  limit?: string | null;
  startAt?: string | null;
  module?: string;
  args?: string | null;
  warnings?: string[];
  checkModeDisabled?: unknown[];
  playbookChanged?: boolean;
  droppedHosts?: string[];
}
const nameOf = (task: unknown) => (typeof task === "string" ? task : String((task as { name?: string; task?: string } | null)?.name ?? (task as { task?: string } | null)?.task ?? ""));
const code = (value: string | null | undefined) => (value ? <span className="font-mono text-code wrap-anywhere">{value}</span> : null);

/** What is about to happen: how many machines, which ones and with what. */
export function RunPlan({ data }: { data: AnsibleData | undefined }) {
  const { t } = useI18n();
  const plan = (data?.plan ?? {}) as Planned;
  const hosts = plan.hosts ?? [];
  const vars = Object.entries(plan.vars ?? {}).map(([name, value]) => `${name}=${value}`);
  // The two the service writes about a repeated run are said below, in the language of the page.
  const said = (plan.warnings ?? []).filter((warning) => !(plan.playbookChanged && /changed since execution/.test(warning)) && !(plan.droppedHosts?.length && /^Left out because/.test(warning)) && !(plan.checkModeDisabled?.length && /^Tasks with check_mode disabled/.test(warning)));
  const notes = [
    ...(plan.checkModeDisabled?.length ? [t("ans.r.checkModeOff", { names: plan.checkModeDisabled.map(nameOf).filter(Boolean).join(", ") })] : []),
    ...(plan.playbookChanged ? [t("ans.r.fileChanged")] : []),
    ...(plan.droppedHosts?.length ? [t("ans.r.dropped", { names: plan.droppedHosts.join(", ") })] : []),
    ...said,
  ];
  return (
    <>
      <div className="flex flex-col gap-2">
        <p className="text-base font-semibold">{hosts.length === 1 ? t("ans.r.reachOne") : t("ans.r.reach", { n: hosts.length })}</p>
        <HostNames hosts={hosts} />
      </div>
      {notes.length ? (
        <Alert variant="warning" role="note" aria-label={t("ans.w.notes")}>
          <TriangleAlert aria-hidden="true" />
          <AlertDescription className="flex flex-col gap-1">
            {notes.map((note) => (
              <p key={note}>{note}</p>
            ))}
          </AlertDescription>
        </Alert>
      ) : null}
      <Facts
        columns
        rows={[
          [t("ans.r.in"), code(plan.environment)],
          ...(plan.module ? ([[t("ans.r.module"), code(plan.module)], [t("ans.r.args"), code(plan.args)]] as const) : []),
          ...(plan.tasks ? ([[t("ans.r.planTasks"), <span className="num">{plan.tasks.length}</span>]] as const) : []),
          ...(plan.limit ? ([[t("ans.r.limit"), code(plan.limit)]] as const) : []),
          ...(plan.selectedTags?.length ? ([[t("ans.r.tags"), code(plan.selectedTags.join(", "))]] as const) : []),
          ...(plan.skipTags?.length ? ([[t("ans.r.skipTags"), code(plan.skipTags.join(", "))]] as const) : []),
          ...(vars.length ? ([[t("ans.r.vars"), code(vars.join(", "))]] as const) : []),
          ...(plan.startAt ? ([[t("ans.r.startAt"), plan.startAt]] as const) : []),
        ]}
      />
    </>
  );
}

interface RunLaunchProps {
  title: string;
  request: OperationRequest;
  expected: Expected;
  calls: AnsibleCalls;
  confirmLabel?: string;
  /** Back to the form; `field` is the one the service refused because of a secret. */
  onBack?(field?: "var" | "args"): void;
  onClose(): void;
}

export function RunLaunch({ title, request, expected, calls, confirmLabel, onBack, onClose }: RunLaunchProps) {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const op = useOperation(request);
  const known = useRef<ReadonlySet<string>>(new Set());
  const [started, setStarted] = useState(false);
  const { target } = expected;
  const list = () => calls.read(target.project, "runs", { limit: LOOK_LIMIT }).then(({ runs }) => runs);
  const open = (id: string) => navigate(runHref(target, id));

  const confirm = () => {
    if (started) return;
    setStarted(true);
    // Which runs were there before: without them, only the end of the operation tells the new one.
    void list().then(
      (runs) => {
        known.current = new Set(runs.map((run) => run.id));
        op.confirm();
      },
      () => op.confirm(),
    );
  };

  const running = op.phase === "running";
  useEffect(() => {
    if (!running) return;
    let left = false;
    let timer: ReturnType<typeof setTimeout>;
    const look = async () => {
      const run = await list().then((runs) => newRun(runs, known.current, expected), () => undefined);
      if (left) return;
      if (run) open(run.id);
      else timer = setTimeout(look, LOOK_MS);
    };
    void look();
    return () => {
      left = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const id = op.phase === "done" ? resultData(op.view)?.id : undefined;
  useEffect(() => {
    if (typeof id === "string") open(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  // A refused confirmation gives the button back.
  useEffect(() => {
    if (op.phase === "planning") setStarted(false);
  }, [op.phase]);

  const refused = secretOption(op.error);
  const explain = (): { title: string; help: ReactNode } | undefined =>
    refused && {
      title: t("ans.r.secretRefused"),
      help: (
        <>
          <p className="text-sm">{t("ans.r.secretHelp")}</p>
          <Button asChild className="w-fit">
            <Link href={tabHref(target, "secrets")}>
              <KeySquare size={16} aria-hidden="true" />
              {t("ans.r.openSecrets")}
            </Link>
          </Button>
        </>
      ),
    };
  // Until its page opens, a run that started is still starting here.
  const shown = typeof id === "string" || (started && op.phase === "plan") ? { ...op, phase: "starting" as const, confirm } : { ...op, confirm };
  return (
    <AnsibleOperationView
      ask={{ title, request, ownNotes: true, confirmLabel, body: (data) => <RunPlan data={data} />, done: t("ans.r.started"), explain }}
      op={shown}
      onAgain={op.retry}
      onBack={onBack && (() => onBack(refused))}
      onClose={onClose}
    />
  );
}
