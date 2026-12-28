/**
 * One project of Ansible (`/ansible/:project`, spec 0109, T039): the
 * environment and its parts in tabs, both in the address. A project whose
 * folder is gone, one without an inventory and one that is not in the list
 * each say so, with the way out.
 */
import { useState } from "react";
import { ArrowLeft, FileX, RefreshCw, SearchX } from "lucide-react";
import { Link, useLocation, useRoute } from "wouter";
import { ActionText, enter, PageHeader } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Field, Select } from "../../components/ui/field.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { TabPanel, Tabs, useTabsId } from "../../components/ui/tabs.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { useUrlState } from "../../lib/url.ts";
import { Meta } from "../proxmox/Meta.tsx";
import { CALLS, PROJECT_TABS, type AnsibleCalls, type ProjectTab } from "./ansible.ts";
import { DoctorTab } from "./DoctorTab.tsx";
import { KeysTab } from "./KeysTab.tsx";
import { MachinesTab } from "./MachinesTab.tsx";
import { FolderGone, ReadFailure, useRead } from "./parts.tsx";
import { ProjectDialog } from "./ProjectDialog.tsx";
import { RemoveDialog } from "./RemoveDialog.tsx";
import { SecretsTab } from "./SecretsTab.tsx";

const ICONS: Record<ProjectTab, string> = { machines: "host", secrets: "secrets", keys: "key", doctor: "doctor" };
/** What only one tab or one environment understands leaves the address with it. */
const OWN = { group: null, host: null, secret: null, filter: null };

interface ProjectPageProps {
  /** The project to show; without it, the one of the address. */
  project?: string;
  calls?: AnsibleCalls;
}

export function ProjectPage({ project: given, calls = CALLS }: ProjectPageProps) {
  const { t } = useI18n();
  const url = useUrlState();
  const [, navigate] = useLocation();
  const tabs = useTabsId();
  const [, params] = useRoute<{ project: string }>("/ansible/:project");
  const name = given ?? decodeURIComponent(params?.project ?? "");
  const [asked, setAsked] = useState<"point" | "remove">();
  const resource = useRead(() => calls.read(name, "project"), [name]);
  const detail = resource.data?.project;
  const tab = PROJECT_TABS.find((entry) => entry === url.get("tab")) ?? "machines";
  const environments = detail?.environments.map((entry) => entry.name) ?? [];
  const environment = environments.find((entry) => entry === url.get("env")) ?? environments[0];
  const target = { project: name, environment: environment ?? "" };
  // The keys and the checks are of the whole project.
  const choosing = tab === "machines" || tab === "secrets";
  const back = (variant?: "primary") => (
    <Button asChild variant={variant}>
      <Link href="/ansible">
        <ArrowLeft size={16} aria-hidden="true" />
        {variant ? t("ans.back") : <ActionText>{t("ans.back")}</ActionText>}
      </Link>
    </Button>
  );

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
        actions={back()}
      />
      {resource.failed && !detail ? (
        resource.refusal?.code === "not_found" ? (
          <EmptyNote icon={SearchX} title={t("ans.notFound")} body={t("ans.notFoundBody", { name })} className="max-w-none" action={back("primary")} />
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
      ) : (
        <>
          <div style={enter(1)} className="enter-rise flex min-w-0 flex-wrap items-end gap-x-6 gap-y-3">
            <div className="min-w-0 flex-1 basis-96 max-sm:basis-full">
              <Tabs base={tabs} label={t("ans.tabs", { name })} value={tab} items={PROJECT_TABS.map((entry) => ({ id: entry, label: t(`ans.tab.${entry}`), href: url.href({ ...OWN, tab: entry === "machines" ? null : entry }), icon: conceptIcon(ICONS[entry]) }))} />
            </div>
            {choosing && environment ? (
              <Field label={t("ans.environment")} reserve={false} className="w-56 max-sm:w-full">
                {(tie) => (
                  <Select {...tie} value={environment} onChange={(event) => url.set({ ...OWN, env: event.target.value })}>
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
          <TabPanel base={tabs} value={tab}>
            {tab === "doctor" ? (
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
            ) : tab === "secrets" ? (
              <SecretsTab key={environment} target={target} calls={calls} />
            ) : (
              <MachinesTab key={environment} target={target} calls={calls} />
            )}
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
