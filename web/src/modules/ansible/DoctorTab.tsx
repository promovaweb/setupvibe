/** The diagnosis of a project (spec 0109, T041): each check with its state and, when it is not good, the way to solve it. The problems come first. */
import { KeyRound, RefreshCw, ShieldCheck } from "lucide-react";
import { Link } from "wouter";
import { RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge, type Tone } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useI18n, type Translate } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { AnsibleCheck } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { CALLS, commandIn, type AnsibleCalls } from "./ansible.ts";
import { ReadFailure, useRead } from "./parts.tsx";

const TONES: Record<AnsibleCheck["status"], Tone> = { ok: "ok", warn: "warn", fail: "error" };
const RANK: Record<AnsibleCheck["status"], number> = { fail: 0, warn: 1, ok: 2 };

/** A check of the service in the language of the page: its title and what to do. One that is not known keeps the words it came with. */
export function checkText({ id, status, message, solution }: AnsibleCheck, t: Translate): { title: string; fix?: string; keysOf?: string } {
  const cut = id.indexOf(":");
  const kind = cut < 0 ? id : id.slice(0, cut);
  const name = cut < 0 ? "" : id.slice(cut + 1);
  const text = (key: string) => t(`ans.dc.${key}`, { name });
  const good = status === "ok";
  switch (kind) {
    case "ansible": return { title: text(`ansible.${status}`) };
    case "folder": return { title: text("folder") };
    case "config": {
      if (good) return { title: text("config.ok") };
      const identity = message.includes("host_key_checking");
      return identity ? { title: text("config.identity"), fix: text("config.identityFix") } : { title: text("config.warn"), fix: text("config.fix") };
    }
    case "inventory-path":
    case "environments":
    case "ssh-identity":
    case "collections": return { title: text(kind), fix: text(`${kind}.fix`) };
    case "environment": return good ? { title: text("environment.ok") } : { title: text("environment.fail"), fix: text("environment.fix") };
    case "collection": return { title: text(good ? "collection.ok" : "collection.fail") };
    case "key": {
      if (good) return { title: text("key.ok") };
      if (status === "fail") return { title: text("key.fail"), fix: text("key.failFix"), keysOf: name };
      // The two warnings of a key have the same id: what the command of each does tells one from the other.
      return solution?.includes(" key export ") ? { title: text("key.copy"), fix: text("key.copyFix"), keysOf: name } : { title: text("key.external"), fix: text("key.externalFix"), keysOf: name };
    }
    default: return { title: message, fix: solution ?? undefined };
  }
}

export function DoctorTab({ project, calls = CALLS }: { project: string; calls?: AnsibleCalls }) {
  const { t } = useI18n();
  const url = useUrlState();
  const doctor = useRead(() => calls.read(project, "doctor"), [project]);
  const checks = [...(doctor.data?.checks ?? [])].sort((a, b) => RANK[a.status] - RANK[b.status]);
  const problems = checks.filter((check) => check.status !== "ok").length;
  const label = t("ans.dc.list", { name: project });
  const id = "sv-ans-doctor";
  if (doctor.failed && !doctor.data) return <ReadFailure refusal={doctor.refusal} message={t("ans.dc.error")} onRetry={doctor.reload} />;
  return (
    <Panel aria-labelledby={id} className="h-auto">
      <PanelHeader id={id} title={label} icon={conceptIcon("doctor")}>
        <Button busy={doctor.loading && doctor.data !== undefined} disabled={doctor.loading} onClick={doctor.reload}>
          {doctor.loading ? null : <RefreshCw size={16} aria-hidden="true" />}
          {t("ans.dc.again")}
        </Button>
      </PanelHeader>
      <div className="flex flex-col gap-3 p-4">
        <RegionState
          loading={doctor.loading}
          failed={doctor.failed}
          ready={doctor.data !== undefined}
          skeleton={
            <div className="flex flex-col gap-3">
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} className="h-12 w-full" />
              ))}
            </div>
          }
          error={t("ans.dc.error")}
          onRetry={doctor.reload}
        >
          <p role="status" className="flex items-center gap-2 text-sm font-medium">
            {problems ? null : <ShieldCheck size={16} aria-hidden="true" className="text-ok" />}
            {problems ? t("ans.dc.problems", { n: problems }) : t("ans.dc.allOk")}
          </p>
          <ul aria-label={label} className="flex flex-col rounded-md border border-rule">
            {checks.map((check) => {
              const { title, fix, keysOf } = checkText(check, t);
              const command = check.status === "ok" || keysOf ? undefined : commandIn(check.solution);
              return (
                <li key={check.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b border-rule px-3 py-3 last:border-b-0">
                  <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1.5">
                    <p className="font-medium wrap-anywhere">{title}</p>
                    {title === check.message ? null : <p className="font-mono text-xs wrap-anywhere text-ink-2">{check.message}</p>}
                    {check.status !== "ok" && fix ? <p className="measure text-sm text-ink-2">{fix}</p> : null}
                    {command ? (
                      <>
                        <p className="text-sm text-ink-2">{t("ans.dc.run")}</p>
                        <CopyCommand command={command} />
                      </>
                    ) : null}
                    {check.status !== "ok" && keysOf ? (
                      <Button asChild className="self-start">
                        <Link href={url.href({ tab: "keys", env: keysOf })}>
                          <KeyRound size={16} aria-hidden="true" />
                          {t("ans.dc.openKeys", { name: keysOf })}
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                  <StatusBadge tone={TONES[check.status]}>{t(`ans.dc.${check.status}`)}</StatusBadge>
                </li>
              );
            })}
          </ul>
        </RegionState>
      </div>
    </Panel>
  );
}
