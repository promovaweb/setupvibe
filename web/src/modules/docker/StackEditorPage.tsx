/**
 * Create and edit YAML screen for Docker Swarm stacks
 * (`/docker/stacks/new` and `/docker/stacks/:name/edit`, spec 0088 + 0089, T028).
 *
 * Dedicated page (no modal for the editor):
 * - New stack: Name field (`^[a-z0-9][a-z0-9_-]{0,62}$`) + starter YAML template.
 * - Edit stack: loads the registered source file from `GET /stacks/:name/source`,
 *   tracks `baseSha256` and sends it on `PUT /stacks/:name/file`.
 * - Unmanaged or missing source file: refuses editing and offers a direct link
 *   to select the source file (`/docker/stacks/fontes?stack=<name>`).
 * - HTTP 409 conflict: displays the external-change warning with actions to
 *   reload the file from disk or copy the user's current text.
 */
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Boxes,
  Check,
  CheckCircle2,
  CircleX,
  Copy,
  FileCheck2,
  FolderSearch,
  Lock,
  RefreshCw,
  Rocket,
  Save,
  Settings,
  TriangleAlert,
} from "lucide-react";
import { Link, useLocation, useRoute } from "wouter";
import { useApp } from "../../app/state.tsx";
import { CodeEditor } from "../../components/data/code-editor.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button, buttonVariants } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { ErrorNote, Panel, Skeleton } from "../../components/ui/misc.tsx";
import { api, ApiError } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { StackDeployDialog } from "./stack-dialogs.tsx";

const STACK_NAME_PATTERN = /^[a-z0-9][a-z0-9_-]{0,62}$/;

export const NEW_STACK_TEMPLATE = `services:
  web:
    image: nginx:alpine
    ports:
      - target: 80
        published: 8080
        protocol: tcp
        mode: ingress
    deploy:
      replicas: 1
`;

interface ValidationIssue {
  line?: number;
  message: string;
}

type ValidationState =
  | { kind: "idle" }
  | { kind: "working"; mode: "validate" | "save" }
  | { kind: "valid"; message: string }
  | { kind: "saved"; message: string }
  | { kind: "conflict"; currentSha256: string }
  | { kind: "invalid"; message: string; issues: ValidationIssue[] };

export interface StackEditorPageProps {
  /** Override mode for mockup pages and tests. */
  mode?: "new" | "edit";
  /** Override stack name for edit mode. */
  stackName?: string;
  /** Static initial YAML for mockup rendering without network calls. */
  staticYaml?: string;
  /** Static source file path for mockup rendering. */
  staticSourcePath?: string;
  /** Static initial SHA-256 for mockup rendering. */
  staticBaseSha256?: string;
  /** Static validation error for mockup rendering. */
  staticError?: { message: string; issues?: ValidationIssue[] };
  /** Static conflict SHA-256 for mockup rendering. */
  staticConflictSha?: string;
  /** Static blocked state override for mockup rendering. */
  staticState?: "ready" | "off" | "unmanaged" | "source_missing" | "error";
}

function parseIssues(err: ApiError): ValidationIssue[] {
  const raw = err.details?.errors;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry): entry is { line?: unknown; message?: unknown } => Boolean(entry && typeof entry === "object"))
    .map((entry) => ({
      line: typeof entry.line === "number" ? entry.line : undefined,
      message: typeof entry.message === "string" ? entry.message : String(entry.message ?? ""),
    }))
    .filter((entry) => entry.message.length > 0);
}

export function StackEditorPage({
  mode,
  stackName,
  staticYaml,
  staticSourcePath,
  staticBaseSha256,
  staticError,
  staticConflictSha,
  staticState,
}: StackEditorPageProps = {}) {
  const { t } = useI18n();
  const { session } = useApp();
  const [matchedEdit, editParams] = useRoute<{ name: string }>("/docker/stacks/:name/edit");
  const [, navigate] = useLocation();

  const isEdit = mode ? mode === "edit" : matchedEdit;
  const routeName = stackName ?? (isEdit ? decodeURIComponent(editParams?.name ?? "") : "");
  const enabled = session?.dockerEnabled ?? false;
  const isStatic = staticState !== undefined || staticYaml !== undefined;

  const [name, setName] = useState(routeName);
  const [nameError, setNameError] = useState<string>();
  const [yaml, setYaml] = useState(staticYaml ?? (isEdit ? "" : NEW_STACK_TEMPLATE));
  const [savedYaml, setSavedYaml] = useState(staticYaml ?? (isEdit ? "" : NEW_STACK_TEMPLATE));
  const [sourcePath, setSourcePath] = useState<string | undefined>(staticSourcePath);
  const [baseSha256, setBaseSha256] = useState<string | undefined>(staticBaseSha256);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "off" | "unmanaged" | "source_missing" | "error">(() => {
    if (staticState === "off") return "off";
    if (staticState === "unmanaged") return "unmanaged";
    if (staticState === "source_missing") return "source_missing";
    if (staticState === "error") return "error";
    if (isStatic || !isEdit) return "ready";
    return "loading";
  });
  const [loadError, setLoadError] = useState<string>();
  const [reloadTurn, setReloadTurn] = useState(0);
  const [validation, setValidation] = useState<ValidationState>(() => {
    if (staticConflictSha) return { kind: "conflict", currentSha256: staticConflictSha };
    if (staticError) return { kind: "invalid", message: staticError.message, issues: staticError.issues ?? [] };
    return { kind: "idle" };
  });
  const [copiedMine, setCopiedMine] = useState(false);
  const [deployTarget, setDeployTarget] = useState<string>();
  const [leaveTarget, setLeaveTarget] = useState<string>();

  const dirty = yaml !== savedYaml || (!isEdit && name.trim().length > 0 && savedYaml === NEW_STACK_TEMPLATE && yaml !== NEW_STACK_TEMPLATE);
  const effectiveName = isEdit ? routeName : name.trim();
  const backHref = isEdit && routeName ? `/docker/stacks/${encodeURIComponent(routeName)}` : "/docker/stacks";
  const selectSourceHref = `/docker/stacks/fontes?stack=${encodeURIComponent(routeName)}`;

  useEffect(() => {
    if (isStatic || !isEdit) return;
    if (!enabled) {
      setLoadState("off");
      return;
    }
    let stale = false;
    setLoadState("loading");
    api
      .dockerStackSource(routeName)
      .then((src) => {
        if (stale) return;
        setYaml(src.yaml);
        setSavedYaml(src.yaml);
        setSourcePath(src.path);
        setBaseSha256(src.sha256);
        setValidation({ kind: "idle" });
        setLoadState("ready");
      })
      .catch((err: unknown) => {
        if (stale) return;
        const code = err instanceof ApiError ? err.code : "";
        const status = err instanceof ApiError ? err.status : 0;
        if (code === "docker_disabled" || status === 403) setLoadState("off");
        else if (code === "unmanaged" || code === "no_file") setLoadState("unmanaged");
        else if (code === "source_missing" || status === 404) {
          setSourcePath(err instanceof ApiError && typeof err.details?.path === "string" ? err.details.path : undefined);
          setLoadState("source_missing");
        } else {
          setLoadError(err instanceof ApiError ? err.message : undefined);
          setLoadState("error");
        }
      });
    return () => {
      stale = true;
    };
  }, [enabled, isEdit, isStatic, routeName, reloadTurn]);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    if (!copiedMine) return;
    const timer = setTimeout(() => setCopiedMine(false), 2000);
    return () => clearTimeout(timer);
  }, [copiedMine]);

  const checkName = (): string | null => {
    const candidate = effectiveName;
    if (!STACK_NAME_PATTERN.test(candidate)) {
      setNameError(t("dk.stack.nameInvalid"));
      return null;
    }
    setNameError(undefined);
    return candidate;
  };

  const runSave = async (dryRun: boolean, deployAfter = false) => {
    const targetName = checkName();
    if (!targetName) return;
    setValidation({ kind: "working", mode: dryRun ? "validate" : "save" });
    try {
      const result = await api.dockerStackSaveFile(targetName, {
        yaml,
        ...(isEdit && baseSha256 ? { baseSha256 } : {}),
        dryRun,
      });
      if (dryRun) {
        setValidation({ kind: "valid", message: t("dk.stack.validOk") });
      } else {
        setSavedYaml(yaml);
        setBaseSha256(result.sha256);
        setSourcePath(result.path);
        setValidation({
          kind: "saved",
          message: result.version ? t("dk.stack.savedVersion", { version: result.version }) : t("dk.stack.savedOk"),
        });
        if (deployAfter) {
          setDeployTarget(targetName);
        }
      }
    } catch (err: unknown) {
      if (err instanceof ApiError && (err.status === 409 || err.code === "conflict")) {
        const currentSha = typeof err.details?.currentSha256 === "string" ? err.details.currentSha256 : "";
        setValidation({ kind: "conflict", currentSha256: currentSha });
      } else if (err instanceof ApiError) {
        setValidation({
          kind: "invalid",
          message: err.message || t("dk.stack.invalidTitle"),
          issues: parseIssues(err),
        });
      } else {
        setValidation({
          kind: "invalid",
          message: t("dk.stack.invalidTitle"),
          issues: [],
        });
      }
    }
  };

  const copyMyText = async () => {
    try {
      await navigator.clipboard.writeText(yaml);
      setCopiedMine(true);
    } catch {
      setCopiedMine(false);
    }
  };

  const requestLeave = (href: string) => {
    if (dirty) setLeaveTarget(href);
    else navigate(href);
  };

  const errorLine = validation.kind === "invalid" ? validation.issues.find((i) => i.line !== undefined)?.line : undefined;
  const working = validation.kind === "working";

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
        {isEdit ? (
          <>
            <li aria-hidden="true" className="text-muted">
              ›
            </li>
            <li>
              <Link href={backHref} className="hover:text-ink">
                {routeName}
              </Link>
            </li>
            <li aria-hidden="true" className="text-muted">
              ›
            </li>
            <li aria-current="page" className="font-medium text-ink">
              {t("dk.stack.editCrumb")}
            </li>
          </>
        ) : (
          <>
            <li aria-hidden="true" className="text-muted">
              ›
            </li>
            <li aria-current="page" className="font-medium text-ink">
              {t("dk.stack.newCrumb")}
            </li>
          </>
        )}
      </ol>
    </nav>
  );

  if ((!enabled && !isStatic) || loadState === "off") {
    return (
      <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
        {breadcrumb}
        <PageHeader title={isEdit ? t("dk.stack.editTitle", { name: routeName }) : t("dk.stack.newTitle")} icon={Boxes} />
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

  if (loadState === "unmanaged" || loadState === "source_missing") {
    return (
      <div data-layout="fluid" className="flex min-w-0 flex-col gap-gutter">
        {breadcrumb}
        <PageHeader title={t("dk.stack.editTitle", { name: routeName })} icon={Boxes} />
        <EmptyNote
          icon={FolderSearch}
          title={loadState === "source_missing" ? t("dk.stack.sourceMissingTitle") : t("dk.stack.noFileTitle")}
          body={
            loadState === "source_missing"
              ? t("dk.stack.sourceMissingBody", { path: sourcePath ?? "" })
              : t("dk.stack.noFileBody")
          }
          action={
            <Link href={selectSourceHref} data-hit className={buttonVariants({ variant: "primary", className: "no-underline" })}>
              <FolderSearch size={16} aria-hidden="true" />
              {t("dk.stack.selectSourceOne")}
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div data-layout="fluid" className="flex min-w-0 flex-1 flex-col gap-gutter">
      {breadcrumb}

      <PageHeader
        title={isEdit ? t("dk.stack.editTitle", { name: routeName }) : t("dk.stack.newTitle")}
        description={sourcePath ? `${sourcePath}${baseSha256 ? ` · ${baseSha256.slice(0, 12)}` : ""}` : undefined}
        icon={Boxes}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" onClick={() => requestLeave(backHref)}>
              <ArrowLeft size={16} aria-hidden="true" />
              {t("dk.logs.back")}
            </Button>
            <Button type="button" disabled={working || loadState !== "ready"} onClick={() => void runSave(true, false)}>
              <FileCheck2 size={16} aria-hidden="true" />
              {t("dk.stack.validate")}
            </Button>
            <Button type="button" disabled={working || loadState !== "ready"} onClick={() => void runSave(false, false)}>
              <Save size={16} aria-hidden="true" />
              {t("dk.stack.save")}
            </Button>
            <Button type="button" variant="primary" disabled={working || loadState !== "ready"} onClick={() => void runSave(false, true)}>
              <Rocket size={16} aria-hidden="true" />
              {t("dk.stack.saveAndDeploy")}
            </Button>
          </div>
        }
      />

      {loadState === "loading" ? (
        <div role="status" aria-busy="true" className="flex flex-col gap-3">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : loadState === "error" ? (
        <ErrorNote message={t("dk.error")} hint={loadError} />
      ) : (
        <div style={enter(1)} className="enter-rise flex min-w-0 flex-1 flex-col gap-gutter">
          {validation.kind === "conflict" ? (
            <div role="alert" className="flex flex-col gap-3 rounded-lg border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn">
              <div className="flex items-start gap-2">
                <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                <div className="flex flex-col gap-1">
                  <p className="font-semibold">{t("dk.stack.conflictTitle")}</p>
                  <p className="text-ink">
                    {t("dk.stack.conflictBody", { sha: validation.currentSha256 ? validation.currentSha256.slice(0, 12) : "—" })}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="primary" onClick={() => setReloadTurn((v) => v + 1)}>
                  <RefreshCw size={15} aria-hidden="true" />
                  {t("dk.stack.conflictReload")}
                </Button>
                <Button type="button" onClick={() => void copyMyText()}>
                  {copiedMine ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                  {t(copiedMine ? "dk.stack.conflictCopied" : "dk.stack.conflictCopyMine")}
                </Button>
              </div>
            </div>
          ) : null}

          <Panel className="flex min-w-0 flex-1 flex-col gap-4 p-4">
            {!isEdit ? (
              <Field label={t("dk.stack.nameLabel")} help={t("dk.stack.nameHelp")} error={nameError}>
                {(props) => (
                  <Input
                    {...props}
                    value={name}
                    placeholder="demo"
                    autoComplete="off"
                    onChange={(event) => {
                      setName(event.target.value);
                      if (nameError) setNameError(undefined);
                    }}
                  />
                )}
              </Field>
            ) : null}

            <Field label={t("dk.stack.yamlLabel")} help={t("dk.stack.yamlHelp")}>
              {(props) => (
                <CodeEditor
                  id={props.id}
                  value={yaml}
                  onChange={(next) => {
                    setYaml(next);
                    if (validation.kind !== "idle" && validation.kind !== "conflict") setValidation({ kind: "idle" });
                  }}
                  ariaLabel={t("dk.stack.yamlLabel")}
                  ariaDescribedBy={props["aria-describedby"]}
                  ariaInvalid={validation.kind === "invalid" || validation.kind === "conflict"}
                  errorLine={errorLine}
                  minRows={18}
                  className="min-h-80 flex-1"
                />
              )}
            </Field>
          </Panel>

          <div aria-live="polite" className="min-h-6">
            {validation.kind === "working" ? (
              <Panel className="px-4 py-3 text-sm text-ink-2">
                {t(validation.mode === "validate" ? "dk.stack.validating" : "dk.stack.saving")}
              </Panel>
            ) : validation.kind === "valid" || validation.kind === "saved" ? (
              <div role="status" className="flex items-center gap-2 rounded-lg border border-ok-line bg-ok-soft px-4 py-3 text-sm font-medium text-ok">
                <CheckCircle2 size={16} aria-hidden="true" className="shrink-0" />
                <span>{validation.message}</span>
              </div>
            ) : validation.kind === "invalid" ? (
              <div role="alert" className="flex flex-col gap-2 rounded-lg border border-error-line bg-error-soft px-4 py-3 text-sm text-error">
                <p className="flex items-center gap-2 font-semibold">
                  <CircleX size={16} aria-hidden="true" className="shrink-0" />
                  <span>{validation.message}</span>
                </p>
                {validation.issues.length ? (
                  <ul className="list-disc space-y-1 pl-6 text-ink">
                    {validation.issues.map((issue, idx) => (
                      <li key={`${issue.line ?? "x"}-${idx}`}>
                        {issue.line !== undefined ? t("dk.stack.errorLine", { line: issue.line, message: issue.message }) : issue.message}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {deployTarget ? (
        <StackDeployDialog
          name={deployTarget}
          onClose={(changed) => {
            const target = deployTarget;
            setDeployTarget(undefined);
            if (changed) navigate(`/docker/stacks/${encodeURIComponent(target)}`);
          }}
        />
      ) : null}

      {leaveTarget ? (
        <Dialog
          title={t("dk.stack.unsavedTitle")}
          role="alertdialog"
          onClose={() => setLeaveTarget(undefined)}
          footer={
            <>
              <Button type="button" onClick={() => setLeaveTarget(undefined)}>
                {t("dk.stack.unsavedStay")}
              </Button>
              <Button
                type="button"
                variant="danger"
                onClick={() => {
                  const dest = leaveTarget;
                  setLeaveTarget(undefined);
                  navigate(dest);
                }}
              >
                {t("dk.stack.unsavedLeave")}
              </Button>
            </>
          }
        >
          <p className="text-sm text-ink-2">{t("dk.stack.unsavedBody")}</p>
        </Dialog>
      ) : null}
    </div>
  );
}
