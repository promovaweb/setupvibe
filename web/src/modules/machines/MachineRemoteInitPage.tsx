/**
 * Remote SetupVibe init page (`/machines/:name/remote-init`, spec 0119, T045, AC-027).
 *
 * Configures working Linux user, local `.pub` key path (never a private key),
 * account mode (new key-only account with `--nopasswd` or adopt existing),
 * and optional `--reinstall`. Shows a CLI command card for creating a new
 * account with interactive terminal credential (never accepted on the web).
 * Plans and confirms with identical `command`, `args` and `options`, never
 * sending `sudo_secret`.
 */
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ListChecks, Network, Play, RefreshCw, Rocket, Server, ShieldAlert, Terminal, TriangleAlert } from "lucide-react";
import { Link, useParams } from "wouter";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { CliCommandCard } from "../../components/tailscale/CliCommandCard.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { Panel, PanelHeader, Segmented, Skeleton } from "../../components/ui/misc.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { MachineRemoteInitPlanData, MachineRemoteInitResultData } from "../../lib/types.ts";
import { decodeSegment } from "../../lib/url.ts";
import { extractPlanData, followToEnd, isValidUser, runStateTone, useMachineDetail } from "./model.ts";
import "./messages.ts";

type AccountMode = "nopasswd" | "adopt";

export function MachineRemoteInitPage() {
  const { t } = useI18n();
  const { name: rawName } = useParams<{ name: string }>();
  const name = decodeSegment(rawName);
  const detail = useMachineDetail(name);
  const keysData = useResource(() => api.machineKeys(), []);

  const keys = keysData.data?.keys ?? [];
  const [user, setUser] = useState("dev");
  const [userErr, setUserErr] = useState<string | undefined>(undefined);
  const [mode, setMode] = useState<AccountMode>("nopasswd");
  const [sshKeyPath, setSshKeyPath] = useState("");
  const [reinstall, setReinstall] = useState(false);

  const [planning, setPlanning] = useState(false);
  const [planId, setPlanId] = useState<string | null>(null);
  const [plan, setPlan] = useState<MachineRemoteInitPlanData | null>(null);
  const [plannedOptions, setPlannedOptions] = useState<Record<string, string | true> | null>(null);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<MachineRemoteInitResultData | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const gone = useRef(new AbortController());

  useEffect(() => {
    const controller = new AbortController();
    gone.current = controller;
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!sshKeyPath && keys.length > 0) {
      setSshKeyPath(keys[0]!.publicPath);
    }
  }, [keys, sshKeyPath]);

  const buildOptions = (): Record<string, string | true> => {
    const opts: Record<string, string | true> = {
      user: user.trim(),
      yes: true,
    };
    if (sshKeyPath) opts["ssh-key"] = sshKeyPath;
    if (mode === "nopasswd") opts.nopasswd = true;
    if (reinstall) opts.reinstall = true;
    return opts;
  };

  const requestPlan = async () => {
    if (!isValidUser(user)) {
      setUserErr(t("mach.ri.userErr"));
      return;
    }
    setUserErr(undefined);
    setPlanning(true);
    setErrorMsg(null);
    setResult(null);
    setPlan(null);
    setPlanId(null);
    const options = buildOptions();
    try {
      const planned = await api.plan({
        command: ["machines", "remote-init"],
        args: [name],
        options,
      });
      setPlanId(planned.id);
      setPlannedOptions(options);
      const extracted = extractPlanData<MachineRemoteInitPlanData>(planned);
      if (extracted && extracted.machine) {
        setPlan(extracted);
      } else if (planned.status === "failed") {
        setErrorMsg(planned.result?.error?.message || t("mach.unavailableBody"));
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : t("mach.unavailableBody"));
    } finally {
      setPlanning(false);
    }
  };

  const confirmInstall = async () => {
    if (!planId || !plannedOptions || !plan || plan.action !== "install") return;
    setRunning(true);
    setErrorMsg(null);
    try {
      const started = await api.run(
        { command: ["machines", "remote-init"], args: [name], options: plannedOptions },
        planId,
      );
      const finished = await followToEnd(started, gone.current.signal);
      if (gone.current.signal.aborted) return;
      const answered = (finished.result?.data as { result?: MachineRemoteInitResultData } | undefined)?.result;
      if (answered) {
        setResult(answered);
      } else if (finished.status === "failed") {
        setErrorMsg(finished.result?.error?.message || t("mach.unavailableBody"));
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : t("mach.unavailableBody"));
    } finally {
      setRunning(false);
    }
  };

  // The terminal command of the API already names the edition of the service.
  const cli = (detail.terminal ?? "setupvibe machines ssh").split(" machines ssh")[0];
  const cliInteractiveCmd = `${cli} machines remote-init ${name} --user ${user.trim() || "dev"} --password-stdin --yes`;
  const systemLabel = plan?.system
    ? plan.system.name || [plan.system.id, plan.system.version].filter(Boolean).join(" ")
    : "—";

  return (
    <>
      <PageHeader
        title={t("mach.ri.title", { name })}
        description={t("mach.ri.sub")}
        icon={Rocket}
        actions={
          <Button variant="outline" asChild>
            <Link href={`/machines/${encodeURIComponent(name)}`}>
              <ArrowLeft size={16} aria-hidden="true" />
              {t("mach.act.backMachine")}
            </Link>
          </Button>
        }
      />

      {detail.loading ? (
        <Skeleton className="h-56 max-w-xl" />
      ) : detail.errorKind === "forbidden" ? (
        <EmptyNote className="max-w-none" icon={ShieldAlert} title={t("mach.forbiddenTitle")} body={t("mach.forbiddenBody")} />
      ) : detail.errorKind === "unavailable" ? (
        <EmptyNote
          className="max-w-none"
          icon={TriangleAlert}
          title={t("mach.unavailableTitle")}
          body={t("mach.unavailableBody")}
          action={
            <Button type="button" variant="outline" onClick={detail.reload}>
              <RefreshCw size={16} aria-hidden="true" />
              {t("app.retry")}
            </Button>
          }
        />
      ) : detail.errorKind === "not-found" || !detail.machine ? (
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
        <div style={enter(1)} className="enter-rise flex max-w-xl flex-col gap-4">
          <Panel aria-labelledby="sv-mach-ri-form">
            <PanelHeader id="sv-mach-ri-form" title={t("mach.ri.formTitle")} icon={Rocket} />
            <div className="flex flex-col gap-4 p-4">
              <Field label={t("mach.ri.userLabel")} help={t("mach.ri.userHelp")} error={userErr}>
                {(props) => (
                  <Input
                    {...props}
                    value={user}
                    onChange={(e) => {
                      setUser(e.target.value);
                      setUserErr(undefined);
                      setPlan(null);
                    }}
                    disabled={planning || running}
                    className="font-mono"
                  />
                )}
              </Field>

              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-ink">{t("mach.ri.modeLabel")}</span>
                <Segmented
                  label={t("mach.ri.modeLabel")}
                  value={mode}
                  onChange={(v) => {
                    setMode(v as AccountMode);
                    setPlan(null);
                  }}
                  options={[
                    { value: "nopasswd", label: t("mach.ri.modeNopasswd") },
                    { value: "adopt", label: t("mach.ri.modeAdopt") },
                  ]}
                />
              </div>

              <Field label={t("mach.ri.keyLabel")} help={t("mach.ri.keyHelp")}>
                {(props) => (
                  <Select
                    {...props}
                    value={sshKeyPath}
                    onChange={(e) => {
                      setSshKeyPath(e.target.value);
                      setPlan(null);
                    }}
                    disabled={planning || running}
                  >
                    <option value="">{t("mach.ri.keyNone")}</option>
                    {keys.map((k) => (
                      <option key={k.publicPath} value={k.publicPath}>
                        {k.name} ({k.publicPath})
                      </option>
                    ))}
                  </Select>
                )}
              </Field>

              <SwitchRow
                label={t("mach.ri.reinstallLabel")}
                help={t("mach.ri.reinstallHelp")}
                checked={reinstall}
                onCheckedChange={(checked) => {
                  setReinstall(checked);
                  setPlan(null);
                }}
                disabled={planning || running}
              />

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Button type="button" variant="primary" busy={planning} disabled={running} onClick={() => void requestPlan()}>
                  <ListChecks size={16} aria-hidden="true" />
                  {t("mach.ri.planBtn")}
                </Button>
              </div>
            </div>
          </Panel>

          {errorMsg ? (
            <Alert variant="warning" role="alert">
              <AlertDescription>{errorMsg}</AlertDescription>
            </Alert>
          ) : null}

          {running ? (
            <Alert variant="default" role="status">
              <AlertDescription>{t("mach.ri.running", { name })}</AlertDescription>
            </Alert>
          ) : null}

          {plan ? (
            <Panel aria-labelledby="sv-mach-ri-plan">
              <PanelHeader id="sv-mach-ri-plan" title={t("mach.ri.planTitle")} icon={ListChecks}>
                <StatusBadge tone={plan.action === "install" ? "ok" : "warn"}>
                  {t(`mach.ri.action.${plan.action}`)}
                </StatusBadge>
              </PanelHeader>
              <div className="flex flex-col gap-3 p-4" aria-live="polite">
                <p className="text-sm text-ink-2">{plan.message}</p>
                <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
                  <div>
                    <dt className="text-muted">{t("mach.detail.system")}</dt>
                    <dd className="font-mono text-ink">{systemLabel}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">sudo</dt>
                    <dd className="text-ink">{t(`mach.ts.sudo.${plan.sudo}`)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">{t("mach.ri.userLabel")}</dt>
                    <dd className="font-mono text-ink">{plan.user}</dd>
                  </div>
                </dl>

                {plan.steps.length > 0 ? (
                  <div className="flex flex-col gap-1">
                    <span className="text-xs font-medium text-muted">{t("mach.ri.stepsTitle")}</span>
                    <ul className="list-disc pl-5 text-sm text-ink-2">
                      {plan.steps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {plan.reason === "sudo" && plan.hint ? (
                  <div className="flex flex-col gap-2 rounded-md border border-rule bg-well p-3">
                    <div className="flex items-center gap-2 text-sm font-medium text-ink">
                      <Terminal size={15} aria-hidden="true" className="shrink-0 text-ink-2" />
                      <span>{t("mach.ts.sudoTerminalTitle")}</span>
                    </div>
                    <p className="text-sm text-ink-2">{t("mach.ts.sudoTerminalDesc")}</p>
                    <CopyCommand command={plan.hint} />
                  </div>
                ) : plan.hint ? (
                  <p className="font-mono text-xs text-ink-2">{plan.hint}</p>
                ) : null}

                {plan.action === "install" && !result ? (
                  <div className="pt-2">
                    <Button type="button" variant="primary" busy={running} onClick={() => void confirmInstall()}>
                      <Play size={16} aria-hidden="true" />
                      {t("mach.ri.confirmBtn")}
                    </Button>
                  </div>
                ) : null}
              </div>
            </Panel>
          ) : null}

          {result ? (
            <Panel aria-labelledby="sv-mach-ri-result">
              <PanelHeader id="sv-mach-ri-result" title={t("mach.ri.done")} icon={Rocket}>
                <StatusBadge tone={runStateTone(result.state)}>
                  {t(`mach.runs.state.${result.state}`)}
                </StatusBadge>
              </PanelHeader>
              <div className="flex flex-col gap-3 p-4">
                <p className="text-sm text-ink-2">{result.message}</p>
                {result.next ? <CopyCommand command={result.next} /> : null}
                <div>
                  <Button variant="outline" asChild>
                    <Link href={`/machines/${encodeURIComponent(name)}/tailscale`}>
                      <Network size={16} aria-hidden="true" />
                      {t("mach.ri.nextTailscale")}
                    </Link>
                  </Button>
                </div>
              </div>
            </Panel>
          ) : null}

          <CliCommandCard
            title={t("mach.ri.cliTitle")}
            description={t("mach.ri.cliDesc")}
            command={cliInteractiveCmd}
          />
        </div>
      )}
    </>
  );
}
