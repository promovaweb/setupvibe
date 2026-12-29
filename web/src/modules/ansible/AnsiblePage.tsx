/**
 * The projects of Ansible of this machine (`/ansible`, spec 0109, T039): a
 * grid of the full width with the path, the environments and whether the keys
 * open the secrets; the whole row opens the project. On a phone, cards. The
 * state of the keys comes from a read of each project, after the list.
 */
import { useMemo, useState } from "react";
import { EllipsisVertical, FolderSearch, Plus, Trash2 } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, GridSkeleton, type GridColumn } from "../../components/data/DataGrid.tsx";
import { enter, PageHeader } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge, type Tone } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { DropdownMenu, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { useI18n, type Translate } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { AnsibleKey, AnsibleProject } from "../../lib/types.ts";
import { Meta } from "../proxmox/Meta.tsx";
import { CALLS, type AnsibleCalls } from "./ansible.ts";
import { CARD_LINK, GRID_MENU, ReadFailure, usePhone, useRead } from "./parts.tsx";
import { ProjectDialog } from "./ProjectDialog.tsx";
import { RemoveDialog } from "./RemoveDialog.tsx";
import { projectHref } from "./routes.ts";

/** The keys of a project in one badge, by the worst of them. */
export function keysSummary(keys: readonly AnsibleKey[], t: Translate): { tone: Tone; text: string } {
  const named = (wanted: (key: AnsibleKey) => boolean) => keys.filter(wanted).map((key) => key.environment).join(", ");
  const pending = named((key) => key.rotationPending);
  if (pending) return { tone: "error", text: t("ans.k.pendingIn", { names: pending }) };
  const wrong = named((key) => key.state === "wrong");
  if (wrong) return { tone: "error", text: t("ans.k.wrongIn", { names: wrong }) };
  const missing = named((key) => key.state === "missing");
  if (missing) return { tone: "error", text: t("ans.k.missingIn", { names: missing }) };
  if (!keys.some((key) => key.stored)) return { tone: "off", text: t("ans.k.noKey") };
  return { tone: "ok", text: t("ans.k.allOk") };
}

export function AnsiblePage({ calls = CALLS }: { calls?: AnsibleCalls }) {
  const { t } = useI18n();
  const phone = usePhone();
  const [asked, setAsked] = useState<{ kind: "add" } | { kind: "remove"; name: string }>();
  const list = useRead(() => calls.projects(), []);
  const projects = list.data?.projects;
  const present = projects?.filter((project) => project.exists).map((project) => project.name) ?? [];
  // A project whose keys cannot be read keeps its row: only the badge says it.
  const keys = useResource(async () => Object.fromEntries(await Promise.all(present.map((name) => calls.read(name, "keys").then((answer) => [name, answer.keys] as const, () => [name, null] as const)))), [present.join("\n"), projects]);

  const label = t("ans.title");
  const state = (project: AnsibleProject) => {
    if (!project.exists) return <StatusBadge tone="error">{t("ans.k.gone")}</StatusBadge>;
    const rows = keys.data?.[project.name];
    if (rows === undefined) return <Skeleton className="h-5 w-28" />;
    if (rows === null) return <StatusBadge tone="warn">{t("ans.k.error")}</StatusBadge>;
    const { tone, text } = keysSummary(rows, t);
    return <StatusBadge tone={tone} className="max-sm:whitespace-normal">{text}</StatusBadge>;
  };
  const environments = (project: AnsibleProject) => (project.environments.length ? <Meta items={project.environments} /> : <span className="text-ink-2">{t("ans.noEnvironment")}</span>);
  const menu = (project: AnsibleProject) => (
    <DropdownMenu label={t("mod.actionsOf", { name: project.name })} trigger={<EllipsisVertical size={16} aria-hidden="true" />} items={[{ label: t("ans.takeOut"), icon: Trash2, onSelect: () => setAsked({ kind: "remove", name: project.name }) }]} />
  );
  const columns = useMemo<GridColumn<AnsibleProject>[]>(
    () => [
      { id: "name", header: "ID", accessorKey: "name", cell: (cell) => <span className="inline-block min-w-32 wrap-anywhere">{cell.row.original.name}</span> },
      { id: "path", header: t("ans.path"), accessorKey: "path", grow: true, cell: (cell) => <span className="font-mono text-code wrap-anywhere">{cell.row.original.path}</span> },
      { id: "environments", header: t("ans.environments"), accessorFn: (project) => project.environments.join(" "), nowrap: true, cell: (cell) => environments(cell.row.original) },
      { id: "keys", header: t("ans.keys"), enableSorting: false, cell: (cell) => state(cell.row.original) },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, keys.data],
  );
  const add = (
    <Button variant="primary" onClick={() => setAsked({ kind: "add" })}>
      <Plus size={16} aria-hidden="true" />
      {t("ans.add")}
    </Button>
  );
  const close = (changed: boolean) => {
    setAsked(undefined);
    if (changed) list.reload();
  };

  return (
    <>
      <PageHeader title={t("tab.ansible")} description={t("sub.ansible")} icon={conceptIcon("ansible")} actions={projects?.length ? add : undefined} />
      <div style={enter(1)} className="enter-rise min-w-0">
        {list.failed && !projects ? (
          <ReadFailure refusal={list.refusal} message={t("ans.readError")} onRetry={list.reload} />
        ) : (
          <RegionState
            loading={list.loading}
            failed={list.failed}
            ready={projects !== undefined}
            empty={projects?.length === 0}
            skeleton={<GridSkeleton columns={4} rows={4} />}
            error={t("ans.readError")}
            errorHint={t("ans.readErrorHint")}
            onRetry={list.reload}
            whenEmpty={<EmptyNote icon={FolderSearch} title={t("ans.none")} body={t("ans.noneBody")} className="max-w-none" action={add} />}
          >
            {phone ? (
              <ul aria-label={label} className="flex flex-col rounded-lg border border-rule bg-raised">
                {(projects ?? []).map((project) => (
                  <li key={project.name} className="relative flex items-start justify-between gap-2 border-b border-rule px-4 py-3 last:border-b-0">
                    <div className="flex min-w-0 flex-col items-start gap-1.5">
                      <Link href={projectHref(project.name)} className={CARD_LINK}>
                        {project.name}
                      </Link>
                      <span className="font-mono text-code wrap-anywhere text-ink-2">{project.path}</span>
                      <div className="text-sm">{environments(project)}</div>
                      {state(project)}
                    </div>
                    <div className="relative z-10 shrink-0">{menu(project)}</div>
                  </li>
                ))}
              </ul>
            ) : (
              <DataGrid<AnsibleProject> className={GRID_MENU} label={label} columns={columns} rows={projects ?? []} rowId={(project) => project.name} href={(project) => projectHref(project.name)} link="name" actions={menu} actionsLabel={t("mod.actions")} />
            )}
          </RegionState>
        )}
      </div>
      {asked?.kind === "add" ? <ProjectDialog onClose={close} /> : null}
      {asked?.kind === "remove" ? <RemoveDialog removal={{ kind: "project", name: asked.name }} onClose={close} /> : null}
    </>
  );
}
