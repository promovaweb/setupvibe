/**
 * One project of Ansible (`/ansible/:project/:environment/:tab`, spec 0109,
 * T039, and spec 0111): the environment and its parts in tabs, both in the
 * path. Without them the project opens on the machines of its first
 * environment. A project whose folder is gone, one without an inventory, one
 * that is not in the list and an environment or a part that does not exist
 * each say so, with the way out.
 */
import { useState, type ReactNode } from "react";
import { ArrowLeft, Blocks, FileX, LayoutTemplate, ListChecks, Package, RefreshCw, Wrench, type LucideIcon } from "lucide-react";
import { Link, Redirect, useLocation, useRoute } from "wouter";
import { ActionText, enter, PageHeader } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Field, Select } from "../../components/ui/field.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { TabPanel, Tabs, useTabsId } from "../../components/ui/tabs.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { decodeSegment } from "../../lib/url.ts";
import { Meta } from "../proxmox/Meta.tsx";
import { CALLS, type AnsibleCalls } from "./ansible.ts";
import { DoctorTab } from "./DoctorTab.tsx";
import { GalaxyTab } from "./GalaxyTab.tsx";
import { HistoryTab } from "./HistoryTab.tsx";
import { KeysTab } from "./KeysTab.tsx";
import { LintTab } from "./LintTab.tsx";
import { MachinesTab } from "./MachinesTab.tsx";
import { ModulesTab } from "./ModulesTab.tsx";
import { FolderGone, ReadFailure, usePhone } from "./parts.tsx";
import { Missing, MissingEnvironment, MissingProject, usePlace } from "./place.tsx";
import { PlaybooksTab } from "./PlaybooksTab.tsx";
import { ProjectDialog } from "./ProjectDialog.tsx";
import { RemoveDialog } from "./RemoveDialog.tsx";
import { isTool, MAIN_TABS, NONE, PROJECT_ROUTE, PROJECT_TABS, projectHref, tabHref, TOOL_TABS, type ProjectTab, type ToolTab } from "./routes.ts";
import { SecretsTab } from "./SecretsTab.tsx";
import { TemplatesTab } from "./TemplatesTab.tsx";

const ICONS: Record<Exclude<ProjectTab, ToolTab>, string> = { machines: "host", secrets: "secrets", keys: "key", doctor: "doctor", playbooks: "checklist", history: "runs" };
const TOOL_ICONS: Record<ToolTab, LucideIcon> = { galaxy: Package, modules: Blocks, lint: ListChecks, templates: LayoutTemplate };

interface ProjectPageProps {
  /** The project to show; without it, the one of the address. */
  project?: string;
  calls?: AnsibleCalls;
}

/** The content of a tool is the panel of its own tab, inside the one of the project; the other parts have only the outer one. */
function ToolPanel({ base, value, children }: { base?: string; value: string; children: ReactNode }) {
  return base ? <TabPanel base={base} value={value}>{children}</TabPanel> : <>{children}</>;
}

export function ProjectPage({ project: given, calls = CALLS }: ProjectPageProps) {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const tabs = useTabsId();
  const tools = useTabsId();
  // Seven tabs beside the environment fit one line without their pictures, and three lines on a phone.
  const tight = usePhone("(max-width: 96rem)");
  const [, params] = useRoute<{ project: string; environment?: string; tab?: string }>(PROJECT_ROUTE);
  const name = given ?? decodeSegment(params?.project);
  const askedEnvironment = decodeSegment(params?.environment);
  const askedTab = decodeSegment(params?.tab);
  const [asked, setAsked] = useState<"point" | "remove">();
  const resource = usePlace(calls, name);
  const detail = resource.data?.project;
  const tab = askedTab ? PROJECT_TABS.find((entry) => entry === askedTab) : "machines";
  const environments = detail?.environments.map((entry) => entry.name) ?? [];
  const known = environments.includes(askedEnvironment);
  // No environment in the address, or the mark of a project that had none.
  const open = !known && (askedEnvironment === "" || askedEnvironment === NONE);
  const environment = known ? askedEnvironment : open ? environments[0] : undefined;
  const target = { project: name, environment: environment ?? "" };
  // The address always says what it shows, so a copied one opens the same screen.
  const full = environment && tab && (open || !askedTab) ? tabHref(target, tab) : undefined;
  // The keys, the checks and the tools are of the whole project; only a template is for the machines of one environment.
  const choosing = tab !== undefined && !["keys", "doctor", "galaxy", "modules", "lint"].includes(tab);
  const shownTab = isTool(tab) ? "tools" : (tab ?? "machines");

  return (
    <>
      <PageHeader
        title={name}
        icon={conceptIcon("ansible")}
        meta={
          detail ? (
            <Meta
              className="text-sm text-ink-2"
              items={[<span className="font-mono text-code wrap-anywhere">{detail.path}</span>, detail.exists && t("ans.playbooks", { n: detail.playbooks.length }), detail.exists && t("ans.roles", { n: detail.roles.length })]}
            />
          ) : undefined
        }
        actions={
          <Button asChild className="pointer-coarse:min-h-11 pointer-coarse:min-w-11">
            <Link href="/ansible">
              <ArrowLeft size={16} aria-hidden="true" />
              <ActionText>{t("ans.back")}</ActionText>
            </Link>
          </Button>
        }
      />
      {full ? <Redirect to={full} replace /> : null}
      {resource.failed && !detail ? (
        resource.refusal?.code === "not_found" ? (
          <MissingProject name={name} />
        ) : (
          <ReadFailure refusal={resource.refusal} message={t("ans.projectError")} onRetry={resource.reload} />
        )
      ) : !detail ? (
        <div role="status" aria-label={t("app.loading")} aria-busy="true" className="skeleton-wait flex flex-col gap-gutter">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : !detail.exists ? (
        <FolderGone path={detail.path} onPoint={() => setAsked("point")} onRemove={() => setAsked("remove")} />
      ) : !known && !open ? (
        <MissingEnvironment target={{ project: name, environment: askedEnvironment }} />
      ) : !tab ? (
        <Missing title={t("ans.noSuchPart")} body={t("ans.noSuchPartBody", { path: askedTab, name })} href={projectHref(name)} action={t("ans.openProject", { name })} />
      ) : (
        <>
          <div style={enter(1)} className="enter-rise flex min-w-0 flex-wrap items-end gap-x-6 gap-y-3">
            <div className="min-w-0 flex-1 basis-96 max-sm:basis-full">
              <Tabs base={tabs} label={t("ans.tabs", { name })} value={shownTab} items={[...MAIN_TABS.map((entry) => ({ id: entry, label: t(`ans.tab.${entry}`), href: tabHref(target, entry), icon: tight ? undefined : conceptIcon(ICONS[entry]) })), { id: "tools", label: t("ans.tab.tools"), href: tabHref(target, TOOL_TABS[0]), icon: tight ? undefined : Wrench }]} />
            </div>
            {choosing && environment ? (
              <Field label={t("ans.environment")} reserve={false} className="w-56 max-sm:w-full">
                {(tie) => (
                  <Select {...tie} value={environment} onChange={(event) => navigate(tabHref({ project: name, environment: event.target.value }, tab))}>
                    {environments.map((entry) => (
                      <option key={entry} value={entry}>
                        {entry}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            ) : null}
          </div>
          <TabPanel base={tabs} value={shownTab}>
            {isTool(tab) ? <Tabs base={tools} label={t("ans.tools", { name })} value={tab} items={TOOL_TABS.map((entry) => ({ id: entry, label: t(`ans.tab.${entry}`), href: tabHref(target, entry), icon: tight ? undefined : TOOL_ICONS[entry] }))} /> : null}
            <ToolPanel base={isTool(tab) ? tools : undefined} value={tab}>
            {tab === "galaxy" ? (
              <GalaxyTab project={name} calls={calls} />
            ) : tab === "modules" ? (
              <ModulesTab target={target} calls={calls} />
            ) : tab === "lint" ? (
              <LintTab target={target} />
            ) : tab === "doctor" ? (
              <DoctorTab project={name} calls={calls} />
            ) : tab === "keys" && environment ? (
              <KeysTab project={name} calls={calls} />
            ) : !environment ? (
              <EmptyNote
                icon={FileX}
                title={t("ans.noInventory")}
                className="max-w-none"
                body={
                  <div className="flex flex-col gap-2">
                    <p>{t("ans.noInventoryBody")}</p>
                    <CopyCommand command={`${detail.path}/inventory/producao/hosts.yml`} />
                  </div>
                }
                action={
                  <Button onClick={resource.reload}>
                    <RefreshCw size={16} aria-hidden="true" />
                    {t("ans.reload")}
                  </Button>
                }
              />
            ) : tab === "templates" ? (
              <TemplatesTab key={environment} target={target} calls={calls} />
            ) : tab === "secrets" ? (
              <SecretsTab key={environment} target={target} calls={calls} />
            ) : tab === "playbooks" ? (
              <PlaybooksTab key={environment} target={target} calls={calls} />
            ) : tab === "history" ? (
              <HistoryTab key={environment} target={target} calls={calls} />
            ) : (
              <MachinesTab key={environment} target={target} calls={calls} />
            )}
            </ToolPanel>
          </TabPanel>
        </>
      )}
      {asked === "point" ? (
        <ProjectDialog
          moving={name}
          onClose={(changed) => {
            setAsked(undefined);
            if (changed) resource.reload();
          }}
        />
      ) : null}
      {asked === "remove" ? (
        <RemoveDialog
          removal={{ kind: "project", name }}
          onClose={(changed) => {
            setAsked(undefined);
            if (changed) navigate("/ansible");
          }}
        />
      ) : null}
    </>
  );
}
