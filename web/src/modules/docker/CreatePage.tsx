/**
 * Creation forms for Docker networks, volumes, secrets and configs
 * (`/docker/{networks,volumes,secrets,configs}/new`, spec 0114, AC-026,
 * AC-027, NFR-003, NFR-004).
 *
 * Every form previews the plan in a panel below before creating. Secrets use
 * a masked input (with optional file upload), go exclusively to
 * `POST /api/v1/docker/secrets` and are wiped from component memory after
 * submission and on unmount.
 */
import { useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, Database, Eye, EyeOff, FileCode2, KeySquare, ListChecks, LoaderCircle, Lock, Network, Plus, Settings, TriangleAlert, Upload } from "lucide-react";
import { Link, useLocation } from "wouter";
import { viewIdOf } from "../../app/modules.ts";
import { useApp } from "../../app/state.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button, buttonVariants } from "../../components/ui/button.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { api, ApiError } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { follow, isRunning, planSteps } from "../../lib/operations.ts";
import type { DockerSwarmCreatePlan, DockerSwarmCreateResult, RepeatableRequest, OperationView } from "../../lib/types.ts";
import { collectionRoute, resourceHref, type CreatableTab } from "./routes.ts";
import "./swarm-messages.ts";

const MAX_BYTES = 500 * 1024;
const CREATABLE_TABS: ReadonlySet<string> = new Set(["networks", "volumes", "secrets", "configs"]);

const META: Record<CreatableTab, { title: string; sub: string; icon: typeof Network }> = {
  networks: { title: "dk.sw.create.networkTitle", sub: "dk.sw.create.networkSub", icon: Network },
  volumes: { title: "dk.sw.create.volumeTitle", sub: "dk.sw.create.volumeSub", icon: Database },
  secrets: { title: "dk.sw.create.secretTitle", sub: "dk.sw.create.secretSub", icon: KeySquare },
  configs: { title: "dk.sw.create.configTitle", sub: "dk.sw.create.configSub", icon: FileCode2 },
};

function parseLabels(raw: string): { labels: Record<string, string>; invalidLine?: string } {
  const labels: Record<string, string> = {};
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) return { labels, invalidLine: trimmed };
    labels[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return { labels };
}

type PlanState =
  | { kind: "none" }
  | { kind: "op"; request: RepeatableRequest; view: OperationView; steps: string[] }
  | { kind: "direct"; plan: DockerSwarmCreatePlan };

export function CreatePage() {
  const { t } = useI18n();
  const { session } = useApp();
  const [path, navigate] = useLocation();
  const rawView = viewIdOf(path, "/docker");
  const kind: CreatableTab = CREATABLE_TABS.has(rawView) ? (rawView as CreatableTab) : "networks";
  const enabled = session?.dockerEnabled ?? false;
  const meta = META[kind];
  const formId = useId();
  const planId = useId();
  const fileRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [driver, setDriver] = useState(kind === "networks" ? "overlay" : "local");
  const [attachable, setAttachable] = useState(true);
  const [internal, setInternal] = useState(false);
  const [subnet, setSubnet] = useState("");
  const [labelsText, setLabelsText] = useState("");
  const [secretValue, setSecretValue] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [configContent, setConfigContent] = useState("");
  const [fileInfo, setFileInfo] = useState<{ name: string; size: number }>();

  const [fieldErrors, setFieldErrors] = useState<{ name?: string; value?: string; labels?: string }>({});
  const [submitError, setSubmitError] = useState<string>();
  const [busy, setBusy] = useState<"plan" | "create">();
  const [planState, setPlanState] = useState<PlanState>({ kind: "none" });

  // Reset form defaults when switching between creation kinds.
  useEffect(() => {
    setDriver(kind === "networks" ? "overlay" : "local");
    setAttachable(true);
    setInternal(false);
    setSubnet("");
    setLabelsText("");
    setSecretValue("");
    setShowSecret(false);
    setConfigContent("");
    setFileInfo(undefined);
    setFieldErrors({});
    setSubmitError(undefined);
    setPlanState({ kind: "none" });
  }, [kind]);

  // Wipe secret value from page memory when leaving the page.
  useEffect(() => {
    return () => {
      setSecretValue("");
      if (fileRef.current) fileRef.current.value = "";
    };
  }, []);

  const invalidatePlan = () => {
    if (planState.kind !== "none") setPlanState({ kind: "none" });
    setSubmitError(undefined);
  };

  const setPayload = (text: string) => (kind === "secrets" ? setSecretValue(text) : setConfigContent(text));

  const clearFile = () => {
    setPayload("");
    setFileInfo(undefined);
    if (fileRef.current) fileRef.current.value = "";
    invalidatePlan();
  };

  /** Loads a text file. The API takes text, so another kind of file is refused: read as text, its bytes would change. */
  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    clearFile();
    const refuse = (message: string) => setFieldErrors((prev) => ({ ...prev, value: t(message) }));
    if (file.size > MAX_BYTES) return refuse("dk.sw.create.tooLarge");
    let data: ArrayBuffer;
    try {
      data = await file.arrayBuffer();
    } catch {
      return refuse("dk.sw.create.fileError");
    }
    let text: string;
    try {
      text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(data);
    } catch {
      return refuse("dk.sw.create.fileBinary");
    }
    setPayload(text);
    setFileInfo({ name: file.name, size: file.size });
    setFieldErrors((prev) => ({ ...prev, value: undefined }));
  };

  const validate = (): { trimmedName: string; labels: Record<string, string> } | null => {
    const errors: { name?: string; value?: string; labels?: string } = {};
    const trimmedName = name.trim();
    if (!trimmedName) errors.name = t("dk.sw.create.nameRequired");
    const parsed = parseLabels(labelsText);
    if (parsed.invalidLine) errors.labels = t("dk.sw.create.invalidLabel", { line: parsed.invalidLine });
    if (kind === "secrets") {
      if (!secretValue) errors.value = t("dk.sw.create.valueRequired");
      else if (new TextEncoder().encode(secretValue).byteLength > MAX_BYTES) errors.value = t("dk.sw.create.tooLarge");
    }
    if (kind === "configs") {
      if (!configContent) errors.value = t("dk.sw.create.contentRequired");
      else if (new TextEncoder().encode(configContent).byteLength > MAX_BYTES) errors.value = t("dk.sw.create.tooLarge");
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length) return null;
    return { trimmedName, labels: parsed.labels };
  };

  const buildRepeatableRequest = (trimmedName: string, labels: Record<string, string>): RepeatableRequest => {
    const labelList = Object.entries(labels).map(([k, v]) => `${k}=${v}`);
    if (kind === "networks") {
      const options: Record<string, string | true | string[]> = { driver };
      if (driver === "overlay" && attachable) options.attachable = true;
      if (internal) options.internal = true;
      if (subnet.trim()) options.subnet = subnet.trim();
      if (labelList.length) options.label = labelList;
      return { command: ["docker", "network", "create"], args: [trimmedName], options };
    }
    const options: Record<string, string | true | string[]> = {};
    if (driver.trim()) options.driver = driver.trim();
    if (labelList.length) options.label = labelList;
    return { command: ["docker", "volume", "create"], args: [trimmedName], options };
  };

  const handlePlan = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(undefined);
    const valid = validate();
    if (!valid) return;
    setBusy("plan");
    try {
      if (kind === "secrets") {
        const res = (await api.dockerCreateSecret({
          name: valid.trimmedName,
          value: secretValue,
          labels: Object.keys(valid.labels).length ? valid.labels : undefined,
          dry_run: true,
        })) as DockerSwarmCreatePlan;
        setPlanState({ kind: "direct", plan: res });
      } else if (kind === "configs") {
        const res = (await api.dockerCreateConfig({
          name: valid.trimmedName,
          content: configContent,
          labels: Object.keys(valid.labels).length ? valid.labels : undefined,
          dry_run: true,
        })) as DockerSwarmCreatePlan;
        setPlanState({ kind: "direct", plan: res });
      } else {
        const request = buildRepeatableRequest(valid.trimmedName, valid.labels);
        const view = await api.plan(request);
        if (view.status !== "planned") {
          setSubmitError(view.result?.error?.message ?? t("op.refused"));
          setPlanState({ kind: "none" });
        } else {
          setPlanState({
            kind: "op",
            request,
            view,
            steps: planSteps(view).map((s) => s.description ?? s.id),
          });
        }
      }
    } catch (error) {
      setSubmitError(error instanceof ApiError ? error.message : t("op.error"));
      setPlanState({ kind: "none" });
    } finally {
      setBusy(undefined);
    }
  };

  const handleCreate = async () => {
    if (planState.kind === "none") return;
    setSubmitError(undefined);
    const valid = validate();
    if (!valid) return;
    setBusy("create");
    try {
      if (kind === "secrets") {
        const valueToSend = secretValue;
        const res = (await api.dockerCreateSecret({
          name: valid.trimmedName,
          value: valueToSend,
          labels: Object.keys(valid.labels).length ? valid.labels : undefined,
          dry_run: false,
        })) as DockerSwarmCreateResult;
        // Wipe secret immediately from page memory after submission.
        setSecretValue("");
        if (fileRef.current) fileRef.current.value = "";
        navigate(resourceHref("secrets", res.name || valid.trimmedName));
      } else if (kind === "configs") {
        const res = (await api.dockerCreateConfig({
          name: valid.trimmedName,
          content: configContent,
          labels: Object.keys(valid.labels).length ? valid.labels : undefined,
          dry_run: false,
        })) as DockerSwarmCreateResult;
        navigate(resourceHref("configs", res.name || valid.trimmedName));
      } else if (planState.kind === "op") {
        let view = await api.run(planState.request, planState.view.id);
        while (isRunning(view)) {
          await new Promise((resolve) => setTimeout(resolve, 100));
          view = await follow(view.id);
        }
        if (view.status !== "succeeded") {
          setSubmitError(view.result?.error?.message ?? t("op.error"));
          return;
        }
        const createdName = (view.result?.data as { name?: string; id?: string } | undefined)?.name ?? valid.trimmedName;
        navigate(resourceHref(kind, createdName));
      }
    } catch (error) {
      if (kind === "secrets") {
        // Never echo the secret value in error messages.
        setSubmitError(error instanceof ApiError ? error.message : t("op.error"));
      } else {
        setSubmitError(error instanceof ApiError ? error.message : t("op.error"));
      }
    } finally {
      setBusy(undefined);
    }
  };

  const backHref = collectionRoute(kind);

  return (
    <>
      <PageHeader
        title={t(meta.title)}
        description={t(meta.sub)}
        icon={meta.icon}
        actions={
          <Button variant="outline" asChild>
            <Link href={backHref}>
              <ArrowLeft size={16} aria-hidden="true" />
              {t("dk.detail.back")}
            </Link>
          </Button>
        }
      />

      {!enabled ? (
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
      ) : (
        <div data-layout="fluid" className="flex max-w-[40rem] flex-col gap-gutter">
          <Panel aria-labelledby={formId} style={enter(1)} className="enter-rise h-auto">
            <PanelHeader id={formId} title={t(meta.title)} icon={meta.icon} />
            <form onSubmit={handlePlan} className="flex flex-col gap-4 p-4" noValidate>
              <Field label={t("dk.sw.create.name")} error={fieldErrors.name}>
                {(props) => (
                  <Input
                    {...props}
                    value={name}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    onChange={(e) => {
                      setName(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, name: undefined }));
                      invalidatePlan();
                    }}
                  />
                )}
              </Field>

              {kind === "networks" ? (
                <>
                  <Field label={t("dk.sw.create.driver")} reserve={false}>
                    {(props) => (
                      <Select
                        {...props}
                        value={driver}
                        onChange={(e) => {
                          setDriver(e.target.value);
                          invalidatePlan();
                        }}
                      >
                        <option value="overlay">overlay</option>
                        <option value="bridge">bridge</option>
                      </Select>
                    )}
                  </Field>
                  {driver === "overlay" ? (
                    <SwitchRow
                      label={t("dk.sw.create.attachable")}
                      help={t("dk.sw.create.attachableHelp")}
                      checked={attachable}
                      onCheckedChange={(next) => {
                        setAttachable(next);
                        invalidatePlan();
                      }}
                    />
                  ) : null}
                  <SwitchRow
                    label={t("dk.sw.create.internal")}
                    checked={internal}
                    onCheckedChange={(next) => {
                      setInternal(next);
                      invalidatePlan();
                    }}
                  />
                  <Field label={t("dk.sw.create.subnet")} help={t("dk.sw.create.subnetHelp")} reserve={false}>
                    {(props) => (
                      <Input
                        {...props}
                        value={subnet}
                        placeholder="10.20.0.0/24"
                        autoComplete="off"
                        onChange={(e) => {
                          setSubnet(e.target.value);
                          invalidatePlan();
                        }}
                      />
                    )}
                  </Field>
                </>
              ) : null}

              {kind === "volumes" ? (
                <Field label={t("dk.sw.create.driver")} reserve={false}>
                  {(props) => (
                    <Input
                      {...props}
                      value={driver}
                      placeholder="local"
                      autoComplete="off"
                      onChange={(e) => {
                        setDriver(e.target.value);
                        invalidatePlan();
                      }}
                    />
                  )}
                </Field>
              ) : null}

              {kind === "secrets" ? (
                <div className="flex flex-col gap-2">
                  <Field
                    label={t("dk.sw.create.secretValue")}
                    help={t("dk.sw.create.secretValueHelp")}
                    error={fieldErrors.value}
                    aside={
                      <button
                        type="button"
                        aria-pressed={showSecret}
                        onClick={() => setShowSecret((v) => !v)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-ink-2 hover:text-ink"
                      >
                        {showSecret ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
                        {t(showSecret ? "dk.sw.create.hideValue" : "dk.sw.create.showValue")}
                      </button>
                    }
                  >
                    {(props) => (
                      <Input
                        {...props}
                        type={showSecret ? "text" : "password"}
                        autoComplete="off"
                        value={secretValue}
                        readOnly={fileInfo !== undefined}
                        onChange={(e) => {
                          setSecretValue(e.target.value);
                          setFieldErrors((prev) => ({ ...prev, value: undefined }));
                          invalidatePlan();
                        }}
                      />
                    )}
                  </Field>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileRef}
                      type="file"
                      className="sr-only"
                      id={`${formId}-file`}
                      onChange={(e) => void handleFile(e.target.files?.[0])}
                    />
                    <label
                      htmlFor={`${formId}-file`}
                      className={buttonVariants({ variant: "outline", className: "cursor-pointer" })}
                    >
                      <Upload size={15} aria-hidden="true" />
                      {t("dk.sw.create.fromFile")}
                    </label>
                    {fileInfo ? (
                      <>
                        <span className="min-w-0 text-xs break-all text-ink-2">{t("dk.sw.create.fileLoaded", fileInfo)}</span>
                        <Button type="button" variant="outline" onClick={clearFile}>
                          {t("dk.sw.create.fileRemove")}
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {kind === "configs" ? (
                <div className="flex flex-col gap-2">
                  <Field
                    label={t("dk.sw.create.configContent")}
                    help={t("dk.sw.create.configContentHelp")}
                    error={fieldErrors.value}
                  >
                    {(props) => (
                      <textarea
                        {...props}
                        rows={7}
                        value={configContent}
                        onChange={(e) => {
                          setConfigContent(e.target.value);
                          setFileInfo(undefined);
                          setFieldErrors((prev) => ({ ...prev, value: undefined }));
                          invalidatePlan();
                        }}
                        className="w-full rounded-md border border-rule-strong bg-paper px-3 py-2 font-mono text-sm text-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus"
                      />
                    )}
                  </Field>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileRef}
                      type="file"
                      className="sr-only"
                      id={`${formId}-file`}
                      onChange={(e) => void handleFile(e.target.files?.[0])}
                    />
                    <label
                      htmlFor={`${formId}-file`}
                      className={buttonVariants({ variant: "outline", className: "cursor-pointer" })}
                    >
                      <Upload size={15} aria-hidden="true" />
                      {t("dk.sw.create.fromFile")}
                    </label>
                    {fileInfo ? (
                      <>
                        <span className="min-w-0 text-xs break-all text-ink-2">{t("dk.sw.create.fileLoaded", fileInfo)}</span>
                        <Button type="button" variant="outline" onClick={clearFile}>
                          {t("dk.sw.create.fileRemove")}
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <Field label={t("dk.sw.create.labels")} help={t("dk.sw.create.labelsHelp")} error={fieldErrors.labels} reserve={false}>
                {(props) => (
                  <textarea
                    {...props}
                    rows={3}
                    placeholder="app=api"
                    value={labelsText}
                    onChange={(e) => {
                      setLabelsText(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, labels: undefined }));
                      invalidatePlan();
                    }}
                    className="w-full rounded-md border border-rule-strong bg-paper px-3 py-2 font-mono text-sm text-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus"
                  />
                )}
              </Field>

              {submitError ? (
                <div role="alert" className="flex items-start gap-2 rounded-md border border-error-line bg-error-soft px-3 py-2 text-sm text-error">
                  <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                  <span className="min-w-0 break-words">{submitError}</span>
                </div>
              ) : null}

              <div className="flex flex-wrap justify-end gap-2 border-t border-rule pt-3">
                <Button variant="outline" asChild>
                  <Link href={backHref}>{t("op.cancel")}</Link>
                </Button>
                <Button type="submit" variant={planState.kind === "none" ? "primary" : "outline"} disabled={busy !== undefined}>
                  {busy === "plan" ? <LoaderCircle size={16} aria-hidden="true" className="spinner" /> : <ListChecks size={16} aria-hidden="true" />}
                  {t("dk.sw.plan")}
                </Button>
              </div>
            </form>
          </Panel>

          {planState.kind !== "none" ? (
            <Panel aria-labelledby={planId} style={enter(2)} className="enter-rise h-auto">
              <PanelHeader id={planId} title={t("dk.sw.create.planTitle")} icon={ListChecks} />
              <div className="flex flex-col gap-3 p-4">
                {planState.kind === "direct" ? (
                  <>
                    <p className="text-sm text-ink-2">
                      {t("dk.sw.create.sizeBytes", { size: planState.plan.size_bytes })}
                    </p>
                    {planState.plan.warnings.map((warning) => (
                      <p key={warning} role="note" className="flex items-start gap-2 rounded-md border border-warn-line bg-warn-soft px-3 py-2 text-sm text-warn">
                        <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                        <span>{warning}</span>
                      </p>
                    ))}
                    <ol className="flex flex-col gap-1 text-sm">
                      {planState.plan.steps.map((step, index) => (
                        <li key={step} className="flex items-baseline gap-2">
                          <span className="num text-xs font-semibold text-ink-2">{index + 1}.</span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </>
                ) : (
                  <ol className="flex flex-col gap-1 text-sm">
                    {planState.steps.map((step, index) => (
                      <li key={step} className="flex items-baseline gap-2">
                        <span className="num text-xs font-semibold text-ink-2">{index + 1}.</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                )}
                <div className="flex justify-end border-t border-rule pt-3">
                  <Button type="button" variant="primary" disabled={busy !== undefined} onClick={() => void handleCreate()}>
                    {busy === "create" ? <LoaderCircle size={16} aria-hidden="true" className="spinner" /> : <Plus size={16} aria-hidden="true" />}
                    {t(`dk.sw.create.submit.${kind}`)}
                  </Button>
                </div>
              </div>
            </Panel>
          ) : null}
        </div>
      )}
    </>
  );
}
