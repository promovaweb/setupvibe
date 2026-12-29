/**
 * What the page of a machine and the page of a secret share (spec 0111, Lote
 * U4): the project and the environment of the address, and what to say when
 * one of them is not there.
 */
import type { ReactNode } from "react";
import { ArrowLeft, FolderX, SearchX, type LucideIcon } from "lucide-react";
import { Link } from "wouter";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleReads } from "../../lib/types.ts";
import { DetailSkeleton } from "../proxmox/DetailSkeleton.tsx";
import type { AnsibleCalls, Target } from "./ansible.ts";
import { ReadFailure, useRead, type Read } from "./parts.tsx";
import { projectHref } from "./routes.ts";

export type Place = Read<AnsibleReads["project"]>;
export const usePlace = (calls: AnsibleCalls, project: string): Place => useRead(() => calls.read(project, "project"), [project]);

interface MissingProps {
  title: string;
  body: ReactNode;
  /** Where to go from here. */
  href: string;
  action: string;
  state?: Record<string, unknown>;
  icon?: LucideIcon;
}

/** Something of the address does not exist: what, and the way back. */
export function Missing({ title, body, href, action, state, icon = SearchX }: MissingProps) {
  return (
    <EmptyNote
      icon={icon}
      title={title}
      body={body}
      className="max-w-none"
      action={
        <Button asChild variant="primary" className="pointer-coarse:min-h-11 pointer-coarse:min-w-11">
          <Link href={href} state={state}>
            <ArrowLeft size={16} aria-hidden="true" />
            {action}
          </Link>
        </Button>
      }
    />
  );
}

export function MissingProject({ name }: { name: string }) {
  const { t } = useI18n();
  return <Missing title={t("ans.notFound")} body={t("ans.notFoundBody", { name })} href="/ansible" action={t("ans.back")} />;
}

export function MissingEnvironment({ target }: { target: Target }) {
  const { t } = useI18n();
  return <Missing title={t("ans.noSuchEnvironment")} body={t("ans.noSuchEnvironmentBody", { env: target.environment, name: target.project })} href={projectHref(target.project)} action={t("ans.openProject", { name: target.project })} />;
}

/** The body of an item once its project and its environment are known; until then, the outline or what is missing. */
export function PlaceBody({ target, place, children }: { target: Target; place: Place; children: ReactNode }) {
  const { t } = useI18n();
  const detail = place.data?.project;
  if (!detail) {
    if (!place.failed) return <DetailSkeleton />;
    return place.refusal?.code === "not_found" ? <MissingProject name={target.project} /> : <ReadFailure refusal={place.refusal} message={t("ans.projectError")} onRetry={place.reload} />;
  }
  // The project page has the ways to solve it.
  if (!detail.exists) return <Missing icon={FolderX} title={t("ans.gone")} body={t("ans.goneBody", { path: detail.path })} href={projectHref(target.project)} action={t("ans.openProject", { name: target.project })} />;
  if (!detail.environments.some((entry) => entry.name === target.environment)) return <MissingEnvironment target={target} />;
  return children;
}
