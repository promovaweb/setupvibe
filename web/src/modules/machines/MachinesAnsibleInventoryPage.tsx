/**
 * Export selected machines to an Ansible project inventory
 * (`/machines/ansible-inventory`, spec 0119, T045, AC-027).
 *
 * Loads Ansible projects, environments and groups from the existing Ansible
 * API endpoints, previews the unified diff via `InventoryDiff`, and writes
 * only after confirmation using identical `command`, `args` and `options`.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, FileDiff, Play, Waypoints } from "lucide-react";
import { Link } from "wouter";
import { InventoryDiff } from "../../components/machines/InventoryDiff.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { readHistoryState } from "../../lib/location.ts";
import type { AnsibleGroup, MachineInventoryPlanData, MachineInventoryResultData } from "../../lib/types.ts";
import { CALLS as ANSIBLE } from "../ansible/calls.ts";
import { extractPlanData, followToEnd } from "./model.ts";
import "./messages.ts";

function collectGroupNames(groups: readonly AnsibleGroup[], acc = new Set<string>()): string[] {
  for (const g of groups) {
    if (g.name && g.name !== "all") acc.add(g.name);
    if (Array.isArray(g.children) && g.children.length > 0) collectGroupNames(g.children, acc);
  }
  return [...acc].sort();
}

export function MachinesAnsibleInventoryPage() {
  const { t } = useI18n();
  const state = readHistoryState();
  const initialSelected = Array.isArray(state?.selected)
    ? state.selected.filter((x): x is string => typeof x === "string")
    : [];

  const [targets, setTargets] = useState<string[]>(initialSelected);
  const projectsData = useResource(() => ANSIBLE.projects(), []);
  const machinesData = useResource(() => api.machines(), []);

  const projects = projectsData.data?.projects ?? [];

  const [project, setProject] = useState("");
  const [environment, setEnvironment] = useState("");
  const [group, setGroup] = useState("");
  const [customGroup, setCustomGroup] = useState("");
  const [createGroup, setCreateGroup] = useState(false);
  const [updateExisting, setUpdateExisting] = useState(false);
  const [withKeyPath, setWithKeyPath] = useState(false);
  const [groups, setGroups] = useState<string[]>([]);

  const [planning, setPlanning] = useState(false);
  const [planId, setPlanId] = useState<string | null>(null);
  const [plan, setPlan] = useState<MachineInventoryPlanData | null>(null);
  const [plannedOptions, setPlannedOptions] = useState<Record<string, string | true> | null>(null);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<MachineInventoryResultData | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const gone = useRef(new AbortController());

  useEffect(() => {
    const controller = new AbortController();
    gone.current = controller;
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (targets.length === 0 && machinesData.data?.machines.length) {
      setTargets(machinesData.data.machines.map((m) => m.name));
    }
  }, [machinesData.data, targets.length]);

  useEffect(() => {
    if (!project && projects.length > 0) {
      const first = projects[0]!;
      setProject(first.name);
      if (first.environments.length > 0) setEnvironment(first.environments[0]!);
    }
  }, [projects, project]);

  const activeProject = useMemo(() => projects.find((p) => p.name === project), [projects, project]);
  const environments = activeProject?.environments ?? [];

  useEffect(() => {
    if (activeProject && !environments.includes(environment)) {
      setEnvironment(environments[0] ?? "");
    }
  }, [activeProject, environments, environment]);

  useEffect(() => {
    if (!project || !environment) {
      setGroups([]);
      return;
    }
    let stale = false;
    ANSIBLE.read(project, "inventory", { environment }).then(
      (inv) => {
        if (stale) return;
        const names = collectGroupNames(inv.groups ?? []);
        setGroups(names);
        if (!group && names.length > 0) setGroup(names[0]!);
      },
      () => {
        if (!stale) setGroups([]);
      },
    );
    return () => {
      stale = true;
    };
  }, [project, environment]);

  const effectiveGroup = createGroup && customGroup.trim() ? customGroup.trim() : group || "ungrouped";

  const buildOptions = (): Record<string, string | true> => {
    const opts: Record<string, string | true> = {
      project,
      environment,
      group: effectiveGroup,
      yes: true,
    };
    if (createGroup) opts["create-group"] = true;
    if (updateExisting) opts["update-existing"] = true;
    if (withKeyPath) opts["with-key-path"] = true;
    return opts;
  };

  const requestPlan = async () => {
    if (!project || !environment || targets.length === 0) return;
    setPlanning(true);
    setErrorMsg(null);
    setResult(null);
    setPlan(null);
    setPlanId(null);
    const options = buildOptions();
    try {
      const planned = await api.plan({
        command: ["machines", "ansible-inventory"],
        args: targets,
        options,
      });
      setPlanId(planned.id);
      setPlannedOptions(options);
      const extracted = extractPlanData<MachineInventoryPlanData>(planned);
      if (extracted && Array.isArray(extracted.entries)) {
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

  const confirmWrite = async () => {
    if (!planId || !plannedOptions || targets.length === 0) return;
    setRunning(true);
    setErrorMsg(null);
    try {
      const started = await api.run(
        { command: ["machines", "ansible-inventory"], args: targets, options: plannedOptions },
        planId,
      );
      const finished = await followToEnd(started, gone.current.signal);
      if (gone.current.signal.aborted) return;
      const answered = (finished.result?.data as { result?: MachineInventoryResultData } | undefined)?.result;
      if (answered) {
        setResult(answered);
      } else if (finished.status === "succeeded") {
        setResult({
          project,
          environment,
          group: effectiveGroup,
          applied: true,
          linked: targets.length,
          warning: null,
          entries: plan?.entries ?? [],
        });
      } else {
        setErrorMsg(finished.result?.error?.message || t("mach.unavailableBody"));
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : t("mach.unavailableBody"));
    } finally {
      setRunning(false);
    }
  };

  return (
    <>
      <PageHeader
        title={t("mach.inv.title")}
        description={t("mach.inv.sub")}
        icon={Waypoints}
        actions={
          <Button variant="outline" asChild>
            <Link href="/machines">
              <ArrowLeft size={16} aria-hidden="true" />
              {t("mach.backList")}
            </Link>
          </Button>
        }
      />

      {projectsData.loading || machinesData.loading ? (
        <Skeleton className="h-56 max-w-xl" />
      ) : targets.length === 0 ? (
        <EmptyNote
          className="max-w-none"
          icon={Waypoints}
          title={t("mach.inv.noSelectionTitle")}
          body={t("mach.inv.noSelectionBody")}
          action={
            <Button variant="primary" asChild>
              <Link href="/machines">{t("mach.backList")}</Link>
            </Button>
          }
        />
      ) : projects.length === 0 ? (
        <EmptyNote
          className="max-w-none"
          icon={Waypoints}
          title={t("mach.inv.noProjectsTitle")}
          body={t("mach.inv.noProjectsBody")}
          action={
            <Button variant="primary" asChild>
              <Link href="/ansible">{t("mach.inv.openAnsible")}</Link>
            </Button>
          }
        />
      ) : (
        <div style={enter(1)} className="enter-rise flex max-w-xl flex-col gap-4">
          <Panel aria-labelledby="sv-mach-inv-form">
            <PanelHeader id="sv-mach-inv-form" title={t("mach.inv.formTitle")} icon={Waypoints} />
            <div className="flex flex-col gap-4 p-4">
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted">{t("mach.inv.machinesLabel")}</span>
                <p className="font-mono text-sm text-ink">{targets.join(", ")}</p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label={t("mach.inv.projectLabel")}>
                  {(props) => (
                    <Select
                      {...props}
                      value={project}
                      onChange={(e) => {
                        setProject(e.target.value);
                        setPlan(null);
                      }}
                      disabled={planning || running}
                    >
                      {projects.map((p) => (
                        <option key={p.name} value={p.name}>
                          {p.name}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>

                <Field label={t("mach.inv.envLabel")}>
                  {(props) => (
                    <Select
                      {...props}
                      value={environment}
                      onChange={(e) => {
                        setEnvironment(e.target.value);
                        setPlan(null);
                      }}
                      disabled={planning || running || environments.length === 0}
                    >
                      {environments.map((env) => (
                        <option key={env} value={env}>
                          {env}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              </div>

              <Field label={t("mach.inv.groupLabel")} help={t("mach.inv.groupHelp")}>
                {(props) => (
                  <Select
                    {...props}
                    value={group}
                    onChange={(e) => {
                      setGroup(e.target.value);
                      setPlan(null);
                    }}
                    disabled={planning || running || (createGroup && Boolean(customGroup.trim()))}
                  >
                    <option value="ungrouped">ungrouped</option>
                    {groups.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>

              <SwitchRow
                label={t("mach.inv.createGroup")}
                help={t("mach.inv.createGroupHelp")}
                checked={createGroup}
                onCheckedChange={(checked) => {
                  setCreateGroup(checked);
                  setPlan(null);
                }}
                disabled={planning || running}
              />

              {createGroup ? (
                <Field label={t("mach.inv.groupCustom")}>
                  {(props) => (
                    <Input
                      {...props}
                      value={customGroup}
                      onChange={(e) => {
                        setCustomGroup(e.target.value);
                        setPlan(null);
                      }}
                      disabled={planning || running}
                      className="font-mono"
                    />
                  )}
                </Field>
              ) : null}

              <SwitchRow
                label={t("mach.inv.updateExisting")}
                help={t("mach.inv.updateExistingHelp")}
                checked={updateExisting}
                onCheckedChange={(checked) => {
                  setUpdateExisting(checked);
                  setPlan(null);
                }}
                disabled={planning || running}
              />

              <SwitchRow
                label={t("mach.inv.withKeyPath")}
                help={t("mach.inv.withKeyPathHelp")}
                checked={withKeyPath}
                onCheckedChange={(checked) => {
                  setWithKeyPath(checked);
                  setPlan(null);
                }}
                disabled={planning || running}
              />

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Button
                  type="button"
                  variant="primary"
                  busy={planning}
                  disabled={running || !project || !environment}
                  onClick={() => void requestPlan()}
                >
                  <FileDiff size={16} aria-hidden="true" />
                  {t("mach.inv.planBtn")}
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
              <AlertDescription>{t("mach.inv.running")}</AlertDescription>
            </Alert>
          ) : null}

          {result ? (
            <Alert variant="default" role="status">
              <AlertDescription>
                {t("mach.inv.done", { linked: String(result.linked) })}
                {result.warning ? ` — ${result.warning}` : ""}
              </AlertDescription>
            </Alert>
          ) : null}

          {plan ? (
            <>
              <InventoryDiff plan={plan} />
              {!result ? (
                <div>
                  <Button type="button" variant="primary" busy={running} onClick={() => void confirmWrite()}>
                    <Play size={16} aria-hidden="true" />
                    {t("mach.inv.writeBtn")}
                  </Button>
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      )}
    </>
  );
}
