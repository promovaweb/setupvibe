/**
 * Plan, confirmation, progress and result of a change in the defined storages
 * (spec 0100). `StorageOperationView` is the dialog at a given state; the two
 * ways to it are `StorageOperation`, a command of the operations with the
 * password going after it by its own route, and `StorageCreation`, which only
 * uses the route of the storages, as a new one may take a password.
 *
 * The password is in a `ref` of the form (`secret`), never in a state, a
 * request or the command shown, and each send takes it out of there.
 */
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { CircleCheck, CircleX, LoaderCircle, Play, TriangleAlert } from "lucide-react";
import { useApp } from "../../app/state.tsx";
import { useOperation } from "../../components/operation/useOperation.ts";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { api, ApiError } from "../../lib/api.ts";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { commandLine } from "../../lib/operations.ts";
import type { OperationRequest, ProxmoxNewStorage, ProxmoxStorageCreated } from "../../lib/types.ts";
import { shownRequest, storageCreateRequest, storagePlan, storageSecretRequest, type StoragePlan } from "./storage.ts";

/** How the dialog was left: `failed` may have changed something, and `cancelled` sent nothing. */
export type StorageEnd = "cancelled" | "failed" | "done";
/** Where the password waits between the form and the send. */
export type Secret = RefObject<string | undefined>;

/** The two calls that take the password; the stories give their own. */
export interface StorageCalls {
  create: typeof api.createProxmoxStorage;
  secret: typeof api.setProxmoxStorageSecret;
}
export const CALLS: StorageCalls = { create: api.createProxmoxStorage, secret: api.setProxmoxStorageSecret };

/** `guide` is a plan the web does not send: what to do on the server takes the place of the confirmation (spec 0103). */
export type StoragePhase = "planning" | "plan" | "guide" | "nothing" | "refused" | "busy" | "error" | "working" | "done" | "partial" | "failed" | "cancelled";

interface StorageOperationViewProps {
  title: string;
  phase: StoragePhase;
  /** What the person reads before confirming, or why the plan was refused. */
  children?: ReactNode;
  command: OperationRequest;
  /** What the service or Proxmox answered. */
  message?: string;
  /** Sentence of a run that worked, and the one under it. */
  done?: string;
  more?: string;
  destructive?: boolean;
  /** Text of the button that confirms, when neither Confirm nor Confirm removal says what it does (spec 0105). */
  action?: string;
  /** The change takes the disks of running machines: it waits for this confirmation. */
  force?: { on: boolean; onChange(on: boolean): void };
  /** A field under the command that the person fills in before confirming, such as the name typed again (spec 0103). */
  gate?: { ready: boolean; field: ReactNode };
  /** Texts of another resource (spec 0101): the confirmation asked and the plan without changes. */
  words?: { allow: string; allowHelp: string; nothing: string };
  /** Under the sentence of a run that worked: what it answered. */
  result?: ReactNode;
  /** The next step, beside Close. */
  next?: ReactNode;
  /** The result has a value that exists once: the dialog closes with no copy fading on the page. */
  once?: boolean;
  /** What a run shows instead of the words and the seconds of an operation, and its own buttons (spec 0104). */
  progress?: { body: ReactNode; footer: ReactNode };
  /** What the run that failed did and what to do now, under its sentence. */
  failure?: ReactNode;
  /** Takes the place of the sentence of a failure, for a run that stopped after it had changed something. */
  failureTitle?: string;
  /** Another plan is being read with the confirmation: what was read stays. */
  replanning?: boolean;
  seconds?: number;
  onConfirm?(): void;
  onRetry?(): void;
  onClose(): void;
}

const WORDS = { allow: "pve.sg.allow", allowHelp: "pve.sg.allowHelp", nothing: "pve.sg.nothing" };

export function StorageOperationView({ title, phase, children, command, message, done, more, destructive, action, force, gate, words = WORDS, result, next, once, progress, failure, failureTitle, replanning, seconds, onConfirm, onRetry, onClose }: StorageOperationViewProps) {
  const { t } = useI18n();
  const { system } = useApp();
  const line = commandLine(system?.edition ?? "", command);
  const working = phase === "working";
  const close = () => {
    if (!working) onClose();
  };
  const footer = working && progress ? (
    progress.footer
  ) : working ? (
    <Button disabled>
      <LoaderCircle size={16} aria-hidden="true" className="spinner" />
      {t("op.runningLabel")}
    </Button>
  ) : phase === "planning" ? (
    <Button onClick={close}>{t("op.cancel")}</Button>
  ) : phase === "plan" ? (
    <>
      <Button onClick={close}>{t("op.cancel")}</Button>
      <Button variant={destructive ? "danger" : "primary"} disabled={replanning || (force !== undefined && !force.on) || gate?.ready === false} onClick={onConfirm}>
        {destructive ? <TriangleAlert size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
        {action ?? t(destructive ? "op.confirmRemoval" : "op.confirm")}
      </Button>
    </>
  ) : (
    <>
      {phase === "done" || phase === "cancelled" ? next : null}
      <Button variant="primary" onClick={close}>
        {t("op.close")}
      </Button>
    </>
  );

  return (
    <Dialog variant="wide" role={destructive ? "alertdialog" : "dialog"} title={title} onClose={close} footer={footer} secret={once}>
      <div className="flex flex-col gap-4 wrap-anywhere">
        {phase === "planning" ? (
          <div role="status" aria-busy="true" className="flex flex-col gap-2">
            <p className="text-ink-2">{t("op.planning")}</p>
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ) : null}

        {phase === "plan" ? (
          <>
            {children}
            {force ? (
              <div className="rounded-md border border-warn-line bg-warn-soft px-3 py-2.5">
                <SwitchRow label={t(words.allow)} help={t(words.allowHelp)} checked={force.on} onCheckedChange={force.onChange} />
              </div>
            ) : null}
            <section className="flex flex-col gap-1">
              <h3 className="text-sm font-medium text-ink-2">{t("op.command")}</h3>
              <CopyCommand command={line} label={t("op.command")} />
            </section>
            {gate?.field}
          </>
        ) : null}

        {phase === "guide" ? children : null}

        {phase === "nothing" ? <p>{t(words.nothing)}</p> : null}

        {working && progress ? (
          progress.body
        ) : working ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-ink-2">
              <span role="status" className="flex items-center gap-2 font-medium text-ink">
                <span className="live-dot size-2 rounded-full bg-accent" aria-hidden="true" />
                {t("op.running")}
              </span>
              {seconds === undefined ? null : <span className="num">{t("op.seconds", { s: seconds })}</span>}
            </div>
            <CopyCommand command={line} label={t("op.command")} />
          </div>
        ) : null}

        {phase === "done" ? (
          <div role="status" data-result="ok" className="flex flex-col gap-3 rounded-lg border border-ok-line bg-ok-soft px-4 py-3">
            <p className="flex items-start gap-2 font-semibold text-ok">
              <CircleCheck size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
              {done}
            </p>
            {result}
            {more ? <p>{more}</p> : null}
          </div>
        ) : null}

        {phase === "cancelled" ? (
          <div role="status" className="flex flex-col gap-1 rounded-lg border border-rule bg-well px-4 py-3">
            <p className="font-semibold">{done}</p>
            {more ? <p className="text-sm text-ink-2">{more}</p> : null}
          </div>
        ) : null}

        {phase === "failed" || phase === "refused" || phase === "partial" ? (
          <div role="alert" data-result="error" className={cn("flex flex-col gap-3 rounded-lg border px-4 py-3", phase === "partial" ? "border-warn-line bg-warn-soft" : "border-error-line bg-error-soft")}>
            <p className={cn("flex items-start gap-2 font-semibold", phase === "partial" ? "text-warn" : "text-error")}>
              {phase === "partial" ? <TriangleAlert size={18} aria-hidden="true" className="mt-0.5 shrink-0" /> : <CircleX size={18} aria-hidden="true" className="mt-0.5 shrink-0" />}
              {phase === "failed" && failureTitle ? failureTitle : t(phase === "partial" ? "pve.sg.partial" : phase === "failed" ? "pve.sg.failed" : "op.refused")}
            </p>
            {(phase === "failed" ? failure : undefined) ?? children ?? (message ? <p>{message}</p> : null)}
            {phase === "failed" ? <p className="text-sm text-ink-2">{t("op.seeLogs")}</p> : null}
          </div>
        ) : null}

        {phase === "busy" ? (
          <div role="alert" className="flex flex-col items-start gap-3">
            <p className="font-medium">{t("op.busy")}</p>
            <p className="text-ink-2">{t("pve.jr.busy")}</p>
            <Button onClick={onRetry}>{t("app.retry")}</Button>
          </div>
        ) : null}

        {phase === "error" ? <ErrorNote message={t("op.error")} hint={message || undefined} retryLabel={t("app.retry")} onRetry={onRetry} /> : null}
      </div>
    </Dialog>
  );
}

/** Takes the password out of where it waited: after this, no copy stays in the page. */
function take(secret: Secret | undefined): string | undefined {
  const value = secret?.current;
  if (secret) secret.current = undefined;
  return value;
}

const messageOf = (cause: unknown, session: string) => (cause instanceof ApiError ? (cause.code === "session_required" ? session : cause.message) : "");

interface StorageOperationProps {
  title: string;
  connection: string;
  name: string;
  /** Without it only the password changes, and there is no operation. */
  request?: OperationRequest;
  /** The password goes along, after the operation. */
  secret?: Secret;
  body(plan: StoragePlan): ReactNode;
  /** What to show for a plan the command refused, when its message has a better form. */
  refusal?(message: string): ReactNode;
  done: string;
  destructive?: boolean;
  onEnd(end: StorageEnd): void;
  calls?: StorageCalls;
}

export function StorageOperation({ request, ...props }: StorageOperationProps) {
  return request ? <Command {...props} request={request} /> : <PasswordOnly {...props} />;
}

function Command({ title, connection, name, request, secret, body, refusal, done, destructive, onEnd, calls = CALLS }: StorageOperationProps & { request: OperationRequest }) {
  const { t } = useI18n();
  const [force, setForce] = useState(false);
  // Whether a password goes along is known when the dialog opens; the value stays in the ref.
  const [withSecret] = useState(secret?.current !== undefined);
  const [sent, setSent] = useState<"waiting" | "ok" | { message: string }>("waiting");
  const ask: OperationRequest = force ? { ...request, options: { ...request.options, force: true } } : request;
  const op = useOperation(ask);
  const plan = storagePlan(op.planned);
  const succeeded = op.phase === "done" && op.view?.status === "succeeded";

  // The password follows the fields: when they are refused, it goes nowhere.
  useEffect(() => {
    if (!succeeded || !withSecret) return;
    const password = take(secret);
    if (password === undefined) return;
    calls.secret(connection, name, password).then(
      () => setSent("ok"),
      (cause) => setSent({ message: messageOf(cause, t("pve.sg.session")) }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [succeeded, withSecret]);

  // The confirmation is part of the request, so turning it asks another plan: what was read stays on the screen.
  const asked = Boolean(plan?.needsForce);
  const replanning = op.phase === "planning" && op.planned?.status === "planned" && asked;
  const nothing = plan?.changes?.length === 0 && !withSecret;
  const phase: StoragePhase =
    op.phase === "plan" || replanning ? (nothing ? "nothing" : "plan")
    : op.phase === "starting" || op.phase === "running" ? "working"
    : op.phase !== "done" ? op.phase
    : !succeeded ? "failed"
    : !withSecret || sent === "ok" ? "done"
    : sent === "waiting" ? "working"
    : "partial";
  const answered = op.phase === "refused" ? op.planned?.result?.error?.message : typeof sent === "object" ? sent.message : (op.view?.result?.error?.message ?? op.error?.message);
  const unchanged = (op.view?.result?.data as { changed?: boolean } | null | undefined)?.changed === false && !withSecret;

  return (
    <StorageOperationView
      title={title}
      phase={phase}
      command={shownRequest(ask, withSecret)}
      message={answered}
      done={unchanged ? t("pve.sg.unchanged") : done}
      destructive={destructive}
      force={asked ? { on: force, onChange: setForce } : undefined}
      replanning={replanning}
      seconds={op.seconds}
      onConfirm={() => op.confirm()}
      onRetry={op.retry}
      onClose={() => onEnd(phase === "done" || phase === "partial" ? "done" : phase === "failed" ? "failed" : "cancelled")}
    >
      {phase === "refused" ? refusal?.(answered ?? "") : phase === "plan" ? body(plan ?? {}) : undefined}
    </StorageOperationView>
  );
}

function PasswordOnly({ title, connection, name, secret, body, done, onEnd, calls = CALLS }: Omit<StorageOperationProps, "request">) {
  const { t } = useI18n();
  const [phase, setPhase] = useState<"plan" | "working" | "done" | "failed">("plan");
  const [message, setMessage] = useState<string>();
  const confirm = () => {
    const password = take(secret);
    if (password === undefined) return;
    setPhase("working");
    calls.secret(connection, name, password).then(
      () => setPhase("done"),
      (cause) => {
        setMessage(messageOf(cause, t("pve.sg.session")));
        setPhase("failed");
      },
    );
  };
  return (
    <StorageOperationView title={title} phase={phase} command={shownRequest(storageSecretRequest(connection, name), true)} message={message} done={done} onConfirm={confirm} onClose={() => onEnd(phase === "done" ? "done" : phase === "failed" ? "failed" : "cancelled")}>
      {phase === "plan" ? body({}) : undefined}
    </StorageOperationView>
  );
}

interface StorageCreationProps {
  title: string;
  connection: string;
  /** The new storage, without its password. */
  storage: ProxmoxNewStorage;
  secret: Secret;
  body(plan: ProxmoxStorageCreated["plan"]): ReactNode;
  done: string;
  more?: string;
  /** The service refused a field: the form shows it there. False when the form has no such field. */
  onField(field: string, message: string): boolean;
  onEnd(end: StorageEnd): void;
  calls?: StorageCalls;
}

export function StorageCreation({ title, connection, storage, secret, body, done, more, onField, onEnd, calls = CALLS }: StorageCreationProps) {
  const { t } = useI18n();
  const [withSecret] = useState(secret.current !== undefined);
  const [turn, setTurn] = useState(0);
  const [phase, setPhase] = useState<StoragePhase>("planning");
  const [plan, setPlan] = useState<ProxmoxStorageCreated["plan"]>();
  const [message, setMessage] = useState<string>();
  const latest = useRef(onField);
  latest.current = onField;

  const refused = (cause: unknown, otherwise: StoragePhase) => {
    const known = cause instanceof ApiError ? cause : undefined;
    const field = known?.details?.field;
    if (typeof field === "string" && latest.current(field, known!.message)) return;
    setMessage(messageOf(cause, t("pve.sg.session")));
    setPhase(otherwise === "error" && known && known.status >= 400 && known.status < 500 ? "refused" : otherwise);
  };

  useEffect(() => {
    let stale = false;
    setPhase("planning");
    calls.create(connection, { ...storage, password: secret.current, dry_run: true }).then(
      (answer) => {
        if (stale) return;
        setPlan(answer.plan);
        setPhase("plan");
      },
      (cause) => {
        if (!stale) refused(cause, "error");
      },
    );
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn]);

  const confirm = () => {
    setPhase("working");
    calls.create(connection, { ...storage, password: take(secret) }).then(
      () => setPhase("done"),
      (cause) => refused(cause, "failed"),
    );
  };
  return (
    <StorageOperationView
      title={title}
      phase={phase}
      command={shownRequest(storageCreateRequest(connection, storage), withSecret)}
      message={message}
      done={done}
      more={more}
      onConfirm={confirm}
      onRetry={() => setTurn((value) => value + 1)}
      onClose={() => onEnd(phase === "done" ? "done" : phase === "failed" ? "failed" : "cancelled")}
    >
      {phase === "plan" && plan ? body(plan) : undefined}
    </StorageOperationView>
  );
}
